-- Explicit, immutable approval records tied to an exact asset version.
CREATE TABLE "Approval" (
    "id" TEXT NOT NULL,
    "assetVersionId" TEXT NOT NULL,
    "approvedById" TEXT NOT NULL,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validationSnapshot" JSONB NOT NULL,
    CONSTRAINT "Approval_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Approval_assetVersionId_key" ON "Approval"("assetVersionId");
CREATE INDEX "Approval_approvedById_approvedAt_idx" ON "Approval"("approvedById", "approvedAt");

ALTER TABLE "Approval"
  ADD CONSTRAINT "Approval_assetVersionId_fkey"
  FOREIGN KEY ("assetVersionId") REFERENCES "AssetVersion"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Approval"
  ADD CONSTRAINT "Approval_approvedById_fkey"
  FOREIGN KEY ("approvedById") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
