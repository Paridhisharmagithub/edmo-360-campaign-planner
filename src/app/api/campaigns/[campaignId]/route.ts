import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ campaignId: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    await requireMarketing();
    const { campaignId } = await context.params;
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        recommendations: { orderBy: { fitScore: "desc" } },
        assets: { where: { isActive: true }, include: { versions: { orderBy: { version: "desc" }, take: 5, include: {
            changedBy: { select: { name: true, email: true } },
            approval: { include: { approvedBy: { select: { name: true, email: true } } } }
          } } }, orderBy: { createdAt: "asc" } },
        launch: true
      }
    });
    if (!campaign) throw new ApiError(404, "Campaign not found.", "NOT_FOUND");
    return ok(campaign);
  } catch (error) {
    return errorResponse(error);
  }
}
