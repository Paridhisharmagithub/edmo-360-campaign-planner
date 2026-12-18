import { describe, expect, it } from "vitest";
import { validateAsset, validatePlan } from "../src/lib/validation/policy";
import { validateLaunch } from "../src/lib/validation/workflow";

const validForm = {
  fields: [
    { id: "email", label: "Email", type: "email", required: true },
    { id: "emailConsent", label: "I agree to receive email updates", type: "checkbox", required: true }
  ]
};

describe("Google Search copy checks", () => {
  it("accepts a headline of exactly 30 characters", () => {
    const result = validateAsset({ type: "GOOGLE_AD", content: { headline: "A".repeat(30), description: "Explore our Online MBA program." } });
    expect(result.valid).toBe(true);
  });
  it("rejects a headline longer than 30 characters", () => {
    const result = validateAsset({ type: "GOOGLE_AD", content: { headline: "A".repeat(31), description: "Explore our Online MBA program." } });
    expect(result.issues.some((issue) => issue.code === "GOOGLE_HEADLINE_TOO_LONG")).toBe(true);
  });
  it("accepts a description of exactly 90 characters", () => {
    const result = validateAsset({ type: "GOOGLE_AD", content: { headline: "Online MBA", description: "A".repeat(90) } });
    expect(result.valid).toBe(true);
  });
  it("rejects a description longer than 90 characters", () => {
    const result = validateAsset({ type: "GOOGLE_AD", content: { headline: "Online MBA", description: "A".repeat(91) } });
    expect(result.issues.some((issue) => issue.code === "GOOGLE_DESCRIPTION_TOO_LONG")).toBe(true);
  });
});

describe("marketing claims policy", () => {
  it("blocks guaranteed admission language", () => {
    const result = validateAsset({ type: "META_AD", content: { primaryText: "Get guaranteed admission to our MBA." } });
    expect(result.issues.some((issue) => issue.code === "ADMISSION_GUARANTEE")).toBe(true);
  });
  it("blocks guaranteed employment outcomes", () => {
    const result = validateAsset({ type: "LINKEDIN_AD", content: { description: "A guaranteed job after graduation." } });
    expect(result.issues.some((issue) => issue.code === "OUTCOME_GUARANTEE")).toBe(true);
  });
  it("blocks direct admission promises even without the word guaranteed", () => {
    const result = validateAsset({ type: "META_AD", content: { primaryText: "You will be admitted after attending this webinar." } });
    expect(result.issues.some((issue) => issue.code === "ADMISSION_PROMISE")).toBe(true);
  });
  it("blocks salary and placement outcome promises", () => {
    const result = validateAsset({ type: "LINKEDIN_AD", content: { description: "You will earn $120,000 after graduation." } });
    expect(result.issues.some((issue) => issue.code === "OUTCOME_PROMISE")).toBe(true);
  });
  it("allows informational copy without prohibited promises", () => {
    const result = validateAsset({ type: "META_AD", content: { primaryText: "Join our webinar to learn about the Online MBA curriculum." } });
    expect(result.valid).toBe(true);
  });
});

describe("registration form consent", () => {
  it("rejects a form without required email consent", () => {
    const result = validateAsset({ type: "REGISTRATION_FORM", content: { fields: [{ id: "email", type: "email", required: true }] } });
    expect(result.issues.some((issue) => issue.code === "EMAIL_CONSENT_REQUIRED")).toBe(true);
  });
  it("accepts a form with a required email-consent checkbox", () => {
    expect(validateAsset({ type: "REGISTRATION_FORM", content: validForm }).valid).toBe(true);
  });
  it("rejects consent when the field is not required", () => {
    const result = validateAsset({ type: "REGISTRATION_FORM", content: { fields: [{ id: "emailConsent", type: "checkbox", required: false }] } });
    expect(result.valid).toBe(false);
  });
});

describe("plan budget checks", () => {
  it("accepts a selected plan within the budget", () => {
    const result = validatePlan({ paidBudgetCents: 10000, recommendations: [{ channel: "META", selected: true, budgetCents: 2500 }, { channel: "LINKEDIN", selected: true, budgetCents: 2500 }, { channel: "GOOGLE_SEARCH", selected: true, budgetCents: 2500 }, { channel: "RETARGETING", selected: true, budgetCents: 2500 }] });
    expect(result.valid).toBe(true);
    expect(result.remainingBudgetCents).toBe(0);
  });
  it("rejects selected channel budgets above the campaign cap", () => {
    const result = validatePlan({ paidBudgetCents: 10000, recommendations: [{ channel: "META", selected: true, budgetCents: 4000 }, { channel: "LINKEDIN", selected: true, budgetCents: 4000 }, { channel: "GOOGLE_SEARCH", selected: true, budgetCents: 2500 }, { channel: "RETARGETING", selected: true, budgetCents: 2000 }] });
    expect(result.issues).toContain("Selected paid-channel budgets exceed the campaign budget.");
  });
  it("requires at least one selected channel", () => {
    const result = validatePlan({ paidBudgetCents: 10000, recommendations: [{ channel: "META", selected: false, budgetCents: 2500 }, { channel: "LINKEDIN", selected: false, budgetCents: 2500 }, { channel: "GOOGLE_SEARCH", selected: false, budgetCents: 2500 }, { channel: "RETARGETING", selected: false, budgetCents: 2500 }] });
    expect(result.issues).toContain("Select at least one campaign channel.");
  });
  it("prevents owned channels from consuming paid-media budget", () => {
    const result = validatePlan({ paidBudgetCents: 10000, recommendations: [
      { channel: "META", selected: true, budgetCents: 7000 },
      { channel: "LINKEDIN", selected: true, budgetCents: 3000 },
      { channel: "ORGANIC_SOCIAL", selected: true, budgetCents: 500 },
      { channel: "EMAIL", selected: true, budgetCents: 0 }
    ] });
    expect(result.issues).toContain("Organic social and email are owned channels and cannot consume the paid-media budget.");
  });
});

describe("launch approval gate", () => {
  const base = {
    planApproved: true,
    planVersion: 2,
    approvedPlanVersion: 2,
    launched: false,
    paidBudgetCents: 10000,
    recommendations: [
      { channel: "META", selected: true, budgetCents: 2500 },
      { channel: "LINKEDIN", selected: true, budgetCents: 2500 },
      { channel: "GOOGLE_SEARCH", selected: true, budgetCents: 2500 },
      { channel: "RETARGETING", selected: true, budgetCents: 2500 },
      { channel: "ORGANIC_SOCIAL", selected: false, budgetCents: 0 },
      { channel: "EMAIL", selected: false, budgetCents: 0 }
    ],
    assets: [
      { type: "META_AD", channel: "META", status: "APPROVED", version: 1, approvedVersion: 1, approvalRecorded: true, content: { headline: "Discover our MBA" } },
      { type: "LINKEDIN_AD", channel: "LINKEDIN", status: "APPROVED", version: 1, approvedVersion: 1, approvalRecorded: true, content: { headline: "Explore professional learning" } },
      { type: "GOOGLE_AD", channel: "GOOGLE_SEARCH", status: "APPROVED", version: 1, approvedVersion: 1, approvalRecorded: true, content: { headline: "Online MBA", description: "Explore our Online MBA program." } },
      { type: "RETARGETING_AD", channel: "RETARGETING", status: "APPROVED", version: 1, approvedVersion: 1, approvalRecorded: true, content: { headline: "Continue exploring our MBA" } },
      { type: "LANDING_PAGE", channel: null, status: "APPROVED", version: 1, approvedVersion: 1, approvalRecorded: true, content: { headline: "Online MBA webinar" } },
      { type: "REGISTRATION_FORM", channel: null, status: "APPROVED", version: 1, approvedVersion: 1, approvalRecorded: true, content: validForm }
    ]
  };
  it("allows launch when every gate and required asset exists", () => {
    expect(validateLaunch(base).valid).toBe(true);
  });
  it("blocks launch while any asset is pending", () => {
    const result = validateLaunch({ ...base, assets: base.assets.map((asset, index) => index === 0 ? { ...asset, status: "PENDING" } : asset) });
    expect(result.issues).toContain("Every asset must be individually approved.");
  });
  it("blocks launch when the plan is not approved", () => {
    const result = validateLaunch({ ...base, planApproved: false });
    expect(result.issues).toContain("Campaign plan is not approved.");
  });
  it("blocks a repeated launch", () => {
    const result = validateLaunch({ ...base, launched: true });
    expect(result.issues).toContain("Campaign has already launched.");
  });
  it("blocks launch when the asset version changed after approval", () => {
    const result = validateLaunch({ ...base, assets: base.assets.map((asset, index) => index === 0 ? { ...asset, version: 2 } : asset) });
    expect(result.issues).toContain("Every current asset version must have its own approval.");
  });
  it("blocks launch when a version-specific approval record is missing", () => {
    const result = validateLaunch({ ...base, assets: base.assets.map((asset, index) => index === 0 ? { ...asset, approvalRecorded: false } : asset) });
    expect(result.issues).toContain("A version-specific approval record is missing for one or more assets.");
  });
  it("blocks launch when the plan version changed after approval", () => {
    const result = validateLaunch({ ...base, planVersion: 3 });
    expect(result.issues).toContain("The approved plan version is out of date.");
  });
  it("blocks launch when the registration form is missing", () => {
    const result = validateLaunch({ ...base, assets: base.assets.filter((asset) => asset.type !== "REGISTRATION_FORM") });
    expect(result.issues).toContain("Launch requires exactly one registration form.");
  });
  it("blocks launch when a selected channel has no corresponding ad", () => {
    const result = validateLaunch({ ...base, assets: base.assets.filter((asset) => asset.channel !== "GOOGLE_SEARCH") });
    expect(result.issues.some((issue) => issue.includes("selected channel GOOGLE_SEARCH"))).toBe(true);
  });
});
