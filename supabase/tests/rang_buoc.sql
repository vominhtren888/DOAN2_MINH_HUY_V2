-- Thử ràng buộc viết tay: tương đương reference/apps-api-nestjs/prisma/check-constraints.mjs, thêm kiểm RLS và index.
-- Chạy trên DB cục bộ SAU supabase db reset:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rang_buoc.sql
-- Mọi thay đổi nằm trong một giao dịch rồi ROLLBACK; sai một ràng buộc thì lệnh dừng với lỗi.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(1);

CREATE FUNCTION pg_temp.rejects(stmt text, state text, msg text DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE stmt;
  RAISE EXCEPTION 'KHÔNG bị chặn (cần %): %', state, stmt;
EXCEPTION WHEN OTHERS THEN
  IF SQLSTATE = 'P0001' AND SQLERRM LIKE 'KHÔNG bị chặn%' THEN RAISE; END IF;
  IF state IS NOT NULL AND SQLSTATE <> state THEN RAISE EXCEPTION 'Sai mã lỗi % (cần %): %', SQLSTATE, state, stmt; END IF;
  IF msg IS NOT NULL AND SQLERRM NOT LIKE '%' || msg || '%' THEN RAISE EXCEPTION 'Sai nội dung lỗi "%" (cần "%")', SQLERRM, msg; END IF;
END $$;

DO $$
DECLARE n int;
BEGIN
  -- Cấu trúc
  SELECT count(*) INTO n FROM pg_tables WHERE schemaname = 'public';
  ASSERT n = 54, format('Cần 54 bảng, có %s', n);
  SELECT count(*) INTO n FROM pg_type t JOIN pg_namespace s ON s.oid = t.typnamespace WHERE s.nspname = 'public' AND t.typtype = 'e';
  ASSERT n = 28, format('Cần 28 enum, có %s', n);
  SELECT count(*) INTO n FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity;
  ASSERT n = 0, format('%s bảng public chưa bật RLS', n);
  SELECT count(*) INTO n FROM pg_policies WHERE schemaname = 'public';
  ASSERT n > 0, 'Giai đoạn 3: phải có policy RLS';
  SELECT count(*) INTO n FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'payments_one_paid_cash';
  ASSERT n = 0, 'BR28: payments_one_paid_cash phải đã bị bỏ';
  SELECT count(*) INTO n FROM pg_indexes WHERE schemaname = 'public' AND indexname IN ('payments_one_pending_payos', 'teacher_assignments_one_active', 'registrations_one_active');
  ASSERT n = 3, 'Thiếu partial unique index';
  SELECT count(*) INTO n FROM pg_constraint WHERE contype = 'x' AND connamespace = 'public'::regnamespace;
  ASSERT n = 6, format('Cần 6 EXCLUDE, có %s', n);

  -- Dữ liệu thử
  INSERT INTO license_classes (code,name,vehicles,"minAge","validityYears","trainingHoursManual","trainingHoursAuto","trainingKm") VALUES ('T','test','test',18,10,1,1,1);
  INSERT INTO courses (id,"licenseClassCode",transmission,tuition,description) VALUES (901,'T','MANUAL',1,'test');

  -- registrations: trùng hồ sơ đang hoạt động, trạng thái cũ
  INSERT INTO registrations (id,code,"fullName","birthDate",phone,"nationalId","nationalIdHash",address,"consentAt","feeSchedule","courseId",status) VALUES (901,'TEST901','test','2000-01-01','0','x','same','test',now(),'{1}',901,'REJECTED');
  INSERT INTO registrations (id,code,"fullName","birthDate",phone,"nationalId","nationalIdHash",address,"consentAt","feeSchedule","courseId",status) VALUES (902,'TEST902','test','2000-01-01','0','x','same','test',now(),'{1}',901,'NEW');
  PERFORM pg_temp.rejects($q$INSERT INTO registrations (id,code,"fullName","birthDate",phone,"nationalId","nationalIdHash",address,"consentAt","feeSchedule","courseId",status) VALUES (903,'TEST903','test','2000-01-01','0','x','same','test',now(),'{1}',901,'APPROVED')$q$, '23505');
  PERFORM pg_temp.rejects($q$INSERT INTO registrations (id,code,"fullName","birthDate",phone,"nationalId","nationalIdHash",address,"consentAt","feeSchedule","courseId",status) VALUES (904,'TEST904','test','2000-01-01','0','x','khac','test',now(),'{1}',901,'STUDYING')$q$, '23514');
  PERFORM pg_temp.rejects($q$INSERT INTO registrations (id,code,"fullName","birthDate",phone,"nationalId","nationalIdHash",address,"consentAt","feeSchedule","courseId",status) VALUES (905,'TEST905','test','2000-01-01','0','x','khac','test',now(),'{1}',901,'EXAMINING')$q$, '23514');
  PERFORM pg_temp.rejects($q$INSERT INTO registrations (id,code,"fullName","birthDate",phone,"nationalId","nationalIdHash",address,"consentAt","feeSchedule","courseId",status) VALUES (906,'TEST906','test','2000-01-01','0','x','khac','test',now(),'{1}',901,'LICENSED')$q$, '23514');

  INSERT INTO users (id,email,"passwordHash",name,role) VALUES (901,'t@test.invalid','x','test','TEACHER'),(902,'s901@gmail.com','x','test','STUDENT');
  INSERT INTO teacher_profiles (id,"userId") VALUES (901,901);
  INSERT INTO student_profiles (id,"userId") VALUES (901,902);
  INSERT INTO enrollments (id,"studentId","registrationId") VALUES (901,901,902);

  -- teacher_assignments: tối đa 1 phân công còn hiệu lực
  INSERT INTO teacher_assignments ("enrollmentId","teacherId","assignedById") VALUES (901,901,901);
  PERFORM pg_temp.rejects($q$INSERT INTO teacher_assignments ("enrollmentId","teacherId","assignedById") VALUES (901,901,901)$q$, '23505');

  -- practice_schedules: EXCLUDE chống trùng giờ, CHECK giờ
  INSERT INTO practice_schedules ("enrollmentId","teacherId","startsAt","endsAt",status,"createdById") VALUES (901,901,'2030-01-01 08:00','2030-01-01 10:00','SCHEDULED',901);
  INSERT INTO practice_schedules ("enrollmentId","teacherId","startsAt","endsAt",status,"createdById") VALUES (901,901,'2030-01-01 10:00','2030-01-01 11:00','SCHEDULED',901); -- nối tiếp không phải trùng
  INSERT INTO practice_schedules ("enrollmentId","teacherId","startsAt","endsAt",status,"createdById") VALUES (901,901,'2030-01-01 09:00','2030-01-01 10:00','CANCELLED',901);
  PERFORM pg_temp.rejects($q$INSERT INTO practice_schedules ("enrollmentId","teacherId","startsAt","endsAt",status,"createdById") VALUES (901,901,'2030-01-01 09:00','2030-01-01 10:00','SCHEDULED',901)$q$, '23P01');
  PERFORM pg_temp.rejects($q$INSERT INTO practice_schedules ("enrollmentId","teacherId","startsAt","endsAt",status,"createdById") VALUES (901,901,'2030-01-02 10:00','2030-01-02 09:00','SCHEDULED',901)$q$, '23514');

  -- theory_schedules
  INSERT INTO classes (id,code,name,"licenseClassCode","startDate") VALUES (901,'TEST901','test','T','2030-01-01');
  INSERT INTO theory_schedules ("classId","teacherId","startsAt","endsAt",room,"createdById") VALUES (901,901,'2030-01-03 08:00','2030-01-03 10:00','P1',901);
  PERFORM pg_temp.rejects($q$INSERT INTO theory_schedules ("classId","teacherId","startsAt","endsAt",room,"createdById") VALUES (901,901,'2030-01-03 09:00','2030-01-03 11:00','P1',901)$q$, '23P01');
  PERFORM pg_temp.rejects($q$INSERT INTO theory_schedules ("classId","teacherId","startsAt","endsAt",room,"createdById") VALUES (901,901,'2030-01-04 08:00','2030-01-04 10:00',NULL,901)$q$, '23514');

  -- DAT: dữ liệu gốc bất biến, CHECK giờ/km, EXCLUDE chỉ với VERIFIED
  INSERT INTO dat_import_jobs (id,source) VALUES (901,'MANUAL');
  INSERT INTO dat_raw_records (id,"importJobId","dedupKey",payload) VALUES (901,901,'a','{}'),(902,901,'b','{}');
  PERFORM pg_temp.rejects($q$UPDATE dat_raw_records SET payload='{"x":1}' WHERE id=901$q$, NULL, 'chỉ được ghi thêm');
  PERFORM pg_temp.rejects($q$DELETE FROM dat_raw_records WHERE id=901$q$, NULL, 'chỉ được ghi thêm');
  PERFORM pg_temp.rejects($q$TRUNCATE dat_raw_records CASCADE$q$, NULL, 'chỉ được ghi thêm');
  PERFORM pg_temp.rejects($q$INSERT INTO dat_sessions ("rawRecordId",source,"enrollmentId","startedAt","endedAt","distanceMeters","durationSeconds","nightSeconds",verification) VALUES (901,'MANUAL',901,'2030-01-01 08:00','2030-01-01 09:00',1000,3600,3601,'VERIFIED')$q$, '23514');
  INSERT INTO dat_sessions ("rawRecordId",source,"enrollmentId","startedAt","endedAt","distanceMeters","durationSeconds","nightSeconds",verification) VALUES (901,'MANUAL',901,'2030-01-01 08:00','2030-01-01 09:00',1000,3600,NULL,'VERIFIED');
  PERFORM pg_temp.rejects($q$INSERT INTO dat_sessions ("rawRecordId",source,"enrollmentId","startedAt","endedAt","distanceMeters","durationSeconds","nightSeconds",verification) VALUES (902,'MANUAL',901,'2030-01-01 08:00','2030-01-01 09:00',1000,3600,0,'VERIFIED')$q$, '23P01');

  -- audit_logs bất biến
  INSERT INTO audit_logs (action,entity,"entityId") VALUES ('test','test','1');
  PERFORM pg_temp.rejects($q$DELETE FROM audit_logs$q$, NULL, 'chỉ được ghi thêm');
  PERFORM pg_temp.rejects($q$UPDATE audit_logs SET action='x'$q$, NULL, 'chỉ được ghi thêm');

  -- exam_configs: CHECK cấu hình đề
  PERFORM pg_temp.rejects($q$INSERT INTO exam_configs ("licenseClassCode","effectiveFrom","questionCount","criticalCount","durationMinutes","passScore") VALUES ('T','2031-01-01',30,1,20,31)$q$, '23514');
END $$;

SELECT 'OK: các ràng buộc, trigger và RLS hoạt động' AS ket_qua;
SELECT pass('ràng buộc viết tay, RLS và index');
SELECT * FROM finish();
ROLLBACK;
