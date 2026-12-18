import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { ApiError, errorResponse, ok } from "@/lib/api";

type Context = { params: Promise<{ campaignId: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    await requireMarketing();
    const { campaignId } = await context.params;
    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { id: true } });
    if (!campaign) throw new ApiError(404, "Campaign not found.", "NOT_FOUND");
    const entries = await prisma.auditLog.findMany({ where: { campaignId }, include: { user: { select: { name: true, email: true, role: true } } }, orderBy: { createdAt: "desc" } });
    return ok(entries);
  } catch (error) {
    return errorResponse(error);
  }
}
