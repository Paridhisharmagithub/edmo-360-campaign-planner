import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireMarketing } from "@/lib/auth/guards";
import { errorResponse, ok } from "@/lib/api";

const createSchema = z.object({
  title: z.string().min(4).max(140),
  eventType: z.string().min(2).max(60),
  program: z.string().min(2).max(100),
  eventStartsAt: z.iso.datetime(),
  timezone: z.string().min(2).max(80),
  targetAudience: z.string().min(5).max(300),
  registrationGoal: z.number().int().min(1).max(100000),
  paidBudgetCents: z.number().int().min(0).max(100000000)
});

export async function GET() {
  try {
    await requireMarketing();
    const campaigns = await prisma.campaign.findMany({
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { recommendations: true, assets: { where: { isActive: true, status: "PENDING" } } } } }
    });
    return ok(campaigns);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireMarketing();
    const input = createSchema.parse(await request.json());
    const campaign = await prisma.$transaction(async (tx) => {
      const created = await tx.campaign.create({ data: { ...input, eventStartsAt: new Date(input.eventStartsAt), createdById: user.id } });
      await tx.auditLog.create({
        data: {
          campaignId: created.id,
          userId: user.id,
          action: "CAMPAIGN_CREATED",
          entityType: "CAMPAIGN",
          entityId: created.id,
          details: { title: created.title }
        }
      });
      return created;
    }, {
      maxWait: 10_000,
      timeout: 30_000,
    });
    return ok(campaign, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
