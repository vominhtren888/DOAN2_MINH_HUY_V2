-- CreateTable
CREATE TABLE "theory_schedules" (
    "id" SERIAL NOT NULL,
    "classId" INTEGER NOT NULL,
    "teacherId" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "room" TEXT,
    "meetingUrl" TEXT,
    "content" TEXT,
    "status" "ScheduleStatus" NOT NULL DEFAULT 'SCHEDULED',
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "theory_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "theory_schedules_classId_startsAt_idx" ON "theory_schedules"("classId", "startsAt");

-- CreateIndex
CREATE INDEX "theory_schedules_teacherId_startsAt_idx" ON "theory_schedules"("teacherId", "startsAt");

-- AddForeignKey
ALTER TABLE "theory_schedules" ADD CONSTRAINT "theory_schedules_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theory_schedules" ADD CONSTRAINT "theory_schedules_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teacher_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theory_schedules" ADD CONSTRAINT "theory_schedules_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Viết tay: chốt chặn trùng giờ, cùng kiểu practice_schedules
ALTER TABLE "theory_schedules" ADD CONSTRAINT "theory_schedules_time_check" CHECK ("endsAt" > "startsAt");
ALTER TABLE "theory_schedules" ADD CONSTRAINT "theory_schedules_place_check" CHECK ("room" IS NOT NULL OR "meetingUrl" IS NOT NULL);
ALTER TABLE "theory_schedules" ADD CONSTRAINT "theory_schedules_teacher_overlap"
  EXCLUDE USING gist ("teacherId" WITH =, tsrange("startsAt", "endsAt") WITH &&) WHERE ("status" <> 'CANCELLED');
ALTER TABLE "theory_schedules" ADD CONSTRAINT "theory_schedules_class_overlap"
  EXCLUDE USING gist ("classId" WITH =, tsrange("startsAt", "endsAt") WITH &&) WHERE ("status" <> 'CANCELLED');
