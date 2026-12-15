BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT no_plan();

-- Hàm chuyển ngữ cảnh phiên JWT Supabase trong giao dịch kiểm thử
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

-- ===== Dựng dữ liệu kiểm thử cô lập (id >= 910000, tự ROLLBACK cuối file) =====
INSERT INTO auth.users (id, email) VALUES
  ('91000000-0000-0000-0000-000000000001', 'pgtap.hva@gmail.com'),
  ('91000000-0000-0000-0000-000000000002', 'pgtap.hvb@gmail.com'),
  ('91000000-0000-0000-0000-000000000003', 'pgtap.hvc@gmail.com'),
  ('91000000-0000-0000-0000-000000000011', 'pgtap.gva@minhhuy.test'),
  ('91000000-0000-0000-0000-000000000012', 'pgtap.gvb@minhhuy.test');

INSERT INTO public.users (id, email, name, role, "isActive", "authId") VALUES
  (910001, 'pgtap.hva@gmail.com', 'HV A [TEST]', 'STUDENT', true, '91000000-0000-0000-0000-000000000001'),
  (910002, 'pgtap.hvb@gmail.com', 'HV B [TEST]', 'STUDENT', true, '91000000-0000-0000-0000-000000000002'),
  (910003, 'pgtap.hvc@gmail.com', 'HV C Chưa KH [TEST]', 'STUDENT', true, '91000000-0000-0000-0000-000000000003'),
  (910011, 'pgtap.gva@minhhuy.test', 'GV A [TEST]', 'TEACHER', true, '91000000-0000-0000-0000-000000000011'),
  (910012, 'pgtap.gvb@minhhuy.test', 'GV B [TEST]', 'TEACHER', true, '91000000-0000-0000-0000-000000000012');

INSERT INTO public.student_profiles (id, "userId") VALUES
  (910001, 910001),
  (910002, 910002),
  (910003, 910003);

INSERT INTO public.teacher_profiles (id, "userId") VALUES
  (910011, 910011),
  (910012, 910012);

INSERT INTO public.license_classes (code, name, vehicles, "minAge", "validityYears", "trainingHoursManual", "trainingHoursAuto", "trainingKm")
VALUES ('B', 'Hạng B [TEST]', 'Ô tô con', 18, 10, 20, 12, 810)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.courses ("licenseClassCode", transmission, tuition, description)
VALUES ('B', 'MANUAL', 16500000, 'Gói B số sàn [TEST]')
ON CONFLICT ("licenseClassCode", transmission) DO NOTHING;

-- Đảm bảo có cấu hình đề và câu hỏi cho hạng B nếu chạy trên DB rỗng chưa seed
INSERT INTO public.exam_configs ("licenseClassCode", "effectiveFrom", "questionCount", "criticalCount", "durationMinutes", "passScore")
SELECT 'B', '2020-01-01', 1, 0, 20, 1
WHERE NOT EXISTS (SELECT 1 FROM public.exam_configs WHERE "licenseClassCode" = 'B');

INSERT INTO public.questions (id, content, "isCritical", "isActive")
VALUES (910001, 'Câu hỏi thử [TEST]?', false, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.answers (id, "questionId", content, "isCorrect", "order")
VALUES
  (910001, 910001, 'Đáp án đúng [TEST]', true, 1),
  (910002, 910001, 'Đáp án sai [TEST]', false, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.question_license_classes ("questionId", "licenseClassCode")
VALUES (910001, 'B')
ON CONFLICT DO NOTHING;

INSERT INTO public.classes (id, code, name, "licenseClassCode", "startDate") VALUES
  (910001, 'CLS-A-910', 'Lớp A [TEST]', 'B', '2026-12-01'),
  (910002, 'CLS-B-910', 'Lớp B [TEST]', 'B', '2026-12-02'),
  (910003, 'CLS-C-910', 'Lớp C [TEST]', 'B', '2026-12-03');

INSERT INTO public.theory_schedules (id, "classId", "teacherId", "startsAt", "endsAt", room, "createdById") VALUES
  (910001, 910001, 910011, '2030-05-01 08:00', '2030-05-01 10:00', 'P101', 910011),
  (910002, 910002, 910012, '2030-05-02 08:00', '2030-05-02 10:00', 'P102', 910012),
  (910003, 910003, 910011, '2030-05-03 08:00', '2030-05-03 10:00', 'P103', 910011);

INSERT INTO public.learning_modules (id, title, "licenseClassCode", "order", "isPublished")
VALUES (910001, 'Chương 1 [TEST]', 'B', 910, true);

INSERT INTO public.lessons (id, "moduleId", title, content, "order", "isPublished")
VALUES (910001, 910001, 'Bài 1 [TEST]', 'Nội dung [TEST]', 1, true);

INSERT INTO public.learning_resources (id, "lessonId", title, type, url, "order")
VALUES (910001, 910001, 'Tài liệu 1 [TEST]', 'LINK', 'https://example.invalid/doc', 1);

-- 3 hồ sơ: HV A đóng đủ Đợt 1 (8.25tr), HV B đóng đủ Đợt 1 (8.25tr), HV C chỉ mới đóng 3tr (< 8.25tr -> chưa kích hoạt BR27)
INSERT INTO public.registrations (id, code, "fullName", "birthDate", phone, email, "nationalId", "nationalIdHash", address, "consentAt", "feeSchedule", "courseId", status)
VALUES
  (910001, 'REG910001', 'HV A [TEST]', '2000-01-10', '0909100001', 'pgtap.hva@gmail.com', 'enc_a', 'hash_910001', 'TP.HCM', now(), '{8250000,8250000}', (SELECT id FROM public.courses WHERE "licenseClassCode" = 'B' AND transmission = 'MANUAL'), 'ASSIGNED'),
  (910002, 'REG910002', 'HV B [TEST]', '2000-02-20', '0909100002', 'pgtap.hvb@gmail.com', 'enc_b', 'hash_910002', 'TP.HCM', now(), '{8250000,8250000}', (SELECT id FROM public.courses WHERE "licenseClassCode" = 'B' AND transmission = 'MANUAL'), 'ASSIGNED'),
  (910003, 'REG910003', 'HV C [TEST]', '2000-03-15', '0909100003', 'pgtap.hvc@gmail.com', 'enc_c', 'hash_910003', 'TP.HCM', now(), '{8250000,8250000}', (SELECT id FROM public.courses WHERE "licenseClassCode" = 'B' AND transmission = 'MANUAL'), 'ASSIGNED');

INSERT INTO public.payments (id, "registrationId", installment, "orderCode", amount, channel, status, "paidAt") VALUES
  (910001, 910001, 1, 910001, 8250000, 'CASH', 'PAID', now()),
  (910002, 910002, 1, 910002, 8250000, 'CASH', 'PAID', now()),
  (910003, 910002, 2, 910003, 8250000, 'PAYOS', 'PENDING', NULL),
  (910004, 910003, 1, 910004, 3000000, 'CASH', 'PAID', now());

INSERT INTO public.incidental_fees (id, "registrationId", type, description, amount, status, "createdById") VALUES
  (910001, 910001, 'EXTRA_PRACTICE', 'Phí sa hình HV A', 500000, 'UNPAID', 910011),
  (910002, 910002, 'EXTRA_PRACTICE', 'Phí sa hình HV B', 500000, 'UNPAID', 910012);

INSERT INTO public.student_documents (id, "registrationId", type, status) VALUES
  (910001, 910001, 'PHOTO_3X4', 'SUBMITTED'),
  (910002, 910002, 'PHOTO_3X4', 'SUBMITTED');

INSERT INTO public.enrollments (id, "studentId", "registrationId", "classId", status) VALUES
  (910001, 910001, 910001, 910001, 'STUDYING'),
  (910002, 910002, 910002, 910002, 'STUDYING'),
  (910003, 910003, 910003, 910003, 'STUDYING');

-- Phân công: GV A đang dạy HV A (910001) và HV C chưa kích hoạt (910003); GV A từng dạy HV B nhưng đã kết thúc (endedAt IS NOT NULL); GV B đang dạy HV B (910002)
INSERT INTO public.teacher_assignments (id, "enrollmentId", "teacherId", "assignedById", "startedAt", "endedAt") VALUES
  (910001, 910001, 910011, 910011, now() - interval '10 days', NULL),
  (910002, 910002, 910011, 910011, now() - interval '20 days', now() - interval '5 days'),
  (910003, 910002, 910012, 910012, now() - interval '5 days', NULL),
  (910004, 910003, 910011, 910011, now() - interval '3 days', NULL);

INSERT INTO public.teacher_availabilities (id, "teacherId", "startsAt", "endsAt", type) VALUES
  (910001, 910011, '2030-05-10 08:00', '2030-05-10 12:00', 'AVAILABLE'),
  (910002, 910012, '2030-05-10 08:00', '2030-05-10 12:00', 'AVAILABLE');

INSERT INTO public.teacher_requests (id, "enrollmentId", "requestedById", type, content, status) VALUES
  (910002, 910002, 910012, 'DATA_CORRECTION', 'Đề nghị chỉnh dữ liệu HV B', 'PENDING');

INSERT INTO public.student_lesson_progress ("enrollmentId", "lessonId", "openedAt", "completedAt") VALUES
  (910001, 910001, now(), now()),
  (910002, 910001, now(), now());

INSERT INTO public.exam_attempts (id, "enrollmentId", "examConfigId", "startedAt") VALUES
  (910001, 910001, (SELECT id FROM public.exam_configs WHERE "licenseClassCode" = 'B' ORDER BY "effectiveFrom" DESC LIMIT 1), now()),
  (910002, 910002, (SELECT id FROM public.exam_configs WHERE "licenseClassCode" = 'B' ORDER BY "effectiveFrom" DESC LIMIT 1), now());

INSERT INTO public.exam_attempt_answers ("attemptId", "questionId", "order", "isCritical") VALUES
  (910001, 910001, 0, false),
  (910002, 910001, 0, false);

INSERT INTO public.exam_sessions (id, "licenseClassCode", kind, "examDate", "tuitionDueDate", "createdById")
VALUES (910001, 'B', 'GRADUATION', '2030-06-01', '2030-05-20', 910011);

INSERT INTO public.exam_registrations (id, "sessionId", "enrollmentId", status) VALUES
  (910001, 910001, 910001, 'PENDING'),
  (910002, 910001, 910002, 'PENDING');

INSERT INTO public.practice_schedules (id, "enrollmentId", "teacherId", "startsAt", "endsAt", status, "createdById") VALUES
  (910001, 910001, 910011, '2030-05-15 08:00', '2030-05-15 10:00', 'CONFIRMED', 910011),
  (910002, 910002, 910012, '2030-05-16 08:00', '2030-05-16 10:00', 'CONFIRMED', 910012),
  (910003, 910001, 910011, '2030-05-17 08:00', '2030-05-17 10:00', 'CONFIRMED', 910011);

INSERT INTO public.practice_sessions (id, "scheduleId", attendance, "visibleToStudent", "recordedById") VALUES
  (910001, 910001, 'PRESENT', true, 910011),
  (910002, 910002, 'PRESENT', true, 910012),
  (910003, 910003, 'PRESENT', false, 910011);

INSERT INTO public.practice_evaluations (id, "sessionId", skill, result) VALUES
  (910001, 910001, 'Đề-pa lên dốc', 'ACHIEVED'),
  (910002, 910002, 'Ghép xe dọc', 'ACHIEVED'),
  (910003, 910003, 'Ghi chú nội bộ ẩn HV', 'NEEDS_PRACTICE');

INSERT INTO public.extra_practice_bookings (id, "enrollmentId", "startsAt", "endsAt", hours, "hourlyRate", amount, status) VALUES
  (910002, 910002, '2030-05-20 08:00', '2030-05-20 09:00', 1, 500000, 500000, 'PENDING');

INSERT INTO public.dat_import_jobs (id, source, status) VALUES (910001, 'FILE', 'COMPLETED');
INSERT INTO public.dat_raw_records (id, "importJobId", "dedupKey", payload) VALUES
  (910001, 910001, 'pgtap:910001', '{"hv":"A"}'),
  (910002, 910001, 'pgtap:910002', '{"hv":"B"}');

INSERT INTO public.dat_sessions (id, "rawRecordId", source, "enrollmentId", "startedAt", "endedAt", "distanceMeters", "durationSeconds", "nightSeconds", verification) VALUES
  (910001, 910001, 'FILE', 910001, '2030-05-11 08:00', '2030-05-11 09:00', 35000, 3600, 0, 'VERIFIED'),
  (910002, 910002, 'FILE', 910002, '2030-05-11 08:00', '2030-05-11 09:00', 40000, 3600, 0, 'VERIFIED');

INSERT INTO public.notifications (id, title, body) VALUES
  (910001, 'Thông báo riêng HV A', 'Nội dung A'),
  (910002, 'Thông báo riêng HV B', 'Nội dung B');

INSERT INTO public.notification_recipients ("notificationId", "userId") VALUES
  (910001, 910001),
  (910002, 910002);

-- =====================================================================
-- PHẦN 1: HỌC VIÊN A ĐỌC / GHI / GỌI RPC TRÊN DỮ LIỆU HỌC VIÊN B -> CHẶN 100%
-- =====================================================================
SELECT pg_temp.switch_actor('authenticated', '91000000-0000-0000-0000-000000000001');

SELECT is(public.trang_thai_kich_hoat(), true, 'Học viên A đã đóng đủ Đợt 1 nên trang_thai_kich_hoat() = true');

SELECT is((SELECT count(*)::int FROM public.registrations WHERE id = 910002), 0, 'IDOR: HV A không đọc được hồ sơ đăng ký của HV B');
SELECT is((SELECT count(*)::int FROM public.payments WHERE "registrationId" = 910002), 0, 'IDOR: HV A không đọc được giao dịch học phí của HV B');
SELECT is((SELECT count(*)::int FROM public.incidental_fees WHERE "registrationId" = 910002), 0, 'IDOR: HV A không đọc được phí phát sinh của HV B');
SELECT is((SELECT count(*)::int FROM public.student_documents WHERE "registrationId" = 910002), 0, 'IDOR: HV A không đọc được giấy tờ của HV B');
SELECT is((SELECT count(*)::int FROM public.enrollments WHERE id = 910002), 0, 'IDOR: HV A không đọc được ghi danh của HV B');
SELECT is((SELECT count(*)::int FROM public.classes WHERE id = 910002), 0, 'IDOR: HV A không đọc được lớp học của HV B');
SELECT is((SELECT count(*)::int FROM public.theory_schedules WHERE "classId" = 910002), 0, 'IDOR: HV A không đọc được lịch lý thuyết lớp HV B');
SELECT is((SELECT count(*)::int FROM public.student_lesson_progress WHERE "enrollmentId" = 910002), 0, 'IDOR: HV A không đọc được tiến độ bài học của HV B');
SELECT is((SELECT count(*)::int FROM public.exam_attempts WHERE "enrollmentId" = 910002), 0, 'IDOR: HV A không đọc được lượt thi thử của HV B');
SELECT is((SELECT count(*)::int FROM public.exam_attempt_answers WHERE "attemptId" = 910002), 0, 'IDOR: HV A không đọc được bài làm thi thử của HV B');
SELECT is((SELECT count(*)::int FROM public.exam_registrations WHERE "enrollmentId" = 910002), 0, 'IDOR: HV A không đọc được đăng ký kỳ thi của HV B');
SELECT is((SELECT count(*)::int FROM public.practice_schedules WHERE "enrollmentId" = 910002), 0, 'IDOR: HV A không đọc được lịch thực hành của HV B');
SELECT is((SELECT count(*)::int FROM public.practice_sessions WHERE id = 910002), 0, 'IDOR: HV A không đọc được buổi thực hành của HV B');
SELECT is((SELECT count(*)::int FROM public.practice_sessions WHERE id = 910003), 0, 'RLS: HV A không đọc được buổi thực hành có visibleToStudent = false');
SELECT is((SELECT count(*)::int FROM public.practice_evaluations WHERE "sessionId" IN (910002, 910003)), 0, 'IDOR: HV A không đọc được đánh giá thực hành của HV B hoặc buổi ẩn');
SELECT is((SELECT count(*)::int FROM public.extra_practice_bookings WHERE "enrollmentId" = 910002), 0, 'IDOR: HV A không đọc được lịch đặt tập thêm của HV B');
SELECT is((SELECT count(*)::int FROM public.dat_sessions WHERE "enrollmentId" = 910002), 0, 'IDOR: HV A không đọc được phiên DAT của HV B');
SELECT is((SELECT count(*)::int FROM public.notifications WHERE id = 910002), 0, 'IDOR: HV A không đọc được thông báo riêng của HV B');
SELECT is((SELECT count(*)::int FROM public.notification_recipients WHERE "userId" = 910002), 0, 'IDOR: HV A không đọc được hộp thư thông báo của HV B');
SELECT is((SELECT count(*)::int FROM public.users WHERE id = 910002), 0, 'IDOR: HV A không đọc được tài khoản users của HV B');
SELECT is((SELECT count(*)::int FROM public.student_profiles WHERE id = 910002), 0, 'IDOR: HV A không đọc được student_profiles của HV B');
SELECT is((SELECT count(*)::int FROM public.teacher_assignments WHERE "enrollmentId" = 910002), 0, 'IDOR: HV A không đọc được phân công giáo viên của HV B');
SELECT is((SELECT count(*)::int FROM public.teacher_availabilities WHERE "teacherId" = 910012), 0, 'IDOR: HV A không đọc được lịch rảnh của GV B không dạy mình');

-- Bảng nội bộ tuyệt đối không mở cho học viên đọc trực tiếp (kể cả đáp án đề thi)
SELECT is((SELECT count(*)::int FROM public.answers), 0, 'Bảo mật đề thi: HV A không đọc trực tiếp được bảng answers (chống lộ isCorrect)');
SELECT is((SELECT count(*)::int FROM public.questions), 0, 'Bảo mật đề thi: HV A không đọc trực tiếp được bảng questions');
SELECT is((SELECT count(*)::int FROM public.dat_raw_records), 0, 'Bảo mật DAT: HV A không đọc được dat_raw_records');
SELECT is((SELECT count(*)::int FROM public.audit_logs), 0, 'Bảo mật nhật ký: HV A không đọc được audit_logs');

-- HV A ghi chéo vào dữ liệu của HV B -> bị chặn
SELECT throws_ok(
  $$INSERT INTO public.student_lesson_progress ("enrollmentId", "lessonId") VALUES (910002, 910001)$$,
  '42501',
  NULL,
  'IDOR WRITE: HV A bị chặn INSERT tiến độ học cho enrollment của HV B'
);

SELECT throws_ok(
  $$INSERT INTO public.extra_practice_bookings ("enrollmentId", "startsAt", "endsAt", hours, "hourlyRate", amount, status)
    VALUES (910002, '2030-05-25 08:00', '2030-05-25 09:00', 1, 500000, 500000, 'PENDING')$$,
  '42501',
  NULL,
  'IDOR WRITE: HV A bị chặn đặt giờ tập thêm cho enrollment của HV B'
);

UPDATE public.notification_recipients SET "readAt" = now() WHERE "notificationId" = 910002 AND "userId" = 910002;
RESET ROLE;
SELECT is(
  (SELECT count(*)::int FROM public.notification_recipients WHERE "notificationId" = 910002 AND "userId" = 910002 AND "readAt" IS NOT NULL),
  0,
  'IDOR UPDATE: HV A không đánh dấu đã đọc được thông báo của HV B'
);
SELECT pg_temp.switch_actor('authenticated', '91000000-0000-0000-0000-000000000001');

-- HV A gọi RPC bằng ID của HV B -> bị chặn 100% với mã 42501
SELECT throws_ok(
  $$SELECT public.bat_dau_thi(910002, NULL)$$,
  '42501',
  NULL,
  'IDOR RPC: HV A bị chặn bat_dau_thi trên enrollment của HV B'
);

SELECT throws_ok(
  $$SELECT public.thi_xem_luot(910002)$$,
  '42501',
  NULL,
  'IDOR RPC: HV A bị chặn thi_xem_luot trên lượt thi của HV B'
);

SELECT throws_ok(
  $$SELECT public.nop_bai(910002, '[]'::jsonb)$$,
  '42501',
  NULL,
  'IDOR RPC: HV A bị chặn nop_bai trên lượt thi của HV B'
);

SELECT throws_ok(
  $$SELECT public.payos_chuan_bi_lien_ket(910002, 'INSTALLMENT')$$,
  '42501',
  NULL,
  'IDOR RPC: HV A bị chặn tạo link PayOS cho hồ sơ của HV B'
);

SELECT throws_ok(
  $$SELECT public.payos_quyen_doi_soat(910003)$$,
  '42501',
  NULL,
  'IDOR RPC: HV A bị chặn đối soát đơn PayOS của HV B'
);

SELECT throws_ok(
  $$SELECT public.thanh_toan_trang_thai(910003)$$,
  '42501',
  NULL,
  'IDOR RPC: HV A bị chặn xem trạng thái đơn của HV B'
);

SELECT throws_ok(
  $$SELECT public.thanh_toan_bien_nhan(910002)$$,
  '42501',
  NULL,
  'IDOR RPC: HV A bị chặn xem biên nhận của HV B'
);

SELECT throws_ok(
  $$SELECT public.xem_ngay_sinh(910002)$$,
  '42501',
  NULL,
  'IDOR RPC: HV A bị chặn xem ngày sinh của HV B'
);

SELECT throws_ok(
  $$SELECT public.xem_cccd_ma_hoa(910001)$$,
  '42501',
  NULL,
  'BR24 RPC: HV A không gọi được xem_cccd_ma_hoa kể cả trên hồ sơ của mình'
);

-- =====================================================================
-- PHẦN 2: HỌC VIÊN C CHƯA KÍCH HOẠT (CHƯA ĐỦ ĐỢT 1 - BR27) -> CHẶN BẢNG HỌC TẬP
-- =====================================================================
SELECT pg_temp.switch_actor('authenticated', '91000000-0000-0000-0000-000000000003');

SELECT is(public.trang_thai_kich_hoat(), false, 'BR27: HV C mới đóng 3tr (< 8.25tr Đợt 1) nên trang_thai_kich_hoat() = false');
SELECT is((SELECT count(*)::int FROM public.payments WHERE "registrationId" = 910003), 1, 'BR27: HV C chưa kích hoạt vẫn xem được giao dịch học phí của mình để đóng tiền');

SELECT is((SELECT count(*)::int FROM public.enrollments WHERE id = 910003), 0, 'BR27: HV C chưa kích hoạt bị chặn đọc enrollments');
SELECT is((SELECT count(*)::int FROM public.learning_modules), 0, 'BR27: HV C chưa kích hoạt bị chặn đọc learning_modules');
SELECT is((SELECT count(*)::int FROM public.lessons), 0, 'BR27: HV C chưa kích hoạt bị chặn đọc lessons');
SELECT is((SELECT count(*)::int FROM public.learning_resources), 0, 'BR27: HV C chưa kích hoạt bị chặn đọc learning_resources');
SELECT is((SELECT count(*)::int FROM public.theory_schedules), 0, 'BR27: HV C chưa kích hoạt bị chặn đọc theory_schedules');
SELECT is((SELECT count(*)::int FROM public.exam_sessions), 0, 'BR27: HV C chưa kích hoạt bị chặn đọc exam_sessions');
SELECT is((SELECT count(*)::int FROM public.vehicles), 0, 'BR27: HV C chưa kích hoạt bị chặn đọc vehicles');

SELECT throws_ok(
  $$INSERT INTO public.student_lesson_progress ("enrollmentId", "lessonId") VALUES (910003, 910001)$$,
  '42501',
  NULL,
  'BR27 WRITE: HV C chưa kích hoạt bị chặn ghi tiến độ bài học'
);

SELECT throws_ok(
  $$SELECT public.thi_lich_su()$$,
  '42501',
  'ACCOUNT_PENDING_ACTIVATION',
  'BR27 RPC: HV C gọi thi_lich_su() bị chặn với mã ACCOUNT_PENDING_ACTIVATION'
);

SELECT throws_ok(
  $$SELECT public.bat_dau_thi(910003, NULL)$$,
  '42501',
  'ACCOUNT_PENDING_ACTIVATION',
  'BR27 RPC: HV C gọi bat_dau_thi() bị chặn với mã ACCOUNT_PENDING_ACTIVATION'
);

SELECT throws_ok(
  $$SELECT public.on_tap_cau_hoi('B', NULL, false)$$,
  '42501',
  'ACCOUNT_PENDING_ACTIVATION',
  'BR27 RPC: HV C gọi on_tap_cau_hoi() bị chặn với mã ACCOUNT_PENDING_ACTIVATION'
);

-- =====================================================================
-- PHẦN 3: GIÁO VIÊN A TRUY CẬP HV CỦA GV B HOẶC HV CHƯA ĐỦ ĐỢT 1 (BR27) -> CHẶN 100%
-- =====================================================================
SELECT pg_temp.switch_actor('authenticated', '91000000-0000-0000-0000-000000000011');

SELECT is((SELECT count(*)::int FROM public.enrollments WHERE id = 910001), 1, 'GV A thấy học viên A đang phụ trách và đã đóng đủ Đợt 1');
SELECT is((SELECT count(*)::int FROM public.enrollments WHERE id = 910002), 0, 'IDOR GV: GV A bị chặn đọc HV B của GV B (kể cả từng phụ trách nhưng endedAt đã đóng)');
SELECT is((SELECT count(*)::int FROM public.enrollments WHERE id = 910003), 0, 'BR27 GV: GV A bị chặn đọc HV C được giao nhưng chưa đóng đủ Đợt 1');

SELECT is((SELECT count(*)::int FROM public.dat_sessions WHERE "enrollmentId" IN (910002, 910003)), 0, 'IDOR GV: GV A không đọc được phiên DAT của HV B hoặc HV C chưa kích hoạt');
SELECT is((SELECT count(*)::int FROM public.practice_schedules WHERE "enrollmentId" IN (910002, 910003)), 0, 'IDOR GV: GV A không đọc được lịch thực hành của HV B hoặc HV C');
SELECT is((SELECT count(*)::int FROM public.student_lesson_progress WHERE "enrollmentId" = 910002), 0, 'IDOR GV: GV A không đọc được tiến độ lý thuyết của HV B');
SELECT is((SELECT count(*)::int FROM public.exam_attempts WHERE "enrollmentId" = 910002), 0, 'IDOR GV: GV A không đọc được bài thi thử của HV B');
SELECT is((SELECT count(*)::int FROM public.teacher_requests WHERE id = 910002), 0, 'IDOR GV: GV A không đọc được yêu cầu điều chỉnh của GV B');
SELECT is((SELECT count(*)::int FROM public.payments), 0, 'Phân quyền GV: Giáo viên không đọc được bảng học phí payments');

SELECT throws_ok(
  $$INSERT INTO public.practice_sessions ("scheduleId", attendance, "recordedById") VALUES (910002, 'PRESENT', 910011)$$,
  '42501',
  NULL,
  'IDOR GV WRITE: GV A bị chặn ghi nhận buổi thực hành cho lịch của GV B'
);

SELECT throws_ok(
  $$INSERT INTO public.teacher_requests ("enrollmentId", "requestedById", type, content, status)
    VALUES (910002, 910011, 'DATA_CORRECTION', 'Gửi chéo sang HV B', 'PENDING')$$,
  '42501',
  NULL,
  'IDOR GV WRITE: GV A bị chặn tạo teacher_requests cho HV của GV B'
);

SELECT throws_ok(
  $$INSERT INTO public.teacher_requests ("enrollmentId", "requestedById", type, content, status)
    VALUES (910003, 910011, 'DATA_CORRECTION', 'Gửi cho HV C chưa kích hoạt', 'PENDING')$$,
  '42501',
  NULL,
  'BR27 GV WRITE: GV A bị chặn tạo teacher_requests cho HV C chưa đóng đủ Đợt 1'
);

SELECT throws_ok(
  $$SELECT public.xem_ngay_sinh(910002)$$,
  '42501',
  NULL,
  'IDOR GV RPC: GV A bị chặn xem ngày sinh của HV B'
);

SELECT throws_ok(
  $$SELECT public.xem_ngay_sinh(910003)$$,
  '42501',
  NULL,
  'BR27 GV RPC: GV A bị chặn xem ngày sinh của HV C chưa đóng đủ Đợt 1'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
