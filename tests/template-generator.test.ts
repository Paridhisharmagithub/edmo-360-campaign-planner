import { describe, expect, it } from "vitest";
import { TemplateGenerator } from "../src/lib/generation/template.generator";

const brief = {
  eventType: "Webinar",
  program: "Online MBA",
  title: "Online MBA Info Session",
  eventStartsAt: "2027-01-14T23:00:00.000Z",
  timezone: "America/New_York",
  targetAudience: "Working professionals exploring flexible graduate business education",
  registrationGoal: 300,
  paidBudgetCents: 400000
};

describe("offline template generator", () => {
  it("returns six distinct supported channel options", async () => {
    const recommendations = await new TemplateGenerator().generateRecommendations(brief);
    expect(recommendations).toHaveLength(6);
    expect(new Set(recommendations.map((item) => item.channel)).size).toBe(6);
    expect(recommendations.every((item) => item.rationale.length > 10 && item.audience.length > 10)).toBe(true);
  });

  it("allocates the complete paid budget only across paid channels", async () => {
    const recommendations = await new TemplateGenerator().generateRecommendations(brief);
    const paid = recommendations.filter((item) => ["META", "LINKEDIN", "GOOGLE_SEARCH", "RETARGETING"].includes(item.channel));
    const owned = recommendations.filter((item) => ["ORGANIC_SOCIAL", "EMAIL"].includes(item.channel));
    expect(paid.reduce((sum, item) => sum + item.budgetCents, 0)).toBe(brief.paidBudgetCents);
    expect(owned.every((item) => item.budgetCents === 0 && item.estimatedRegistrations === 0)).toBe(true);
  });

  it("calculates each forecast from its CPR and returns one core landing page and form", async () => {
    const generator = new TemplateGenerator();
    const recommendations = await generator.generateRecommendations(brief);
    for (const item of recommendations) {
      expect(item.estimatedRegistrations).toBe(Math.floor(item.budgetCents / item.costPerRegistrationCents));
    }
    const assets = await generator.generateAssets(brief, recommendations);
    expect(assets.filter((asset) => asset.type === "LANDING_PAGE")).toHaveLength(1);
    expect(assets.filter((asset) => asset.type === "REGISTRATION_FORM")).toHaveLength(1);
    const form = assets.find((asset) => asset.type === "REGISTRATION_FORM");
    const fields = form?.content.fields as Array<Record<string, unknown>>;
    expect(fields.some((field) => field.id === "emailConsent" && field.type === "checkbox" && field.required === true)).toBe(true);
  });
});
