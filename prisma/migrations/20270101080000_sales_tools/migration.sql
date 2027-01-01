-- AlterTable
ALTER TABLE "Lead" ADD COLUMN "value" INTEGER;
ALTER TABLE "Lead" ADD COLUMN "tags" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Lead" ADD COLUMN "lostReason" TEXT;
ALTER TABLE "Lead" ADD COLUMN "utmSource" TEXT;
ALTER TABLE "Lead" ADD COLUMN "utmCampaign" TEXT;
ALTER TABLE "Lead" ADD COLUMN "unsubscribedAt" DATETIME;

-- AlterTable
ALTER TABLE "EmailLog" ADD COLUMN "slot" TEXT NOT NULL DEFAULT '';
ALTER TABLE "EmailLog" ADD COLUMN "subject" TEXT;
ALTER TABLE "EmailLog" ADD COLUMN "body" TEXT;
ALTER TABLE "EmailLog" ADD COLUMN "replyTo" TEXT;

-- A lead still has one welcome and one reminder, and can now have many personal emails.
DROP INDEX "EmailLog_leadId_emailType_key";
CREATE UNIQUE INDEX "EmailLog_leadId_emailType_slot_key" ON "EmailLog"("leadId", "emailType", "slot");

-- CreateTable
CREATE TABLE "EmailTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailTemplate_name_key" ON "EmailTemplate"("name");
