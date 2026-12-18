import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { validateAsset } from "@/lib/validation/policy";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ assetId: string }> };
const schema = z.object({ title: z.string().min(2).max(140).optional(), content: z.record(z.string(), z.unknown()) });

export async function PATCH(request: Request, context: Context) {
  try {
    const user = await requireMarketing();
    const { assetId } = await context.params;
    const input = schema.parse(await request.json());
    const current = await prisma.asset.findUnique({ where: { id: assetId } });
    if (!current || !current.isActive) throw new ApiError(404, "Active asset not found.", "NOT_FOUND");
    const campaign = await prisma.campaign.findUnique({ where: { id: current.campaignId } });
    if (!campaign || campaign.status === "LAUNCHED") throw new ApiError(409, "This campaign is locked.", "CAMPAIGN_LOCKED");
    if (!campaign.planApprovedAt || campaign.approvedPlanVersion !== campaign.planVersion) throw new ApiError(409, "Approve the latest plan before editing assets.", "PLAN_NOT_APPROVED");
    const version = current.version + 1;
    const validation = validateAsset({ type: current.type, content: input.content });
    const updated = await prisma.$transaction(async (tx) => {
      const freshCampaign = await tx.campaign.findUnique({ where: { id: current.campaignId } });
      if (!freshCampaign || freshCampaign.status === "LAUNCHED") throw new ApiError(409, "This campaign is locked.", "CAMPAIGN_LOCKED");
      if (!freshCampaign.planApprovedAt || freshCampaign.approvedPlanVersion !== freshCampaign.planVersion) throw new ApiError(409, "Approve the latest plan before editing assets.", "PLAN_NOT_APPROVED");
      const write = await tx.asset.updateMany({
        where: { id: assetId, version: current.version, isActive: true },
        data: { title: input.title ?? current.title, content: input.content as any, version, status: "PENDING", approvedAt: null, approvedById: null, approvedVersion: null, validationErrors: validation.issues as any }
      });
      if (write.count !== 1) throw new ApiError(409, "This asset changed while you were editing it. Reload the latest version.", "ASSET_VERSION_CHANGED");
      const asset = await tx.asset.findUniqueOrThrow({ where: { id: assetId } });
      await tx.assetVersion.create({ data: { assetId, version, content: input.content as any, changeType: "EDITED", changedById: user.id } });
      await tx.campaign.update({ where: { id: current.campaignId }, data: { status: "ASSETS_DRAFT" } });
      await tx.auditLog.create({ data: { campaignId: current.campaignId, userId: user.id, action: "ASSET_EDITED", entityType: "ASSET", entityId: assetId, details: { version, valid: validation.valid } } });
      return asset;
    }, {
      isolationLevel: "Serializable",
      maxWait: 10_000,
      timeout: 30_000,
    });
    return ok({ asset: updated, validation });
  } catch (error) {
    return errorResponse(error);
  }
}
