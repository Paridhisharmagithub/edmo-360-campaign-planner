import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { activeGenerationProvider, generateRecommendations } from "@/server/services/generation.service";
import { toBriefInput } from "@/server/services/campaign-context";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ campaignId: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    const user = await requireMarketing();
    const { campaignId } = await context.params;
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new ApiError(404, "Campaign not found.", "NOT_FOUND");
    if (campaign.status === "LAUNCHED") throw new ApiError(409, "Launched campaigns cannot be replanned.", "CAMPAIGN_LOCKED");

    const recommendations = await generateRecommendations(toBriefInput(campaign));
    const saved = await prisma.$transaction(async (tx) => {
      const freshCampaign = await tx.campaign.findUnique({ where: { id: campaignId } });
      if (!freshCampaign) throw new ApiError(404, "Campaign not found.", "NOT_FOUND");
      if (freshCampaign.status === "LAUNCHED") throw new ApiError(409, "Launched campaigns cannot be replanned.", "CAMPAIGN_LOCKED");
      if (freshCampaign.planVersion !== campaign.planVersion) throw new ApiError(409, "The campaign changed while recommendations were being generated. Retry using the latest brief.", "PLAN_VERSION_CHANGED");
      await tx.recommendation.deleteMany({ where: { campaignId } });
      await tx.asset.updateMany({ where: { campaignId, isActive: true }, data: { isActive: false, status: "PENDING", approvedAt: null, approvedById: null, approvedVersion: null } });
      const created = await tx.recommendation.createManyAndReturn({
        data: recommendations.map((item) => ({ ...item, campaignId })),
      });
      await tx.campaign.update({
        where: { id: campaignId },
        data: { status: "RECOMMENDATIONS_READY", planApprovedAt: null, planApprovedById: null, approvedPlanVersion: null, planVersion: { increment: 1 } }
      });
      await tx.auditLog.create({
        data: { campaignId, userId: user.id, action: "RECOMMENDATIONS_GENERATED", entityType: "PLAN", details: { count: created.length, provider: activeGenerationProvider() } }
      });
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
