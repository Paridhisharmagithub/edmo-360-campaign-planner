
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting EDMO 360 database seeding...");

  // --------------------------------------------------
  // 1. Create / update demo users
  // --------------------------------------------------

  const marketingPassword = await bcrypt.hash(
    "DemoMarketing2027!",
    12
  );

  const advisorPassword = await bcrypt.hash(
    "DemoAdvisor2027!",
    12
  );

  const marketing = await prisma.user.upsert({
    where: {
      email: "marketing@example.edu",
    },
    update: {
      name: "Jordan Lee",
      role: "MARKETING",
      passwordHash: marketingPassword,
    },
    create: {
      email: "marketing@example.edu",
      name: "Jordan Lee",
      role: "MARKETING",
      passwordHash: marketingPassword,
    },
  });

  const advisor = await prisma.user.upsert({
    where: {
      email: "advisor@example.edu",
    },
    update: {
      name: "Taylor Morgan",
      role: "ADMISSIONS_ADVISOR",
      passwordHash: advisorPassword,
    },
    create: {
      email: "advisor@example.edu",
      name: "Taylor Morgan",
      role: "ADMISSIONS_ADVISOR",
      passwordHash: advisorPassword,
    },
  });

  console.log("Demo users created/updated.");

  // --------------------------------------------------
  // 2. Create / retrieve demo campaign
  // --------------------------------------------------

  let campaign = await prisma.campaign.findFirst({
    where: {
      title: "Online MBA Info Session",
      createdById: marketing.id,
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  if (!campaign) {
    campaign = await prisma.campaign.create({
      data: {
        title: "Online MBA Info Session",
        eventType: "Webinar",
        program: "Online MBA",
        eventStartsAt: new Date("2027-01-14T23:00:00.000Z"),
        timezone: "America/New_York",
        targetAudience:
          "Working professionals exploring flexible graduate business education",
        registrationGoal: 300,
        paidBudgetCents: 400000,
        status: "RECOMMENDATIONS_READY",
        createdById: marketing.id,
      },
    });

    console.log("Demo campaign created.");
  } else {
    console.log("Demo campaign already exists.");
  }

  // --------------------------------------------------
  // 3. Create campaign recommendations
  // --------------------------------------------------

  // Monetary values are stored in cents.
  // CPR means Cost Per Registration.

  const recommendations = [
    {
      channel: "META",
      audience: "Working professionals aged 25–45",
      rationale:
        "Strong reach and interest-based targeting for flexible graduate study.",
      fitScore: 91,
      budgetCents: 140000,
      costPerRegistrationCents: 1200,
      estimatedRegistrations: 116,
      selected: true,
    },
    {
      channel: "LINKEDIN",
      audience: "Mid-career professionals and team leads",
      rationale:
        "Professional context suits career-focused program discovery.",
      fitScore: 86,
      budgetCents: 80000,
      costPerRegistrationCents: 5500,
      estimatedRegistrations: 14,
      selected: true,
    },
    {
      channel: "GOOGLE_SEARCH",
      audience: "People actively searching for MBA programs",
      rationale:
        "Captures high-intent prospects comparing MBA programs.",
      fitScore: 89,
      budgetCents: 120000,
      costPerRegistrationCents: 3500,
      estimatedRegistrations: 34,
      selected: true,
    },
    {
      channel: "RETARGETING",
      audience: "Previous website visitors and event-page engagers",
      rationale:
        "Re-engages people who have already shown interest.",
      fitScore: 82,
      budgetCents: 60000,
      costPerRegistrationCents: 1800,
      estimatedRegistrations: 33,
      selected: true,
    },
    {
      channel: "ORGANIC_SOCIAL",
      audience: "Existing followers, alumni and community groups",
      rationale:
        "Builds awareness through university-owned social channels without paid media allocation.",
      fitScore: 78,
      budgetCents: 0,
      costPerRegistrationCents: 900,
      estimatedRegistrations: 0,
      selected: false,
    },
    {
      channel: "EMAIL",
      audience: "Consented inquiries and relevant prospect lists",
      rationale:
        "Supports direct communication with opted-in prospective students.",
      fitScore: 84,
      budgetCents: 0,
      costPerRegistrationCents: 600,
      estimatedRegistrations: 0,
      selected: true,
    },
  ] as const;

  // Insert missing recommendations without duplicating
  // recommendations that already exist for this campaign.

  for (const recommendation of recommendations) {
    const existing = await prisma.recommendation.findFirst({
      where: {
        campaignId: campaign.id,
        channel: recommendation.channel,
      },
    });

    if (!existing) {
      await prisma.recommendation.create({
        data: {
          campaignId: campaign.id,
          ...recommendation,
        },
      });
    }
  }

  console.log("Campaign recommendations created/verified.");

  // --------------------------------------------------
  // 4. Create audit event
  // --------------------------------------------------

  const existingAudit = await prisma.auditLog.findFirst({
    where: {
      campaignId: campaign.id,
      action: "DEMO_CAMPAIGN_SEEDED",
    },
  });

  if (!existingAudit) {
    await prisma.auditLog.create({
      data: {
        campaignId: campaign.id,
        userId: marketing.id,
        action: "DEMO_CAMPAIGN_SEEDED",
        entityType: "CAMPAIGN",
        entityId: campaign.id,
        details: {
          note: "Fictional sample campaign for reviewer walkthrough.",
          seededBy: "EDMO 360 seed script",
        },
      },
    });
  }

  // --------------------------------------------------
  // 5. Print demo login credentials
  // --------------------------------------------------

  console.log("\n========================================");
  console.log("       EDMO 360 DATABASE READY");
  console.log("========================================");

  console.log("\nMARKETING USER");
  console.log("Email: marketing@example.edu");
  console.log("Password: DemoMarketing2027!");

  console.log("\nADMISSIONS ADVISOR");
  console.log("Email: advisor@example.edu");
  console.log("Password: DemoAdvisor2027!");

  console.log("\nDemo campaign: Online MBA Info Session");
  console.log("========================================\n");
}

main()
  .catch((error) => {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
