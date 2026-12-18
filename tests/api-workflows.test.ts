import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "MARKETING",
  prisma: {
    campaign: {
      findUnique: vi.fn(),
    },
    asset: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  },
  tx: {} as Record<string, any>,
}));

vi.mock("@/lib/db/client", () => ({ prisma: mocks.prisma }));

vi.mock("@/lib/auth/guards", async () => {
  const { ApiError } = await import("@/lib/api");
  return {
    requireMarketing: async () => {
      if (mocks.role !== "MARKETING") {
        throw new ApiError(403, "This workspace is available to Marketing users only.", "FORBIDDEN");
      }
      return { id: "marketing-user", name: "Marketing User", email: "marketing@example.edu", role: "MARKETING" };
    },
  };
});

vi.mock("@/server/services/generation.service", () => ({
  activeGenerationProvider: () => "template",
  generateRecommendations: vi.fn(),
}));

import { POST as generateRecommendations } from "@/app/api/campaigns/[campaignId]/recommendations/generate/route";
import { POST as approveAsset } from "@/app/api/assets/[assetId]/approve/route";
import { POST as launchCampaign } from "@/app/api/campaigns/[campaignId]/launch/route";
import { PATCH as editAsset } from "@/app/api/assets/[assetId]/route";

beforeEach(() => {
  mocks.role = "MARKETING";
  vi.clearAllMocks();
});

describe("protected API role enforcement", () => {
  it("returns 403 when an Admissions Advisor calls recommendation generation", async () => {
    mocks.role = "ADMISSIONS_ADVISOR";
    const response = await generateRecommendations(new Request("http://localhost"), { params: Promise.resolve({ campaignId: "campaign-1" }) });
    expect(response.status).toBe(403);
  });

  it("returns 403 when an Admissions Advisor calls asset approval", async () => {
    mocks.role = "ADMISSIONS_ADVISOR";
    const response = await approveAsset(new Request("http://localhost", { method: "POST" }), { params: Promise.resolve({ assetId: "asset-1" }) });
    expect(response.status).toBe(403);
  });

  it("returns 403 when an Admissions Advisor calls launch", async () => {
    mocks.role = "ADMISSIONS_ADVISOR";
    const response = await launchCampaign(new Request("http://localhost", { method: "POST" }), { params: Promise.resolve({ campaignId: "campaign-1" }) });
    expect(response.status).toBe(403);
  });
});

describe("asset and launch API gates", () => {
  it("rejects invalid asset approval through the API", async () => {
    mocks.tx = {
      asset: {
        findUnique: vi.fn().mockResolvedValue({
          id: "asset-1",
          campaignId: "campaign-1",
          isActive: true,
          status: "PENDING",
          type: "GOOGLE_AD",
          content: { headline: "A".repeat(31), description: "Valid description" },
          version: 1,
        }),
        update: vi.fn(),
        updateMany: vi.fn(),
        count: vi.fn(),
      },
      campaign: { findUnique: vi.fn().mockResolvedValue({ planApprovedAt: new Date(), approvedPlanVersion: 1, planVersion: 1, status: "ASSETS_DRAFT" }) },
      assetVersion: { findUnique: vi.fn().mockResolvedValue({ id: "version-1" }) },
      auditLog: { create: vi.fn() },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: (tx: any) => unknown) => callback(mocks.tx));

    const response = await approveAsset(new Request("http://localhost", { method: "POST" }), { params: Promise.resolve({ assetId: "asset-1" }) });
    expect(response.status).toBe(422);
  });

  it("blocks launch when an asset is pending", async () => {
    mocks.tx = {
      campaign: {
        findUnique: vi.fn().mockResolvedValue({
          id: "campaign-1",
          planApprovedAt: new Date(),
          approvedPlanVersion: 1,
          planVersion: 1,
          paidBudgetCents: 10_000,
          status: "ASSETS_DRAFT",
          launch: null,
          recommendations: [
            { channel: "META", selected: true, budgetCents: 10_000, costPerRegistrationCents: 100 },
            { channel: "LINKEDIN", selected: false, budgetCents: 0, costPerRegistrationCents: 100 },
            { channel: "GOOGLE_SEARCH", selected: false, budgetCents: 0, costPerRegistrationCents: 100 },
            { channel: "RETARGETING", selected: false, budgetCents: 0, costPerRegistrationCents: 100 },
          ],
          assets: [
            { id: "ad", type: "META_AD", channel: "META", status: "PENDING", content: {}, version: 1, approvedVersion: null, title: "Meta ad", versions: [{ id: "ad-v1", version: 1, approval: null }] },
            { id: "landing", type: "LANDING_PAGE", channel: null, status: "APPROVED", content: {}, version: 1, approvedVersion: 1, title: "Landing", versions: [{ id: "landing-v1", version: 1, approval: {} }] },
            { id: "form", type: "REGISTRATION_FORM", channel: null, status: "APPROVED", content: { fields: [{ id: "emailConsent", type: "checkbox", required: true }] }, version: 1, approvedVersion: 1, title: "Form", versions: [{ id: "form-v1", version: 1, approval: {} }] },
          ],
        }),
      },
      launch: { create: vi.fn() },
      campaignUpdate: vi.fn(),
      auditLog: { create: vi.fn() },
    };
    mocks.tx.campaign.update = mocks.tx.campaignUpdate;
    mocks.prisma.$transaction.mockImplementation(async (callback: (tx: any) => unknown) => callback(mocks.tx));

    const response = await launchCampaign(new Request("http://localhost", { method: "POST" }), { params: Promise.resolve({ campaignId: "campaign-1" }) });
    expect(response.status).toBe(422);
  });

  it("launches a fully approved campaign through the API", async () => {
    const campaign = {
      id: "campaign-1",
      planApprovedAt: new Date(),
      approvedPlanVersion: 1,
      planVersion: 1,
      paidBudgetCents: 10_000,
      status: "READY_TO_LAUNCH",
      launch: null,
      recommendations: [
        { channel: "META", selected: true, budgetCents: 10_000, costPerRegistrationCents: 100 },
        { channel: "LINKEDIN", selected: false, budgetCents: 0, costPerRegistrationCents: 100 },
        { channel: "GOOGLE_SEARCH", selected: false, budgetCents: 0, costPerRegistrationCents: 100 },
        { channel: "RETARGETING", selected: false, budgetCents: 0, costPerRegistrationCents: 100 },
      ],
      assets: [
        { id: "ad", type: "META_AD", channel: "META", status: "APPROVED", content: {}, version: 1, approvedVersion: 1, title: "Meta ad", versions: [{ id: "ad-v1", version: 1, approval: {} }] },
        { id: "landing", type: "LANDING_PAGE", channel: null, status: "APPROVED", content: {}, version: 1, approvedVersion: 1, title: "Landing", versions: [{ id: "landing-v1", version: 1, approval: {} }] },
        { id: "form", type: "REGISTRATION_FORM", channel: null, status: "APPROVED", content: { fields: [{ id: "emailConsent", type: "checkbox", required: true }] }, version: 1, approvedVersion: 1, title: "Form", versions: [{ id: "form-v1", version: 1, approval: {} }] },
      ],
    };
    mocks.tx = {
      campaign: { findUnique: vi.fn().mockResolvedValue(campaign), update: vi.fn() },
      launch: { create: vi.fn().mockResolvedValue({ id: "launch-1" }) },
      auditLog: { create: vi.fn() },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: (tx: any) => unknown) => callback(mocks.tx));

    const response = await launchCampaign(new Request("http://localhost", { method: "POST" }), { params: Promise.resolve({ campaignId: "campaign-1" }) });
    expect(response.status).toBe(201);
  });

  it("editing an approved asset creates a pending version and resets approval", async () => {
    mocks.prisma.asset.findUnique.mockResolvedValue({
      id: "asset-1",
      campaignId: "campaign-1",
      isActive: true,
      status: "APPROVED",
      title: "Old title",
      content: { headline: "Old" },
      version: 1,
    });
    mocks.prisma.campaign.findUnique.mockResolvedValue({
      planApprovedAt: new Date(),
      approvedPlanVersion: 1,
      planVersion: 1,
      status: "READY_TO_LAUNCH",
    });
    mocks.tx = {
      campaign: { findUnique: vi.fn().mockResolvedValue({ status: "READY_TO_LAUNCH", planApprovedAt: new Date(), approvedPlanVersion: 1, planVersion: 1 }), update: vi.fn() },
      asset: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: "asset-1",
          status: "PENDING",
          approvedAt: null,
          approvedById: null,
          approvedVersion: null,
          version: 2,
        }),
      },
      assetVersion: { create: vi.fn() },
      auditLog: { create: vi.fn() },
    };
    mocks.prisma.$transaction.mockImplementation(async (callback: (tx: any) => unknown) => callback(mocks.tx));

    const response = await editAsset(
      new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ title: "New title", content: { headline: "New" } }), headers: { "Content-Type": "application/json" } }),
      { params: Promise.resolve({ assetId: "asset-1" }) }
    );
    expect(response.status).toBe(200);
    expect(mocks.tx.asset.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: "PENDING", approvedAt: null, approvedById: null, approvedVersion: null, version: 2 }),
    }));
  });
});
