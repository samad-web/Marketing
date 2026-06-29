-- AlterTable: landing-page lead onboarding fields
ALTER TABLE "Client" ADD COLUMN     "email" TEXT;
ALTER TABLE "Client" ADD COLUMN     "plan" TEXT;
ALTER TABLE "Client" ADD COLUMN     "leadId" TEXT;

-- CreateIndex: idempotency key for the landing-page lead webhook
CREATE UNIQUE INDEX "Client_leadId_key" ON "Client"("leadId");
