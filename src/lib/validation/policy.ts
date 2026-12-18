export type ValidationIssue = {
  code: string;
  message: string;
  field?: string;
  severity: "ERROR";
};

export type ValidationResult = {
  valid: boolean;
  issues: ValidationIssue[];
};

const PROHIBITED_PATTERNS: Array<{ code: string; pattern: RegExp; message: string }> = [
  {
    code: "ADMISSION_GUARANTEE",
    pattern: /\b(guaranteed|guarantee|assured|promise|promised)\s+(?:you\s+)?(?:admission|acceptance|enrollment|enrolment|a seat|a place)\b/i,
    message: "Copy cannot promise or guarantee admission, acceptance, enrollment or a place."
  },
  {
    code: "ADMISSION_PROMISE",
    pattern: /\b(?:you(?:'ll| will)\s+(?:be admitted|receive admission|get accepted|get admitted)|automatic admission|admission is assured|we will admit you)\b/i,
    message: "Copy cannot promise an admission decision."
  },
  {
    code: "OUTCOME_GUARANTEE",
    pattern: /\b(guaranteed|guarantee|assured|promise|promised)\s+(?:you\s+)?(?:a\s+)?(?:job|employment|salary|placement|promotion|career outcome|income|return on investment)\b/i,
    message: "Copy cannot guarantee employment, salary, placement, promotion or financial outcomes."
  },
  {
    code: "OUTCOME_PROMISE",
    pattern: /\b(?:guaranteed to (?:get|secure|land|earn)|you(?:'ll| will) (?:get|secure|land|earn) (?:a job|employment|a salary|\$[0-9,]+)|100% (?:job|placement|employment)|double your salary)\b/i,
    message: "Copy cannot promise a specific job, placement, salary or financial outcome."
  }
];

function flattenStrings(value: unknown, path = "content"): Array<{ text: string; path: string }> {
  if (typeof value === "string") return [{ text: value, path }];
  if (Array.isArray(value)) return value.flatMap((item, index) => flattenStrings(item, `${path}[${index}]`));
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, item]) => flattenStrings(item, `${path}.${key}`));
  }
  return [];
}

function characterCount(value: unknown) {
  return typeof value === "string" ? Array.from(value).length : 0;
}

export function validateAsset(asset: { type: string; content: unknown }): ValidationResult {
  const issues: ValidationIssue[] = [];
  const content = (asset.content ?? {}) as Record<string, unknown>;

  if (asset.type === "GOOGLE_AD") {
    const headline = content.headline;
    const description = content.description;
    if (typeof headline !== "string" || headline.trim().length === 0) {
      issues.push({ code: "GOOGLE_HEADLINE_REQUIRED", message: "Google Search ads require a headline.", field: "headline", severity: "ERROR" });
    } else if (characterCount(headline) > 30) {
      issues.push({ code: "GOOGLE_HEADLINE_TOO_LONG", message: `Google headline is ${characterCount(headline)} characters; the limit is 30.`, field: "headline", severity: "ERROR" });
    }
    if (typeof description !== "string" || description.trim().length === 0) {
      issues.push({ code: "GOOGLE_DESCRIPTION_REQUIRED", message: "Google Search ads require a description.", field: "description", severity: "ERROR" });
    } else if (characterCount(description) > 90) {
      issues.push({ code: "GOOGLE_DESCRIPTION_TOO_LONG", message: `Google description is ${characterCount(description)} characters; the limit is 90.`, field: "description", severity: "ERROR" });
    }
  }

  for (const item of flattenStrings(asset.content)) {
    for (const rule of PROHIBITED_PATTERNS) {
      if (rule.pattern.test(item.text)) {
        issues.push({ code: rule.code, message: rule.message, field: item.path, severity: "ERROR" });
        break;
      }
    }
  }

  if (asset.type === "REGISTRATION_FORM") {
    const fields = Array.isArray(content.fields) ? content.fields as Array<Record<string, unknown>> : [];
    const consent = fields.find((field) => field.id === "emailConsent" && field.type === "checkbox" && field.required === true);
    if (!consent) {
      issues.push({
        code: "EMAIL_CONSENT_REQUIRED",
        message: "The registration form must include a required email-consent checkbox.",
        field: "fields.emailConsent",
        severity: "ERROR"
      });
    }
  }

  return { valid: issues.length === 0, issues };
}

export function validatePlan(input: {
  paidBudgetCents: number;
  recommendations: Array<{ channel?: string; selected: boolean; budgetCents: number; costPerRegistrationCents?: number }>;
}) {
  const selected = input.recommendations.filter((item) => item.selected);
  const issues: string[] = [];
  const ownedChannels = new Set(["ORGANIC_SOCIAL", "EMAIL"]);
  const allocated = selected.reduce((sum, item) => sum + (ownedChannels.has(item.channel ?? "") ? 0 : item.budgetCents), 0);

  if (input.recommendations.length < 4 || input.recommendations.length > 6) issues.push("A campaign plan must contain between 4 and 6 recommendations.");
  if (selected.length === 0) issues.push("Select at least one campaign channel.");
  if (input.recommendations.some((item) => item.budgetCents < 0)) issues.push("Channel budgets cannot be negative.");
  if (input.recommendations.some((item) => item.costPerRegistrationCents !== undefined && item.costPerRegistrationCents <= 0)) issues.push("Cost per registration must be greater than zero.");
  if (input.recommendations.some((item) => ownedChannels.has(item.channel ?? "") && item.budgetCents !== 0)) {
    issues.push("Organic social and email are owned channels and cannot consume the paid-media budget.");
  }
  if (allocated > input.paidBudgetCents) issues.push("Selected paid-channel budgets exceed the campaign budget.");
  if (input.paidBudgetCents < 0) issues.push("Campaign paid budget cannot be negative.");

  return {
    valid: issues.length === 0,
    selectedCount: selected.length,
    allocatedBudgetCents: allocated,
    remainingBudgetCents: input.paidBudgetCents - allocated,
    issues
  };
}
