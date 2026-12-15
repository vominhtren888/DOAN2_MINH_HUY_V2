-- CreateEnum
CREATE TYPE "IntakeStatus" AS ENUM ('OPEN', 'CLOSED', 'CANCELLED');

-- DropIndex
DROP INDEX "registrations_status_idx";

-- AlterTable
ALTER TABLE "license_classes" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "fee_installments" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "intakes" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "status" "IntakeStatus" NOT NULL DEFAULT 'OPEN',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "intakes" SET "status" = 'CLOSED' WHERE NOT "isOpen";
ALTER TABLE "intakes" DROP COLUMN "isOpen";

-- AlterTable
ALTER TABLE "registrations" ADD COLUMN     "feeSchedule" INTEGER[],
ADD COLUMN     "nationalIdHash" TEXT NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "registration_logs" ADD COLUMN     "note" TEXT;

-- AlterTable
ALTER TABLE "consultations" ADD COLUMN     "consentAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
CREATE SEQUENCE payments_ordercode_seq;
ALTER TABLE "payments" ADD COLUMN     "recordedById" INTEGER,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "orderCode" SET DEFAULT nextval('payments_ordercode_seq');
ALTER SEQUENCE payments_ordercode_seq OWNED BY "payments"."orderCode";

-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "faqs" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "questions" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "answers" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "order" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "settings" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "intakes_status_startDate_idx" ON "intakes"("status", "startDate");

-- CreateIndex
CREATE UNIQUE INDEX "intakes_licenseClassCode_startDate_key" ON "intakes"("licenseClassCode", "startDate");

-- CreateIndex
CREATE INDEX "registrations_status_createdAt_idx" ON "registrations"("status", "createdAt");

-- CreateIndex
CREATE INDEX "registrations_createdAt_idx" ON "registrations"("createdAt");

-- CreateIndex
CREATE INDEX "registrations_courseId_idx" ON "registrations"("courseId");

-- CreateIndex
CREATE INDEX "registrations_intakeId_idx" ON "registrations"("intakeId");

-- CreateIndex
CREATE INDEX "registrations_nationalIdHash_idx" ON "registrations"("nationalIdHash");

-- CreateIndex
CREATE INDEX "registration_logs_registrationId_createdAt_idx" ON "registration_logs"("registrationId", "createdAt");

-- CreateIndex
CREATE INDEX "registration_logs_changedById_idx" ON "registration_logs"("changedById");

-- CreateIndex
CREATE INDEX "consultations_handled_createdAt_idx" ON "consultations"("handled", "createdAt");

-- CreateIndex
CREATE INDEX "payments_status_createdAt_idx" ON "payments"("status", "createdAt");

-- CreateIndex
CREATE INDEX "payments_paidAt_idx" ON "payments"("paidAt");

-- CreateIndex
CREATE INDEX "payments_transactionRef_idx" ON "payments"("transactionRef");

-- CreateIndex
CREATE INDEX "posts_publishedAt_idx" ON "posts"("publishedAt");

-- CreateIndex
CREATE INDEX "posts_categoryId_publishedAt_idx" ON "posts"("categoryId", "publishedAt");

-- CreateIndex
CREATE INDEX "faqs_group_order_idx" ON "faqs"("group", "order");

-- CreateIndex
CREATE INDEX "answers_questionId_idx" ON "answers"("questionId");

-- AddForeignKey
ALTER TABLE "consultations" ADD CONSTRAINT "consultations_licenseClass_fkey" FOREIGN KEY ("licenseClass") REFERENCES "license_classes"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Viết tay: Prisma 6 không mô tả được trong schema
SELECT setval('payments_ordercode_seq', GREATEST((SELECT COALESCE(MAX("orderCode"), 0) FROM "payments"), 100000));

CREATE UNIQUE INDEX "payments_one_pending_payos" ON "payments" ("registrationId")
  WHERE "status" = 'PENDING' AND "channel" = 'PAYOS';
CREATE UNIQUE INDEX "payments_one_paid_cash" ON "payments" ("registrationId", COALESCE("installment", 0))
  WHERE "status" = 'PAID' AND "channel" = 'CASH';
CREATE UNIQUE INDEX "registrations_one_active" ON "registrations" ("nationalIdHash", "courseId")
  WHERE "status" NOT IN ('CANCELLED', 'LICENSED');

ALTER TABLE "courses" ADD CONSTRAINT "courses_tuition_check" CHECK ("tuition" > 0);
ALTER TABLE "fee_installments" ADD CONSTRAINT "fee_installments_check" CHECK ("amount" > 0 AND "order" > 0);
ALTER TABLE "intakes" ADD CONSTRAINT "intakes_capacity_check" CHECK ("capacity" > 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_check" CHECK ("amount" > 0 AND ("installment" IS NULL OR "installment" > 0));
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_fee_check"
  CHECK ("feeSchedule" IS NOT NULL AND cardinality("feeSchedule") > 0);
