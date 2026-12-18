import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { generateAssets } from "@/server/services/generation.service";
import { toBriefInput, toGeneratorRecommendations } from "@/server/services/campaign-context";
import { validateAsset } from "@/lib/validation/policy";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ campaignId: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    const user = await requireMarketing();
    const { campaignId } = await context.params;
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, include: { recommendations: true, assets: true } });
    if (!campaign) throw new ApiError(404, "Campaign not found.", "NOT_FOUND");
    if (!campaign.planApprovedAt) throw new ApiError(409, "Approve the campaign plan before generating assets.", "PLAN_NOT_APPROVED");
    if (campaign.status === "LAUNCHED") throw new ApiError(409, "Launched campaign assets are locked.", "CAMPAIGN_LOCKED");

    const brief = toBriefInput(campaign);
    const recommendationInputs = toGeneratorRecommendations(campaign.recommendations);
    const drafts = await generateAssets(brief, recommendationInputs);

    const saved = await prisma.$transaction(async (tx) => {
      const fresh = await tx.campaign.findUnique({ where: { id: campaignId } });
      if (!fresh?.planApprovedAt || fresh.status === "LAUNCHED" || fresh.approvedPlanVersion !== campaign.planVersion || fresh.planVersion !== campaign.planVersion) {
        throw new ApiError(409, "The campaign plan changed while assets were being generated. Reapprove the latest plan and try again.", "PLAN_VERSION_CHANGED");
      }
      await tx.asset.updateMany({ where: { campaignId, isActive: true }, data: { isActive: false, status: "PENDING", approvedAt: null, approvedById: null, approvedVersion: null } });
      const created = [];
      for (const draft of drafts) {
        const existing = campaign.assets
          .filter((asset) => asset.type === draft.type && asset.channel === draft.channel)
          .sort((a, b) => b.version - a.version)[0];
        const validation = validateAsset(draft);
        if (existing) {
          const nextVersion = existing.version + 1;
          const asset = await tx.asset.update({
            where: { id: existing.id },
            data: { content: draft.content as any, title: draft.title, version: nextVersion, isActive: true, status: "PENDING", approvedAt: null, approvedById: null, approvedVersion: null, validationErrors: validation.issues as any }
          });
          await tx.assetVersion.create({ data: { assetId: asset.id, version: nextVersion, content: draft.content as any, changeType: "REGENERATED", changedById: user.id } });
          created.push(asset);
        } else {
          const asset = await tx.asset.create({
            data: {
              campaignId,
              isActive: true,
              recommendationId: campaign.recommendations.find((item) => item.channel === draft.channel)?.id,
              type: draft.type,
              channel: draft.channel,
              title: draft.title,
              content: draft.content as any,
              validationErrors: validation.issues as any
            }
          });
          await tx.assetVersion.create({ data: { assetId: asset.id, version: 1, content: draft.content as any, changeType: "GENERATED", changedById: user.id } });
          created.push(asset);
        }
      }
      await tx.campaign.update({ where: { id: campaignId }, data: { status: "ASSETS_DRAFT" } });
      await tx.auditLog.create({ data: { campaignId, userId: user.id, action: "ASSETS_GENERATED", entityType: "ASSET_SET", details: { count: drafts.length } } });
      return created;
    }, {
      isolationLevel: "Serializable",
      maxWait: 10_000,
      timeout: 30_000,
    });
    return ok(saved);
  } catch (error) {
    return errorResponse(error);
  }
}
