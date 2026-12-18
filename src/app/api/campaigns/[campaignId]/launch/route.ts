import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { validateLaunch } from "@/lib/validation/workflow";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ campaignId: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    const user = await requireMarketing();
    const { campaignId } = await context.params;
    const launch = await prisma.$transaction(async (tx) => {
      // Read the latest state inside the same serializable transaction as the launch write.
      const campaign = await tx.campaign.findUnique({
        where: { id: campaignId },
        include: {
          recommendations: true,
          assets: {
            where: { isActive: true },
            include: { versions: { orderBy: { version: "desc" }, take: 1, include: { approval: true } } }
          },
          launch: true
        }
      });
      if (!campaign) throw new ApiError(404, "Campaign not found.", "NOT_FOUND");
      const gate = validateLaunch({
        planApproved: Boolean(campaign.planApprovedAt),
        planVersion: campaign.planVersion,
        approvedPlanVersion: campaign.approvedPlanVersion,
        launched: Boolean(campaign.launch) || campaign.status === "LAUNCHED",
        paidBudgetCents: campaign.paidBudgetCents,
        recommendations: campaign.recommendations.map((item) => ({ channel: item.channel, selected: item.selected, budgetCents: item.budgetCents, costPerRegistrationCents: item.costPerRegistrationCents })),
        assets: campaign.assets.map((asset) => ({
          type: asset.type,
          channel: asset.channel,
          status: asset.status,
          content: asset.content,
          version: asset.version,
          approvedVersion: asset.approvedVersion,
          approvalRecorded: asset.versions[0]?.version === asset.version && Boolean(asset.versions[0]?.approval)
        }))
      });
      if (!gate.valid) throw new ApiError(422, gate.issues.join(" "), "LAUNCH_BLOCKED");

      const manifest = campaign.assets.map((asset) => ({
        assetId: asset.id,
        assetVersionId: asset.versions[0]?.id,
        type: asset.type,
        channel: asset.channel,
        title: asset.title,
        version: asset.version,
        content: asset.content
      }));
      const created = await tx.launch.create({ data: { campaignId, launchedById: user.id, liveManifest: manifest as any } });
      await tx.campaign.update({ where: { id: campaignId }, data: { status: "LAUNCHED" } });
      await tx.auditLog.create({
        data: { campaignId, userId: user.id, action: "CAMPAIGN_LAUNCHED", entityType: "LAUNCH", entityId: created.id, details: { assetCount: manifest.length, channels: campaign.recommendations.filter((item) => item.selected).map((item) => item.channel) } }
      });
      return created;
    }, {
      isolationLevel: "Serializable",
      maxWait: 10_000,
      timeout: 30_000,
    });
    return ok({ launch, message: "Campaign launched successfully (simulated)." }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
