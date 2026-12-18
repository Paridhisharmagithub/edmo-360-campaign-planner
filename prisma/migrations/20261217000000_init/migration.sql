CREATE TYPE "UserRole" AS ENUM ('MARKETING', 'ADMISSIONS_ADVISOR');
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'RECOMMENDATIONS_READY', 'PLAN_APPROVED', 'ASSETS_DRAFT', 'READY_TO_LAUNCH', 'LAUNCHED');
CREATE TYPE "AssetStatus" AS ENUM ('PENDING', 'APPROVED');
CREATE TYPE "AssetType" AS ENUM ('META_AD', 'LINKEDIN_AD', 'GOOGLE_AD', 'RETARGETING_AD', 'ORGANIC_POST', 'EMAIL', 'LANDING_PAGE', 'REGISTRATION_FORM');
CREATE TYPE "VersionChangeType" AS ENUM ('GENERATED', 'EDITED', 'REGENERATED');

CREATE TABLE "User" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "role" "UserRole" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE TABLE "Session" (
  "id" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

CREATE TABLE "Campaign" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "program" TEXT NOT NULL,
  "eventStartsAt" TIMESTAMP(3) NOT NULL,
  "timezone" TEXT NOT NULL,
  "targetAudience" TEXT NOT NULL,
  "registrationGoal" INTEGER NOT NULL,
  "paidBudgetCents" INTEGER NOT NULL,
  "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
  "planVersion" INTEGER NOT NULL DEFAULT 1,
  "planApprovedAt" TIMESTAMP(3),
  "planApprovedById" TEXT,
  "approvedPlanVersion" INTEGER,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Campaign_createdById_createdAt_idx" ON "Campaign"("createdById", "createdAt");
CREATE INDEX "Campaign_status_idx" ON "Campaign"("status");

CREATE TABLE "Recommendation" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "audience" TEXT NOT NULL,
  "rationale" TEXT NOT NULL,
  "fitScore" INTEGER NOT NULL,
  "budgetCents" INTEGER NOT NULL,
  "costPerRegistrationCents" INTEGER NOT NULL,
  "estimatedRegistrations" INTEGER NOT NULL,
  "selected" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Recommendation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Recommendation_campaignId_idx" ON "Recommendation"("campaignId");

CREATE TABLE "Asset" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "recommendationId" TEXT,
  "type" "AssetType" NOT NULL,
  "channel" TEXT,
  "title" TEXT NOT NULL,
  "content" JSONB NOT NULL,
  "status" "AssetStatus" NOT NULL DEFAULT 'PENDING',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "version" INTEGER NOT NULL DEFAULT 1,
  "validationErrors" JSONB NOT NULL DEFAULT '[]',
  "approvedAt" TIMESTAMP(3),
  "approvedById" TEXT,
  "approvedVersion" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Asset_campaignId_status_idx" ON "Asset"("campaignId", "status");

CREATE TABLE "AssetVersion" (
  "id" TEXT NOT NULL,
  "assetId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "content" JSONB NOT NULL,
  "changeType" "VersionChangeType" NOT NULL,
  "changedById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AssetVersion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AssetVersion_assetId_version_key" ON "AssetVersion"("assetId", "version");
CREATE INDEX "AssetVersion_assetId_createdAt_idx" ON "AssetVersion"("assetId", "createdAt");

CREATE TABLE "AuditLog" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT,
  "details" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditLog_campaignId_createdAt_idx" ON "AuditLog"("campaignId", "createdAt");
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

CREATE TABLE "Launch" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "launchedById" TEXT NOT NULL,
  "launchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "liveManifest" JSONB NOT NULL,
  CONSTRAINT "Launch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Launch_campaignId_key" ON "Launch"("campaignId");

ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_planApprovedById_fkey" FOREIGN KEY ("planApprovedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_recommendationId_fkey" FOREIGN KEY ("recommendationId") REFERENCES "Recommendation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AssetVersion" ADD CONSTRAINT "AssetVersion_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssetVersion" ADD CONSTRAINT "AssetVersion_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Launch" ADD CONSTRAINT "Launch_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Launch" ADD CONSTRAINT "Launch_launchedById_fkey" FOREIGN KEY ("launchedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
