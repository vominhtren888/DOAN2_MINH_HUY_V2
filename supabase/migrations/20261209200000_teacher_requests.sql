-- TE10: yêu cầu điều chỉnh phân công hoặc hiệu chỉnh dữ liệu của giáo viên, Admin duyệt
CREATE TYPE "TeacherRequestType" AS ENUM ('CHANGE_ASSIGNMENT', 'DATA_CORRECTION');
CREATE TYPE "TeacherRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "teacher_requests" (
    "id" SERIAL NOT NULL,
    "type" "TeacherRequestType" NOT NULL,
    "status" "TeacherRequestStatus" NOT NULL DEFAULT 'PENDING',
    "enrollmentId" INTEGER NOT NULL,
    "requestedById" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teacher_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "teacher_requests_status_createdAt_idx" ON "teacher_requests"("status", "createdAt");
CREATE INDEX "teacher_requests_requestedById_createdAt_idx" ON "teacher_requests"("requestedById", "createdAt");
CREATE INDEX "teacher_requests_enrollmentId_idx" ON "teacher_requests"("enrollmentId");

ALTER TABLE "teacher_requests" ADD CONSTRAINT "teacher_requests_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "teacher_requests" ADD CONSTRAINT "teacher_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "teacher_requests" ADD CONSTRAINT "teacher_requests_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
