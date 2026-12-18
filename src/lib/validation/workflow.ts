import { validateAsset, validatePlan } from "@/lib/validation/policy";

export type LaunchCandidate = {
  planApproved: boolean;
  planVersion?: number;
  approvedPlanVersion?: number | null;
  launched: boolean;
  paidBudgetCents: number;
  recommendations: Array<{ channel?: string; selected: boolean; budgetCents: number; costPerRegistrationCents?: number }>;
  assets: Array<{ type: string; channel?: string | null; status: string; content: unknown; version?: number; approvedVersion?: number | null; approvalRecorded?: boolean }>;
};

export function validateLaunch(candidate: LaunchCandidate) {
  const issues: string[] = [];
  if (candidate.launched) issues.push("Campaign has already launched.");
  if (!candidate.planApproved) issues.push("Campaign plan is not approved.");
  if (candidate.planVersion !== undefined && candidate.approvedPlanVersion !== candidate.planVersion) issues.push("The approved plan version is out of date.");
  const plan = validatePlan({ paidBudgetCents: candidate.paidBudgetCents, recommendations: candidate.recommendations });
  issues.push(...plan.issues);
  const selectedChannels = candidate.recommendations.filter((item) => item.selected).map((item) => item.channel).filter((channel): channel is string => Boolean(channel));
  const requiredAssetType: Record<string, string> = {
    META: "META_AD",
    LINKEDIN: "LINKEDIN_AD",
    GOOGLE_SEARCH: "GOOGLE_AD",
    RETARGETING: "RETARGETING_AD",
    ORGANIC_SOCIAL: "ORGANIC_POST",
    EMAIL: "EMAIL"
  };
  if (candidate.assets.length !== selectedChannels.length + 2) issues.push("Launch requires exactly one ad per selected channel plus one landing page and one registration form.");
  if (candidate.assets.filter((asset) => asset.type === "LANDING_PAGE").length !== 1) issues.push("Launch requires exactly one landing page.");
  if (candidate.assets.filter((asset) => asset.type === "REGISTRATION_FORM").length !== 1) issues.push("Launch requires exactly one registration form.");
  for (const channel of selectedChannels) {
    const expectedType = requiredAssetType[channel];
    const matching = candidate.assets.filter((asset) => asset.channel === channel && asset.type === expectedType);
    if (!expectedType || matching.length !== 1) issues.push(`Launch requires exactly one valid advertisement for selected channel ${channel}.`);
  }
  if (candidate.assets.some((asset) => asset.type !== "LANDING_PAGE" && asset.type !== "REGISTRATION_FORM" && !selectedChannels.includes(asset.channel ?? ""))) {
    issues.push("Launch cannot include an advertisement for an unselected channel.");
  }
  if (candidate.assets.some((asset) => asset.status !== "APPROVED")) issues.push("Every asset must be individually approved.");
  if (candidate.assets.some((asset) => asset.version !== undefined && asset.approvedVersion !== asset.version)) issues.push("Every current asset version must have its own approval.");
  if (candidate.assets.some((asset) => asset.approvalRecorded === false)) issues.push("A version-specific approval record is missing for one or more assets.");
  for (const asset of candidate.assets) {
    const result = validateAsset(asset);
    issues.push(...result.issues.map((issue) => issue.message));
  }
  return { valid: issues.length === 0, issues };
}
