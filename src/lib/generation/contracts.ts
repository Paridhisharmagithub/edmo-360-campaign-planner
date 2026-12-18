export type BriefInput = {
  eventType: string;
  program: string;
  title: string;
  eventStartsAt: string;
  timezone: string;
  targetAudience: string;
  registrationGoal: number;
  paidBudgetCents: number;
};

export type ChannelRecommendation = {
  channel: string;
  audience: string;
  rationale: string;
  fitScore: number;
  budgetCents: number;
  costPerRegistrationCents: number;
  estimatedRegistrations: number;
  selected: boolean;
};

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export type AssetDraft = {
  type: "META_AD" | "LINKEDIN_AD" | "GOOGLE_AD" | "RETARGETING_AD" | "ORGANIC_POST" | "EMAIL" | "LANDING_PAGE" | "REGISTRATION_FORM";
  channel: string | null;
  title: string;
  content: JsonObject;
};

export interface TextGenerator {
  generateRecommendations(brief: BriefInput): Promise<ChannelRecommendation[]>;
  generateAssets(brief: BriefInput, recommendations: ChannelRecommendation[]): Promise<AssetDraft[]>;
}
