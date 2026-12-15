-- Chuyển từ Prisma sang Supabase: extension vào schema `extensions`, forbid_change() có search_path cố định.
-- Viết tay. Tách khỏi training_schema vì giá trị enum mới chỉ dùng được sau khi đã commit.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

DROP INDEX "registrations_one_active";
CREATE UNIQUE INDEX "registrations_one_active" ON "registrations" ("nationalIdHash", "courseId")
  WHERE "status" NOT IN ('CANCELLED', 'REJECTED', 'LICENSED');

-- Trạng thái đào tạo chuyển sang enrollments (BR10)
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_status_check"
  CHECK ("status" NOT IN ('STUDYING', 'EXAMINING', 'LICENSED'));

-- BR11
CREATE UNIQUE INDEX "teacher_assignments_one_active" ON "teacher_assignments" ("enrollmentId")
  WHERE "endedAt" IS NULL;

ALTER TABLE "teacher_assignments" ADD CONSTRAINT "teacher_assignments_time_check" CHECK ("endedAt" >= "startedAt");
ALTER TABLE "classes" ADD CONSTRAINT "classes_date_check" CHECK ("endDate" >= "startDate");
ALTER TABLE "exam_configs" ADD CONSTRAINT "exam_configs_check" CHECK (
  "questionCount" > 0 AND "durationMinutes" > 0 AND "passScore" > 0 AND "passScore" <= "questionCount"
  AND "criticalCount" >= 0 AND "criticalCount" <= "questionCount");

ALTER TABLE "practice_schedules" ADD CONSTRAINT "practice_schedules_time_check" CHECK ("endsAt" > "startsAt");
ALTER TABLE "practice_schedules" ADD CONSTRAINT "practice_schedules_teacher_overlap"
  EXCLUDE USING gist ("teacherId" WITH =, tsrange("startsAt", "endsAt") WITH &&) WHERE ("status" <> 'CANCELLED');
ALTER TABLE "practice_schedules" ADD CONSTRAINT "practice_schedules_vehicle_overlap"
  EXCLUDE USING gist ("vehicleId" WITH =, tsrange("startsAt", "endsAt") WITH &&) WHERE ("status" <> 'CANCELLED');
ALTER TABLE "practice_schedules" ADD CONSTRAINT "practice_schedules_enrollment_overlap"
  EXCLUDE USING gist ("enrollmentId" WITH =, tsrange("startsAt", "endsAt") WITH &&) WHERE ("status" <> 'CANCELLED');
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_time_check" CHECK ("endedAt" > "startedAt");

ALTER TABLE "dat_sessions" ADD CONSTRAINT "dat_sessions_check" CHECK (
  "endedAt" > "startedAt" AND "distanceMeters" >= 0 AND "durationSeconds" >= 0
  AND "nightSeconds" >= 0 AND "nightSeconds" <= "durationSeconds");
ALTER TABLE "dat_sessions" ADD CONSTRAINT "dat_sessions_verified_overlap"
  EXCLUDE USING gist ("enrollmentId" WITH =, tsrange("startedAt", "endedAt") WITH &&) WHERE ("verification" = 'VERIFIED');

CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION '% chỉ được ghi thêm', TG_TABLE_NAME;
END $$;
CREATE TRIGGER "dat_raw_records_append_only" BEFORE UPDATE OR DELETE OR TRUNCATE ON "dat_raw_records"
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_change();
CREATE TRIGGER "dat_adjustment_logs_append_only" BEFORE UPDATE OR DELETE OR TRUNCATE ON "dat_adjustment_logs"
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_change();
CREATE TRIGGER "audit_logs_append_only" BEFORE UPDATE OR DELETE OR TRUNCATE ON "audit_logs"
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_change();
