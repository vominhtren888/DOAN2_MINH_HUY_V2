BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT no_plan();

CREATE FUNCTION pg_temp.switch_actor(p_pg_role text, p_uid uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  IF p_uid IS NULL THEN
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claim.role', p_pg_role, true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('role', p_pg_role)::text, true);
  ELSE
    PERFORM set_config('request.jwt.claim.sub', p_uid::text, true);
    PERFORM set_config('request.jwt.claim.role', p_pg_role, true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', p_uid::text, 'role', p_pg_role)::text, true);
  END IF;
  EXECUTE format('SET LOCAL ROLE %I', p_pg_role);
END $$;

CREATE FUNCTION pg_temp.br17_dat_ok(p_enr int) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE r public.exam_registrations;
BEGIN
  r."enrollmentId" := p_enr;
  r."simulationScore" := 5;
  r."teacherReadinessConfirmed" := true;
  RETURN (public.dieu_kien_du_thi(r)->'dat'->>'ok')::boolean;
END $$;

-- ===== Dựng dữ liệu cô lập (id >= 950000, tự ROLLBACK cuối file) =====
INSERT INTO auth.users (id, email) VALUES
  ('95000000-0000-0000-0000-000000000001', 'dat95.hva@gmail.com'),
  ('95000000-0000-0000-0000-000000000002', 'dat95.hvb@gmail.com'),
  ('95000000-0000-0000-0000-000000000003', 'dat95.hvc@gmail.com'),
  ('95000000-0000-0000-0000-000000000004', 'dat95.hvd@gmail.com'),
  ('95000000-0000-0000-0000-000000000011', 'dat95.gva@minhhuy.test'),
  ('95000000-0000-0000-0000-000000000012', 'dat95.gvb@minhhuy.test'),
  ('95000000-0000-0000-0000-000000000021', 'dat95.tv@minhhuy.test'),
  ('95000000-0000-0000-0000-000000000022', 'dat95.kt@minhhuy.test');

INSERT INTO public.users (id, email, name, role, "isActive", "authId") VALUES
  (950001, 'dat95.hva@gmail.com', 'HV A DAT [TEST]', 'STUDENT', true, '95000000-0000-0000-0000-000000000001'),
  (950002, 'dat95.hvb@gmail.com', 'HV B DAT [TEST]', 'STUDENT', true, '95000000-0000-0000-0000-000000000002'),
  (950003, 'dat95.hvc@gmail.com', 'HV C Chưa KH [TEST]', 'STUDENT', true, '95000000-0000-0000-0000-000000000003'),
  (950004, 'dat95.hvd@gmail.com', 'HV D Cũ [TEST]', 'STUDENT', true, '95000000-0000-0000-0000-000000000004'),
  (950011, 'dat95.gva@minhhuy.test', 'GV A DAT [TEST]', 'TEACHER', true, '95000000-0000-0000-0000-000000000011'),
  (950012, 'dat95.gvb@minhhuy.test', 'GV B DAT [TEST]', 'TEACHER', true, '95000000-0000-0000-0000-000000000012'),
  (950021, 'dat95.tv@minhhuy.test', 'TV DAT [TEST]', 'CONSULTANT', true, '95000000-0000-0000-0000-000000000021'),
  (950022, 'dat95.kt@minhhuy.test', 'KT DAT [TEST]', 'ACCOUNTANT', true, '95000000-0000-0000-0000-000000000022');

INSERT INTO public.student_profiles (id, "userId") VALUES
  (950001, 950001), (950002, 950002), (950003, 950003), (950004, 950004);

INSERT INTO public.teacher_profiles (id, "userId") VALUES
  (950011, 950011), (950012, 950012);

INSERT INTO public.license_classes (code, name, vehicles, "minAge", "validityYears", "trainingHoursManual", "trainingHoursAuto", "trainingKm")
VALUES ('B', 'Hạng B', 'Ô tô con', 18, 10, 20, 12, 810)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.courses ("licenseClassCode", transmission, tuition, description)
VALUES ('B', 'MANUAL', 16500000, 'Gói B số sàn')
ON CONFLICT ("licenseClassCode", transmission) DO NOTHING;

INSERT INTO public.dat_requirements ("licenseClassCode", transmission, "minKm", "minHours", "requiresNight")
VALUES ('B', 'MANUAL', 810, 20, true)
ON CONFLICT ("licenseClassCode", transmission) DO NOTHING;

INSERT INTO public.classes (id, code, name, "licenseClassCode", "startDate") VALUES
  (950001, 'CLS-DAT-950', 'Lớp DAT [TEST]', 'B', '2026-12-01');

INSERT INTO public.vehicles (id, plate, "licenseClassCode", transmission, "isActive") VALUES
  (950001, '94A-95001', 'B', 'MANUAL', true),
  (950002, '94A-95002', 'B', 'MANUAL', false);

INSERT INTO public.registrations (id, code, "fullName", "birthDate", phone, email, "nationalId", "nationalIdHash", address, "consentAt", "feeSchedule", "courseId", status)
VALUES
  (950001, 'REG950001', 'HV A DAT [TEST]', '2000-01-01', '0909500001', 'dat95.hva@gmail.com', 'enc_a', 'hash_950001', 'BL', now(), '{8250000,8250000}', (SELECT id FROM public.courses WHERE "licenseClassCode" = 'B' AND transmission = 'MANUAL'), 'ASSIGNED'),
  (950002, 'REG950002', 'HV B DAT [TEST]', '2000-01-02', '0909500002', 'dat95.hvb@gmail.com', 'enc_b', 'hash_950002', 'BL', now(), '{8250000,8250000}', (SELECT id FROM public.courses WHERE "licenseClassCode" = 'B' AND transmission = 'MANUAL'), 'ASSIGNED'),
  (950003, 'REG950003', 'HV C DAT [TEST]', '2000-01-03', '0909500003', 'dat95.hvc@gmail.com', 'enc_c', 'hash_950003', 'BL', now(), '{8250000,8250000}', (SELECT id FROM public.courses WHERE "licenseClassCode" = 'B' AND transmission = 'MANUAL'), 'ASSIGNED'),
  (950004, 'REG950004', 'HV D DAT [TEST]', '2000-01-04', '0909500004', 'dat95.hvd@gmail.com', 'enc_d', 'hash_950004', 'BL', now(), '{8250000,8250000}', (SELECT id FROM public.courses WHERE "licenseClassCode" = 'B' AND transmission = 'MANUAL'), 'ASSIGNED');

-- HV A, B, D đã đóng đủ Đợt 1; HV C chưa đủ Đợt 1 (BR27)
INSERT INTO public.payments (id, "registrationId", installment, "orderCode", amount, channel, status, "paidAt") VALUES
  (950001, 950001, 1, 950001, 8250000, 'CASH', 'PAID', now()),
  (950002, 950002, 1, 950002, 8250000, 'CASH', 'PAID', now()),
  (950003, 950003, 1, 950003, 2000000, 'CASH', 'PAID', now()),
  (950004, 950004, 1, 950004, 8250000, 'CASH', 'PAID', now());

INSERT INTO public.enrollments (id, "studentId", "registrationId", "classId", status) VALUES
  (950001, 950001, 950001, 950001, 'STUDYING'),
  (950002, 950002, 950002, 950001, 'STUDYING'),
  (950003, 950003, 950003, 950001, 'STUDYING'),
  (950004, 950004, 950004, 950001, 'STUDYING');

-- Phân công:
-- HV A: GV A đang dạy (endedAt IS NULL), đã kích hoạt
-- HV B: GV B đang dạy (không thuộc GV A)
-- HV C: GV A đang dạy nhưng chưa kích hoạt (BR27)
-- HV D: GV A từng dạy nhưng đã kết thúc (endedAt IS NOT NULL)
INSERT INTO public.teacher_assignments (id, "enrollmentId", "teacherId", "assignedById", "startedAt", "endedAt") VALUES
  (950001, 950001, 950011, 950011, now() - interval '10 days', NULL),
  (950002, 950002, 950012, 950012, now() - interval '10 days', NULL),
  (950003, 950003, 950011, 950011, now() - interval '5 days', NULL),
  (950004, 950004, 950011, 950011, now() - interval '20 days', now() - interval '1 day');

-- (a) GV A nhập DAT cho HV A (đã kích hoạt), cố tình truyền giả teacherId/userId -> bị bỏ qua
SELECT is(pg_temp.br17_dat_ok(950001), false, '(a0) HV A ban đầu chưa đủ mốc DAT BR17');

SELECT pg_temp.switch_actor('authenticated', '95000000-0000-0000-0000-000000000011');

SELECT is(
  public.teacher_nhap_dat(jsonb_build_object(
    'enrollmentId', 950001,
    'teacherId', 950012,
    'userId', 950012,
    'vehicleId', 950001,
    'startedAt', '2031-03-01T18:00:00Z',
    'endedAt', '2031-03-01T20:00:00Z',
    'distanceKm', 50.5,
    'durationMinutes', 120,
    'nightMinutes', 30,
    'note', 'Tuyến QL1A [TEST]'
  ))->>'verification',
  'VERIFIED',
  '(a1) GV A nhập DAT lưu thẳng trạng thái VERIFIED'
);

RESET ROLE;

SELECT is(
  (SELECT count(*)::int FROM public.dat_sessions WHERE "enrollmentId" = 950001 AND source = 'MANUAL' AND verification = 'VERIFIED' AND "teacherId" = 950011 AND "verifiedById" = 950011 AND "verifiedAt" IS NOT NULL),
  1,
  '(a2) dat_sessions ghi đúng source=MANUAL, teacherId=950011 (bỏ qua giả mạo), verifiedById=950011'
);

SELECT is(
  (SELECT count(*)::int FROM public.dat_import_jobs WHERE "createdById" = 950011 AND source = 'MANUAL' AND status = 'COMPLETED'),
  1,
  '(a3) Sinh đủ dat_import_jobs (MANUAL, COMPLETED, createdById=GV A)'
);

SELECT is(
  (SELECT count(*)::int FROM public.dat_raw_records r JOIN public.dat_import_jobs j ON j.id = r."importJobId" WHERE j."createdById" = 950011 AND r.payload->>'teacherId' = '950011'),
  1,
  '(a4) Sinh đủ dat_raw_records với payload sạch'
);

SELECT is(
  (SELECT count(*)::int FROM public.audit_logs WHERE "actorId" = 950011 AND action = 'TEACHER_CREATE_DAT_MANUAL'),
  1,
  '(a5) Ghi audit_logs TEACHER_CREATE_DAT_MANUAL'
);

SELECT is(
  (SELECT (public.dat_tien_do_cua(e)->'counted'->>'km')::numeric FROM public.enrollments e WHERE e.id = 950001),
  50.5::numeric,
  '(a6) counted.km tăng đúng 50.5 km từ phiên MANUAL VERIFIED'
);

SELECT is(
  (SELECT (public.dat_tien_do_cua(e)->'counted'->>'hours')::numeric FROM public.enrollments e WHERE e.id = 950001),
  2::numeric,
  '(a7) counted.hours tăng đúng 2 giờ'
);

SELECT is(
  (SELECT public.dat_tien_do_cua(e)->'counted'->>'night' FROM public.enrollments e WHERE e.id = 950001),
  'DONE',
  '(a8) counted.night chuyển thành DONE khi có chạy đêm'
);

-- Nhập thêm 2 phiên đủ 810 km và 20 giờ -> BR17 dat.ok = true
SELECT pg_temp.switch_actor('authenticated', '95000000-0000-0000-0000-000000000011');
SELECT is(
  public.teacher_nhap_dat(jsonb_build_object(
    'enrollmentId', 950001,
    'startedAt', '2031-03-02T00:00:00Z',
    'endedAt', '2031-03-02T18:00:00Z',
    'distanceKm', 760,
    'durationMinutes', 1080
  ))->>'verification',
  'VERIFIED',
  '(a9) Nhập phiên thứ 2 không trùng giờ thành công'
);

RESET ROLE;
SELECT is(pg_temp.br17_dat_ok(950001), true, '(a10) BR17 dieu_kien_du_thi.dat.ok chuyển sang true khi đủ mốc nhờ phiên MANUAL VERIFIED');

-- (b) GV A nhập phiên trùng khoảng giờ với phiên đã tạo -> bị chặn bởi EXCLUDE (23P01)
SELECT pg_temp.switch_actor('authenticated', '95000000-0000-0000-0000-000000000011');
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object(
    'enrollmentId', 950001,
    'startedAt', '2031-03-01T19:00:00Z',
    'endedAt', '2031-03-01T21:00:00Z',
    'distanceKm', 20,
    'durationMinutes', 120
  ))$$,
  '23P01',
  NULL,
  '(b1) Chặn phiên trùng khoảng giờ bởi ràng buộc EXCLUDE (23P01)'
);

-- (b2) Trùng y hệt -> chặn dedupKey (23505)
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object(
    'enrollmentId', 950001,
    'startedAt', '2031-03-01T18:00:00Z',
    'endedAt', '2031-03-01T20:00:00Z',
    'distanceKm', 50.5,
    'durationMinutes', 120
  ))$$,
  '23505',
  NULL,
  '(b2) Chặn bấm đúp cùng dedupKey (23505)'
);

-- (c) GV A cố nhập DAT cho học viên của GV B -> 42501
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object(
    'enrollmentId', 950002,
    'startedAt', '2031-03-03T08:00:00Z',
    'endedAt', '2031-03-03T09:00:00Z',
    'distanceKm', 10,
    'durationMinutes', 60
  ))$$,
  '42501',
  NULL,
  '(c) GV A bị chặn nhập DAT cho học viên của GV B'
);

-- (d) GV A cố nhập DAT cho học viên cũ (endedAt IS NOT NULL) -> 42501
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object(
    'enrollmentId', 950004,
    'startedAt', '2031-03-03T08:00:00Z',
    'endedAt', '2031-03-03T09:00:00Z',
    'distanceKm', 10,
    'durationMinutes', 60
  ))$$,
  '42501',
  NULL,
  '(d) GV A bị chặn nhập DAT cho học viên cũ (endedAt IS NOT NULL)'
);

-- (e) GV A cố nhập DAT cho học viên chưa đóng đủ Đợt 1 (BR27) -> 42501
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object(
    'enrollmentId', 950003,
    'startedAt', '2031-03-03T08:00:00Z',
    'endedAt', '2031-03-03T09:00:00Z',
    'distanceKm', 10,
    'durationMinutes', 60
  ))$$,
  '42501',
  NULL,
  '(e) GV A bị chặn nhập DAT cho học viên chưa đóng đủ Đợt 1 (BR27)'
);

-- Kiểm dữ liệu đầu vào không hợp lệ (xe ngừng dùng, giờ ngược, chạy đêm > thời lượng)
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object('enrollmentId', 950001, 'vehicleId', 950002, 'startedAt', '2031-03-04T08:00:00Z', 'endedAt', '2031-03-04T09:00:00Z', 'distanceKm', 10))$$,
  '22023',
  NULL,
  'Chặn xe đã ngừng sử dụng'
);
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object('enrollmentId', 950001, 'startedAt', '2031-03-04T09:00:00Z', 'endedAt', '2031-03-04T08:00:00Z', 'distanceKm', 10))$$,
  '22023',
  NULL,
  'Chặn giờ kết thúc trước giờ bắt đầu'
);
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object('enrollmentId', 950001, 'startedAt', '2031-03-04T08:00:00Z', 'endedAt', '2031-03-04T09:00:00Z', 'distanceKm', 10, 'durationMinutes', 30, 'nightMinutes', 45))$$,
  '22023',
  NULL,
  'Chặn nightSeconds > durationSeconds'
);

-- (f) STUDENT, CONSULTANT, ACCOUNTANT, anon gọi teacher_nhap_dat -> bị chặn
SELECT pg_temp.switch_actor('authenticated', '95000000-0000-0000-0000-000000000001');
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object('enrollmentId', 950001, 'startedAt', '2031-03-05T08:00:00Z', 'endedAt', '2031-03-05T09:00:00Z', 'distanceKm', 10))$$,
  '42501', NULL, '(f1) STUDENT bị chặn gọi teacher_nhap_dat'
);

SELECT pg_temp.switch_actor('authenticated', '95000000-0000-0000-0000-000000000021');
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object('enrollmentId', 950001, 'startedAt', '2031-03-05T08:00:00Z', 'endedAt', '2031-03-05T09:00:00Z', 'distanceKm', 10))$$,
  '42501', NULL, '(f2) CONSULTANT bị chặn gọi teacher_nhap_dat'
);

SELECT pg_temp.switch_actor('authenticated', '95000000-0000-0000-0000-000000000022');
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object('enrollmentId', 950001, 'startedAt', '2031-03-05T08:00:00Z', 'endedAt', '2031-03-05T09:00:00Z', 'distanceKm', 10))$$,
  '42501', NULL, '(f3) ACCOUNTANT bị chặn gọi teacher_nhap_dat'
);

SELECT pg_temp.switch_actor('anon', NULL);
SELECT throws_ok(
  $$SELECT public.teacher_nhap_dat(jsonb_build_object('enrollmentId', 950001, 'startedAt', '2031-03-05T08:00:00Z', 'endedAt', '2031-03-05T09:00:00Z', 'distanceKm', 10))$$,
  '42501', NULL, '(f4) anon bị chặn gọi teacher_nhap_dat'
);

-- (g) GV A cố UPDATE/DELETE dat_sessions, dat_raw_records, dat_adjustment_logs -> bị chặn
SELECT pg_temp.switch_actor('authenticated', '95000000-0000-0000-0000-000000000011');
WITH u AS (UPDATE public.dat_sessions SET "distanceMeters" = 999999 WHERE "enrollmentId" = 950001 RETURNING 1)
SELECT is((SELECT count(*)::int FROM u), 0, '(g1) GV A không thể UPDATE dat_sessions qua RLS');
WITH d AS (DELETE FROM public.dat_sessions WHERE "enrollmentId" = 950001 RETURNING 1)
SELECT is((SELECT count(*)::int FROM d), 0, '(g2) GV A không thể DELETE dat_sessions qua RLS');
SELECT throws_ok(
  $$UPDATE public.dat_raw_records SET payload = '{}'::jsonb$$,
  '42501', NULL, '(g3) GV A bị chặn UPDATE dat_raw_records'
);
SELECT throws_ok(
  $$DELETE FROM public.dat_raw_records$$,
  '42501', NULL, '(g4) GV A bị chặn DELETE dat_raw_records'
);
SELECT throws_ok(
  $$DELETE FROM public.dat_adjustment_logs$$,
  '42501', NULL, '(g5) GV A bị chặn DELETE dat_adjustment_logs'
);
SELECT is(
  (SELECT count(*)::int FROM public.dat_sessions WHERE "enrollmentId" = 950001),
  2,
  '(g6) GV A vẫn SELECT được dat_sessions của học viên đang phụ trách (đã kích hoạt)'
);
SELECT is(
  (SELECT count(*)::int FROM public.dat_sessions WHERE "enrollmentId" IN (950002, 950003, 950004)),
  0,
  '(g7) GV A không SELECT được dat_sessions ngoài phạm vi'
);

SELECT * FROM finish();
ROLLBACK;
