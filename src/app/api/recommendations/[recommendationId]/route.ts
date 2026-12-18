
import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import {
  activeGenerationProvider,
  generateRecommendations,
} from "@/server/services/generation.service";
import { toBriefInput } from "@/server/services/campaign-context";
import type { ChannelRecommendation } from "@/lib/generation/contracts";
import { ApiError, errorResponse, ok } from "@/lib/api";

export const runtime = "nodejs";

type Context = {
  params: Promise<{ recommendationId: string }>;
};

const SUPPORTED_CHANNELS = new Set([
  "META",
  "LINKEDIN",
  "GOOGLE_SEARCH",
  "RETARGETING",
  "ORGANIC_SOCIAL",
  "EMAIL",
]);

const OWNED_CHANNELS = new Set([
  "ORGANIC_SOCIAL",
  "EMAIL",
]);

function validateRecommendations(
  items: ChannelRecommendation[],
  paidBudgetCents: number
): ChannelRecommendation[] {
  if (
    !Array.isArray(items) ||
    items.length < 4 ||
    items.length > 6
  ) {
    throw new ApiError(
      422,
      "The generator must return 4 to 6 recommendations.",
      "INVALID_RECOMMENDATIONS"
    );
  }

  const seen = new Set<string>();
  let totalPaidBudget = 0;

  return items.map((item) => {
    if (!SUPPORTED_CHANNELS.has(item.channel)) {
      throw new ApiError(
        422,
        `Unsupported channel: ${item.channel}`,
        "INVALID_CHANNEL"
      );
    }

    if (seen.has(item.channel)) {
      throw new ApiError(
        422,
        `Duplicate channel: ${item.channel}`,
        "DUPLICATE_CHANNEL"
      );
    }

    seen.add(item.channel);

    if (
      !item.audience?.trim() ||
      !item.rationale?.trim() ||
      !Number.isInteger(item.fitScore) ||
      item.fitScore < 0 ||
      item.fitScore > 100 ||
      !Number.isInteger(item.budgetCents) ||
      item.budgetCents < 0 ||
      !Number.isInteger(item.costPerRegistrationCents) ||
      item.costPerRegistrationCents <= 0
    ) {
      throw new ApiError(
        422,
        `Invalid recommendation data for ${item.channel}.`,
        "INVALID_RECOMMENDATION_VALUES"
      );
    }

    if (
      OWNED_CHANNELS.has(item.channel) &&
      item.budgetCents !== 0
    ) {
      throw new ApiError(
        422,
        `${item.channel} cannot consume paid-media budget.`,
        "INVALID_OWNED_CHANNEL_BUDGET"
      );
    }

    if (!OWNED_CHANNELS.has(item.channel)) {
      totalPaidBudget += item.budgetCents;
    }

    return {
      ...item,
      estimatedRegistrations: Math.floor(
        item.budgetCents /
        item.costPerRegistrationCents
      ),
    };
  }).map((item) => {
    if (totalPaidBudget > paidBudgetCents) {
      throw new ApiError(
        422,
        "Recommended allocations exceed the campaign budget.",
        "BUDGET_EXCEEDED"
      );
    }

    return item;
  });
}

export async function POST(
  _request: Request,
  context: Context
) {
  try {
    // 1. Authenticate and authorize.
    const user = await requireMarketing();

    const { recommendationId: campaignId } = await context.params;

    // 2. Load campaign.
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      throw new ApiError(
        404,
        "Campaign not found.",
        "NOT_FOUND"
      );
    }

    if (campaign.status === "LAUNCHED") {
      throw new ApiError(
        409,
        "Launched campaigns cannot be replanned.",
        "CAMPAIGN_LOCKED"
      );
    }

    // 3. Generate outside the database transaction.
    const generated = await generateRecommendations(
      toBriefInput(campaign)
    );

    // 4. Validate the generated recommendations.
    const recommendations = validateRecommendations(
      generated,
      campaign.paidBudgetCents
    );

    // 5. Persist changes in a transaction.
    await prisma.$transaction(
      async (tx) => {
        // Recheck campaign to prevent concurrent changes.
        const currentCampaign =
          await tx.campaign.findUnique({
            where: { id: campaignId },
          });

        if (!currentCampaign) {
          throw new ApiError(
            404,
            "Campaign not found.",
            "NOT_FOUND"
          );
        }

        if (currentCampaign.status === "LAUNCHED") {
          throw new ApiError(
            409,
            "Launched campaigns cannot be replanned.",
            "CAMPAIGN_LOCKED"
          );
        }

        if (
          currentCampaign.planVersion !== campaign.planVersion
        ) {
          throw new ApiError(
            409,
            "Campaign changed during generation. Please retry.",
            "PLAN_VERSION_CHANGED"
          );
        }

        // Remove the previous recommendation set.
        await tx.recommendation.deleteMany({
          where: { campaignId },
        });

        // Preserve old assets and their versions,
        // but deactivate assets from the previous plan.
        await tx.asset.updateMany({
          where: {
            campaignId,
            isActive: true,
          },
          data: {
            isActive: false,
            status: "PENDING",
            approvedAt: null,
            approvedById: null,
            approvedVersion: null,
          },
        });

        // Bulk insert: no Promise.all or individual inserts.
        const inserted = await tx.recommendation.createMany({
          data: recommendations.map((item) => ({
            ...item,
            campaignId,
          })),
        });

        if (inserted.count !== recommendations.length) {
          throw new Error(
            "Failed to save all campaign recommendations."
          );
        }

        // Invalidate previous plan approval.
        await tx.campaign.update({
          where: { id: campaignId },
          data: {
            status: "RECOMMENDATIONS_READY",
            planVersion: {
              increment: 1,
            },
            planApprovedAt: null,
            planApprovedById: null,
            approvedPlanVersion: null,
          },
        });

        // Record audit activity.
        await tx.auditLog.create({
          data: {
            campaignId,
            userId: user.id,
            action: "RECOMMENDATIONS_GENERATED",
            entityType: "PLAN",
            details: {
              count: inserted.count,
              provider: activeGenerationProvider(),
              source: "CAMPAIGN_BRIEF",
            },
          },
        });
      },
      {
        maxWait: 15000,
        timeout: 30000,
        isolationLevel: "ReadCommitted",
      }
    );

    // 6. Fetch committed recommendations.
    const savedRecommendations =
      await prisma.recommendation.findMany({
        where: { campaignId },
        orderBy: {
          createdAt: "asc",
        },
      });

    return ok(savedRecommendations);

  } catch (error) {
    console.error(
      "Recommendation generation failed:",
      error
    );

    return errorResponse(error);
  }
}
