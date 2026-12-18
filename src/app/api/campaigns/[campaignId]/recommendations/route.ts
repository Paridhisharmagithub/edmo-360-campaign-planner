import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ campaignId: string }> };

const schema = z.object({
  recommendations: z.array(z.object({
    id: z.string().min(1),
    budgetCents: z.number().int().min(0).max(100_000_000),
    selected: z.boolean()
  })).min(4).max(6)
}).superRefine((input, context) => {
  const ids = input.recommendations.map((item) => item.id);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", message: "Each recommendation can appear only once.", path: ["recommendations"] });
  }
});

/**
 * Saves a complete channel mix in one transaction. This prevents partial plan
 * saves if a multi-channel edit fails midway through the workflow.
 */
export async function PATCH(request: Request, context: Context) {
  try {
    const user = await requireMarketing();
    const { campaignId } = await context.params;
    const input = schema.parse(await request.json());

    const updated = await prisma.$transaction(async (tx) => {
      const campaign = await tx.campaign.findUnique({
        where: { id: campaignId },
        include: { recommendations: true }
      });
      if (!campaign) throw new ApiError(404, "Campaign not found.", "NOT_FOUND");
      if (campaign.status === "LAUNCHED") throw new ApiError(409, "Launched campaign plans are locked.", "CAMPAIGN_LOCKED");

      const existingIds = new Set(campaign.recommendations.map((item) => item.id));
      const submittedIds = new Set(input.recommendations.map((item) => item.id));
      if (existingIds.size !== submittedIds.size || [...existingIds].some((id) => !submittedIds.has(id))) {
        throw new ApiError(400, "Submit the complete recommendation set belonging to this campaign.", "RECOMMENDATION_SET_MISMATCH");
      }

      const updatedRecommendations = [];
      for (const item of input.recommendations) {
        const current = campaign.recommendations.find((recommendation) => recommendation.id === item.id);
        if (!current) throw new ApiError(400, "A recommendation does not belong to this campaign.", "INVALID_RECOMMENDATION");
        updatedRecommendations.push(await tx.recommendation.update({
          where: { id: item.id },
          data: {
            budgetCents: item.budgetCents,
            selected: item.selected,
            estimatedRegistrations: Math.floor(item.budgetCents / current.costPerRegistrationCents)
          }
        }));
      }

      const nextCampaign = await tx.campaign.update({
        where: { id: campaignId },
        data: {
          status: "RECOMMENDATIONS_READY",
          planVersion: { increment: 1 },
          planApprovedAt: null,
          planApprovedById: null,
          approvedPlanVersion: null
        }
      });

      await tx.asset.updateMany({
        where: { campaignId, isActive: true },
        data: {
          isActive: false,
          status: "PENDING",
          approvedAt: null,
          approvedById: null,
          approvedVersion: null
        }
      });

      await tx.auditLog.create({
        data: {
          campaignId,
          userId: user.id,
          action: "PLAN_MIX_EDITED",
          entityType: "PLAN",
          details: {
            planVersion: nextCampaign.planVersion,
            recommendations: updatedRecommendations.map((item) => ({
              channel: item.channel,
              selected: item.selected,
              budgetCents: item.budgetCents
            }))
          }
        }
      });

      return updatedRecommendations;
    }, {
      isolationLevel: "Serializable",
      maxWait: 10_000,
      timeout: 30_000,
    });

    return ok(updated);
  } catch (error) {
    return errorResponse(error);
  }
}
