import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { validatePlan } from "@/lib/validation/policy";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ campaignId: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    const user = await requireMarketing();
    const { campaignId } = await context.params;
    const updated = await prisma.$transaction(async (tx) => {
      const campaign = await tx.campaign.findUnique({ where: { id: campaignId }, include: { recommendations: true } });
      if (!campaign) throw new ApiError(404, "Campaign not found.", "NOT_FOUND");
      if (campaign.status === "LAUNCHED") throw new ApiError(409, "Campaign has already launched.", "CAMPAIGN_LOCKED");
      if (campaign.planApprovedAt && campaign.approvedPlanVersion === campaign.planVersion) throw new ApiError(409, "This plan version is already approved.", "PLAN_ALREADY_APPROVED");
      const result = validatePlan({ paidBudgetCents: campaign.paidBudgetCents, recommendations: campaign.recommendations });
      if (!result.valid) throw new ApiError(422, result.issues.join(" "), "PLAN_INVALID");

      const next = await tx.campaign.update({
        where: { id: campaignId },
        data: { status: "PLAN_APPROVED", planApprovedAt: new Date(), planApprovedById: user.id, approvedPlanVersion: campaign.planVersion }
      });
      await tx.auditLog.create({
        data: { campaignId, userId: user.id, action: "PLAN_APPROVED", entityType: "PLAN", details: { planVersion: campaign.planVersion, selectedChannels: result.selectedCount, allocatedBudgetCents: result.allocatedBudgetCents } }
      });
      return next;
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
