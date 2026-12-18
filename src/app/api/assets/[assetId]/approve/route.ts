import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { validateAsset } from "@/lib/validation/policy";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ assetId: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    const user = await requireMarketing();
    const { assetId } = await context.params;
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.asset.findUnique({ where: { id: assetId } });
      if (!current || !current.isActive) throw new ApiError(404, "Active asset not found.", "NOT_FOUND");
      const campaign = await tx.campaign.findUnique({ where: { id: current.campaignId } });
      if (!campaign?.planApprovedAt || campaign.approvedPlanVersion !== campaign.planVersion) {
        throw new ApiError(409, "The latest campaign plan must be approved first.", "PLAN_NOT_APPROVED");
      }
      if (campaign.status === "LAUNCHED") throw new ApiError(409, "Launched campaign assets cannot be changed.", "CAMPAIGN_LOCKED");
      if (current.status === "APPROVED" && current.approvedVersion === current.version) {
        throw new ApiError(409, "This asset version is already approved.", "ALREADY_APPROVED");
      }
      const versionRecord = await tx.assetVersion.findUnique({
        where: { assetId_version: { assetId, version: current.version } }
      });
      if (!versionRecord) throw new ApiError(409, "The current asset version record is missing.", "ASSET_VERSION_MISSING");

      const validation = validateAsset({ type: current.type, content: current.content });
      if (!validation.valid) {
        await tx.asset.update({ where: { id: assetId }, data: { validationErrors: validation.issues as any, status: "PENDING", approvedAt: null, approvedById: null, approvedVersion: null } });
        await tx.auditLog.create({ data: { campaignId: current.campaignId, userId: user.id, action: "ASSET_APPROVAL_BLOCKED", entityType: "ASSET", entityId: assetId, details: { version: current.version, issueCodes: validation.issues.map((issue) => issue.code) } } });
        return { invalid: true as const, issues: validation.issues };
      }

      // Compare-and-set: a concurrent edit cannot be approved using a stale content version.
      const update = await tx.asset.updateMany({
        where: { id: assetId, version: current.version, status: "PENDING", isActive: true },
        data: { status: "APPROVED", approvedAt: new Date(), approvedById: user.id, approvedVersion: current.version, validationErrors: [] }
      });
      if (update.count !== 1) throw new ApiError(409, "This asset changed during approval. Reload it and review the latest version.", "ASSET_VERSION_CHANGED");
      await tx.approval.create({
        data: {
          assetVersionId: versionRecord.id,
          approvedById: user.id,
          validationSnapshot: validation as any
        }
      });

      const pending = await tx.asset.count({ where: { campaignId: current.campaignId, isActive: true, status: "PENDING" } });
      await tx.campaign.update({ where: { id: current.campaignId }, data: { status: pending === 0 ? "READY_TO_LAUNCH" : "ASSETS_DRAFT" } });
      await tx.auditLog.create({ data: { campaignId: current.campaignId, userId: user.id, action: "ASSET_APPROVED", entityType: "ASSET", entityId: assetId, details: { version: current.version, type: current.type } } });
      return { invalid: false as const, asset: await tx.asset.findUnique({ where: { id: assetId } }) };
    }, {
      isolationLevel: "Serializable",
      maxWait: 10_000,
      timeout: 30_000,
    });

    if (result.invalid) throw new ApiError(422, result.issues.map((issue) => issue.message).join(" "), "ASSET_INVALID");
    return ok(result.asset);
  } catch (error) {
    return errorResponse(error);
  }
}
