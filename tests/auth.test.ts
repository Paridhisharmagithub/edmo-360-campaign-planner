import { describe, expect, it } from "vitest";
import { canAccessCampaignPlanner } from "../src/lib/auth/permissions";

describe("campaign planner role policy", () => {
  it("allows Marketing users", () => expect(canAccessCampaignPlanner("MARKETING")).toBe(true));
  it("denies Admissions Advisor users", () => expect(canAccessCampaignPlanner("ADMISSIONS_ADVISOR")).toBe(false));
  it("denies missing or unknown roles", () => {
    expect(canAccessCampaignPlanner(null)).toBe(false);
    expect(canAccessCampaignPlanner(undefined)).toBe(false);
    expect(canAccessCampaignPlanner("ADMIN")).toBe(false);
  });
});
