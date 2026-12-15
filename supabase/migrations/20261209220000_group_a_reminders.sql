-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('WEB', 'ZALO', 'FACEBOOK', 'REFERRAL', 'OTHER');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('HEALTH_CERT', 'PHOTO_3X4', 'NATIONAL_ID_COPY');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('MISSING', 'SUBMITTED', 'VERIFIED');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AvailabilityType" AS ENUM ('AVAILABLE', 'BUSY', 'LEAVE');

-- CreateEnum
CREATE TYPE "ExamKind" AS ENUM ('GRADUATION', 'LICENSING');

-- CreateEnum
CREATE TYPE "ExamRegStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ExamResult" AS ENUM ('PASSED', 'FAILED', 'RETAKE');

-- CreateEnum
CREATE TYPE "FeeType" AS ENUM ('EXTRA_PRACTICE', 'EXAM_RETAKE', 'HEALTH_CHECK', 'OTHER');

-- CreateEnum
CREATE TYPE "FeeStatus" AS ENUM ('UNPAID', 'PAID', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReminderType" AS ENUM ('SCHEDULE_UPCOMING', 'TUITION_50_DUE_10D', 'TUITION_50_DUE_3D');

-- AlterTable
ALTER TABLE "registrations" ADD COLUMN     "installment2DueDate" DATE,
ADD COLUMN     "leadSource" "LeadSource",
ADD COLUMN     "nextCallbackAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "student_documents" (
    "id" SERIAL NOT NULL,
    "registrationId" INTEGER NOT NULL,
    "type" "DocumentType" NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'MISSING',
    "note" TEXT,
    "verifiedById" INTEGER,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "extra_practice_bookings" (
    "id" SERIAL NOT NULL,
    "enrollmentId" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "hours" INTEGER NOT NULL,
    "hourlyRate" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "teacherId" INTEGER,
    "vehicleId" INTEGER,
    "studentNote" TEXT,
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "scheduleId" INTEGER,
    "feeId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "extra_practice_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_availabilities" (
    "id" SERIAL NOT NULL,
    "teacherId" INTEGER NOT NULL,
    "type" "AvailabilityType" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teacher_availabilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_sessions" (
    "id" SERIAL NOT NULL,
    "kind" "ExamKind" NOT NULL,
    "licenseClassCode" TEXT NOT NULL,
    "examDate" DATE NOT NULL,
    "tuitionDueDate" DATE NOT NULL,
    "location" TEXT,
    "note" TEXT,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_registrations" (
    "id" SERIAL NOT NULL,
    "sessionId" INTEGER NOT NULL,
    "enrollmentId" INTEGER NOT NULL,
    "teacherReadinessConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "teacherComment" TEXT,
    "teacherConfirmedById" INTEGER,
    "teacherConfirmedAt" TIMESTAMP(3),
    "simulationScore" DECIMAL(4,2),
    "status" "ExamRegStatus" NOT NULL DEFAULT 'PENDING',
    "eligibilitySnapshot" JSONB,
    "approvedById" INTEGER,
    "approvedAt" TIMESTAMP(3),
    "result" "ExamResult",
    "resultNote" TEXT,
    "resultRecordedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidental_fees" (
    "id" SERIAL NOT NULL,
    "registrationId" INTEGER NOT NULL,
    "type" "FeeType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "description" TEXT,
    "status" "FeeStatus" NOT NULL DEFAULT 'UNPAID',
    "paidAt" TIMESTAMP(3),
    "recordedById" INTEGER,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incidental_fees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reminder_logs" (
    "id" SERIAL NOT NULL,
    "type" "ReminderType" NOT NULL,
    "targetId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "notificationId" INTEGER,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reminder_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_documents_registrationId_type_key" ON "student_documents"("registrationId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "extra_practice_bookings_scheduleId_key" ON "extra_practice_bookings"("scheduleId");

-- CreateIndex
CREATE UNIQUE INDEX "extra_practice_bookings_feeId_key" ON "extra_practice_bookings"("feeId");

-- CreateIndex
CREATE INDEX "extra_practice_bookings_enrollmentId_startsAt_idx" ON "extra_practice_bookings"("enrollmentId", "startsAt");

-- CreateIndex
CREATE INDEX "extra_practice_bookings_status_createdAt_idx" ON "extra_practice_bookings"("status", "createdAt");

-- CreateIndex
CREATE INDEX "teacher_availabilities_teacherId_startsAt_idx" ON "teacher_availabilities"("teacherId", "startsAt");

-- CreateIndex
CREATE INDEX "exam_sessions_kind_examDate_idx" ON "exam_sessions"("kind", "examDate");

-- CreateIndex
CREATE INDEX "exam_registrations_enrollmentId_idx" ON "exam_registrations"("enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "exam_registrations_sessionId_enrollmentId_key" ON "exam_registrations"("sessionId", "enrollmentId");

-- CreateIndex
CREATE INDEX "incidental_fees_registrationId_status_idx" ON "incidental_fees"("registrationId", "status");

-- CreateIndex
CREATE INDEX "reminder_logs_userId_idx" ON "reminder_logs"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "reminder_logs_type_targetId_userId_key" ON "reminder_logs"("type", "targetId", "userId");

-- CreateIndex
CREATE INDEX "registrations_nextCallbackAt_idx" ON "registrations"("nextCallbackAt");

-- CreateIndex
CREATE INDEX "registrations_installment2DueDate_idx" ON "registrations"("installment2DueDate");

-- AddForeignKey
ALTER TABLE "student_documents" ADD CONSTRAINT "student_documents_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_documents" ADD CONSTRAINT "student_documents_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_practice_bookings" ADD CONSTRAINT "extra_practice_bookings_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_practice_bookings" ADD CONSTRAINT "extra_practice_bookings_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teacher_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_practice_bookings" ADD CONSTRAINT "extra_practice_bookings_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_practice_bookings" ADD CONSTRAINT "extra_practice_bookings_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_practice_bookings" ADD CONSTRAINT "extra_practice_bookings_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "practice_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_practice_bookings" ADD CONSTRAINT "extra_practice_bookings_feeId_fkey" FOREIGN KEY ("feeId") REFERENCES "incidental_fees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teacher_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_licenseClassCode_fkey" FOREIGN KEY ("licenseClassCode") REFERENCES "license_classes"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_registrations" ADD CONSTRAINT "exam_registrations_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "exam_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_registrations" ADD CONSTRAINT "exam_registrations_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_registrations" ADD CONSTRAINT "exam_registrations_teacherConfirmedById_fkey" FOREIGN KEY ("teacherConfirmedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_registrations" ADD CONSTRAINT "exam_registrations_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_registrations" ADD CONSTRAINT "exam_registrations_resultRecordedById_fkey" FOREIGN KEY ("resultRecordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidental_fees" ADD CONSTRAINT "incidental_fees_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "registrations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidental_fees" ADD CONSTRAINT "incidental_fees_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidental_fees" ADD CONSTRAINT "incidental_fees_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminder_logs" ADD CONSTRAINT "reminder_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminder_logs" ADD CONSTRAINT "reminder_logs_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "notifications"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ràng buộc chỉ có trong SQL
ALTER TABLE "extra_practice_bookings" ADD CONSTRAINT "extra_practice_bookings_time_check" CHECK ("endsAt" > "startsAt" AND "hours" > 0 AND "hourlyRate" >= 0 AND "amount" >= 0);
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_time_check" CHECK ("endsAt" > "startsAt");
ALTER TABLE "incidental_fees" ADD CONSTRAINT "incidental_fees_amount_check" CHECK ("amount" > 0);
ALTER TABLE "exam_registrations" ADD CONSTRAINT "exam_registrations_score_check" CHECK ("simulationScore" IS NULL OR ("simulationScore" >= 0 AND "simulationScore" <= 10));
