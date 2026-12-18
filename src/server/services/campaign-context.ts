import type { BriefInput, ChannelRecommendation } from "@/lib/generation/contracts";

/** Convert a persisted campaign into the stable input contract used by generators. */
export function toBriefInput(campaign: {
  eventType: string;
  program: string;
  title: string;
  eventStartsAt: Date;
  timezone: string;
  targetAudience: string;
  registrationGoal: number;
  paidBudgetCents: number;
}): BriefInput {
  return {
    eventType: campaign.eventType,
    program: campaign.program,
    title: campaign.title,
    eventStartsAt: campaign.eventStartsAt.toISOString(),
    timezone: campaign.timezone,
    targetAudience: campaign.targetAudience,
    registrationGoal: campaign.registrationGoal,
    paidBudgetCents: campaign.paidBudgetCents
  };
}

/** Keep the generator boundary free of Prisma-specific model fields. */
export function toGeneratorRecommendations(items: Array<ChannelRecommendation & { id?: string }>): ChannelRecommendation[] {
  return items.map(({ channel, audience, rationale, fitScore, budgetCents, costPerRegistrationCents, estimatedRegistrations, selected }) => ({
    channel, audience, rationale, fitScore, budgetCents, costPerRegistrationCents, estimatedRegistrations, selected
  }));
}
