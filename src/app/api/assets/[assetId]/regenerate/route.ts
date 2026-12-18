import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { generateAssets } from "@/server/services/generation.service";
import { toBriefInput, toGeneratorRecommendations } from "@/server/services/campaign-context";
import { validateAsset } from "@/lib/validation/policy";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ assetId: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    const user = await requireMarketing();
    const { assetId } = await context.params;
    const current = await prisma.asset.findUnique({ where: { id: assetId }, include: { campaign: { include: { recommendations: true } } } });
    if (!current || !current.isActive) throw new ApiError(404, "Active asset not found.", "NOT_FOUND");
    if (current.campaign.status === "LAUNCHED") throw new ApiError(409, "Launched assets cannot be regenerated.", "CAMPAIGN_LOCKED");
    if (!current.campaign.planApprovedAt || current.campaign.approvedPlanVersion !== current.campaign.planVersion) throw new ApiError(409, "Approve the latest plan before regenerating assets.", "PLAN_NOT_APPROVED");

    const campaign = current.campaign;
    const brief = toBriefInput(campaign);
    const recommendations = toGeneratorRecommendations(campaign.recommendations);
    const drafts = await generateAssets(brief, recommendations);
    const draft = drafts.find((item) => item.type === current.type && item.channel === current.channel);
    if (!draft) throw new ApiError(422, "The generator did not return a replacement for this asset.", "GENERATION_MISMATCH");

    const version = current.version + 1;
    const validation = validateAsset(draft);
    const updated = await prisma.$transaction(async (tx) => {
      const freshCampaign = await tx.campaign.findUnique({ where: { id: campaign.id } });
      const freshAsset = await tx.asset.findUnique({ where: { id: assetId } });
      if (!freshAsset || !freshAsset.isActive || freshAsset.version !== current.version) throw new ApiError(409, "This asset changed while it was being regenerated.", "ASSET_VERSION_CHANGED");
      if (!freshCampaign || freshCampaign.status === "LAUNCHED") throw new ApiError(409, "Launched assets cannot be regenerated.", "CAMPAIGN_LOCKED");
      if (!freshCampaign.planApprovedAt || freshCampaign.approvedPlanVersion !== freshCampaign.planVersion || freshCampaign.planVersion !== campaign.planVersion) throw new ApiError(409, "Approve the latest plan before regenerating assets.", "PLAN_NOT_APPROVED");
      const write = await tx.asset.updateMany({
        where: { id: assetId, version: current.version, isActive: true },
        data: { title: draft.title, content: draft.content as any, version, isActive: true, status: "PENDING", approvedAt: null, approvedById: null, approvedVersion: null, validationErrors: validation.issues as any }
      });
      if (write.count !== 1) throw new ApiError(409, "This asset changed while it was being regenerated.", "ASSET_VERSION_CHANGED");
      const asset = await tx.asset.findUniqueOrThrow({ where: { id: assetId } });
      await tx.assetVersion.create({ data: { assetId, version, content: draft.content as any, changeType: "REGENERATED", changedById: user.id } });
      await tx.campaign.update({ where: { id: campaign.id }, data: { status: "ASSETS_DRAFT" } });
      await tx.auditLog.create({ data: { campaignId: campaign.id, userId: user.id, action: "ASSET_REGENERATED", entityType: "ASSET", entityId: assetId, details: { version } } });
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
