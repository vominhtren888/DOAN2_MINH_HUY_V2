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

-- ===== Dựng dữ liệu thử nghiệm cho PayOS, thu quầy BR28, khóa BR27, nhắc nhở BR18 và bất biến =====
INSERT INTO auth.users (id, email) VALUES
  ('94000000-0000-0000-0000-000000000001', 'pgtap.ketoan94@minhhuy.test'),
  ('94000000-0000-0000-0000-000000000002', 'pgtap.hv.payos@gmail.com'),
  ('94000000-0000-0000-0000-000000000003', 'pgtap.hv.quay@gmail.com');

INSERT INTO public.users (id, email, name, role, "isActive", "authId") VALUES
  (940001, 'pgtap.ketoan94@minhhuy.test', 'Kế toán 94 [TEST]', 'ACCOUNTANT', true, '94000000-0000-0000-0000-000000000001'),
  (940002, 'pgtap.hv.payos@gmail.com', 'HV PayOS [TEST]', 'STUDENT', true, '94000000-0000-0000-0000-000000000002'),
  (940003, 'pgtap.hv.quay@gmail.com', 'HV Quầy [TEST]', 'STUDENT', true, '94000000-0000-0000-0000-000000000003');

INSERT INTO public.student_profiles (id, "userId") VALUES
  (940002, 940002),
  (940003, 940003);

INSERT INTO public.license_classes (code, name, vehicles, "minAge", "validityYears", "trainingHoursManual", "trainingHoursAuto", "trainingKm")
VALUES ('T4', 'Hạng T4 [TEST]', 'Ô tô con', 18, 10, 20, 12, 810)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.courses (id, "licenseClassCode", transmission, tuition, description)
VALUES (940001, 'T4', 'MANUAL', 16500000, 'Gói T4 16.5tr [TEST]')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.fee_installments (id, "courseId", "order", amount, "dueNote") VALUES
  (940001, 940001, 1, 8250000, 'Đợt 1'),
  (940002, 940001, 2, 8250000, 'Đợt 2')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.registrations (id, code, "fullName", "birthDate", phone, email, "nationalId", "nationalIdHash", address, "consentAt", "feeSchedule", "courseId", status)
VALUES
  (940002, 'REG940002', 'HV PayOS [TEST]', '2001-01-01', '0909400002', 'pgtap.hv.payos@gmail.com', 'enc_942', 'hash_940002', 'TP.HCM', now(), '{8250000,8250000}', 940001, 'ASSIGNED'),
  (940003, 'REG940003', 'HV Quầy [TEST]', '2001-02-02', '0909400003', 'pgtap.hv.quay@gmail.com', 'enc_943', 'hash_940003', 'TP.HCM', now(), '{8250000,8250000}', 940001, 'ASSIGNED');

INSERT INTO public.enrollments (id, "studentId", "registrationId", status) VALUES
  (940002, 940002, 940002, 'STUDYING'),
  (940003, 940003, 940003, 'STUDYING');

-- Đơn PayOS đang chờ cho HV PayOS (Đợt 1 = 8.250.000đ)
INSERT INTO public.payments (id, "registrationId", installment, "orderCode", amount, channel, status)
VALUES (940002, 940002, 1, 940002, 8250000, 'PAYOS', 'PENDING');

-- =====================================================================
-- 1. PAYOS: ghi_nhan_da_tra chỉ cho service_role, từ chối thiếu tiền, idempotent khi webhook + sync gọi liên tiếp
-- =====================================================================
SELECT pg_temp.switch_actor('authenticated', '94000000-0000-0000-0000-000000000002');
SELECT throws_ok(
  $$SELECT public.ghi_nhan_da_tra(940002, 8250000, 'FT-FAKE', '2026-12-16 10:00:00', '{}'::jsonb, 'sync')$$,
  '42501',
  NULL,
  'Bảo mật PayOS: authenticated không được tự gọi ghi_nhan_da_tra()'
);

SELECT pg_temp.switch_actor('service_role', NULL);

-- Payload thử của PayOS (đơn không tồn tại) không làm nổ lỗi, trả UNKNOWN_ORDER
SELECT is(
  public.ghi_nhan_da_tra(999999999, 2000, 'FT-PING', '2026-12-16 10:00:00', '{"ping":true}'::jsonb, 'webhook'),
  'UNKNOWN_ORDER',
  'PayOS webhook đơn không tồn tại trả UNKNOWN_ORDER an toàn'
);

-- Tiền nhận < số cần thu -> từ chối, giữ nguyên PENDING, chưa kích hoạt
SELECT is(
  public.ghi_nhan_da_tra(940002, 8249999, 'FT-SHORT', '2026-12-16 10:01:00', '{"short":true}'::jsonb, 'webhook'),
  'AMOUNT_MISMATCH',
  'PayOS: số tiền nhận thấp hơn số cần thu bị từ chối với AMOUNT_MISMATCH'
);

RESET ROLE;
SELECT is((SELECT status::text FROM public.payments WHERE id = 940002), 'PENDING', 'Đơn thiếu tiền vẫn giữ trạng thái PENDING');
SELECT is(public.ho_so_da_kich_hoat(940002), false, 'Đơn thiếu tiền không kích hoạt tài khoản học viên');

-- Gọi lần 1 (webhook) và lần 2 liên tiếp (sync) -> chỉ cộng đúng 1 lần!
SELECT pg_temp.switch_actor('service_role', NULL);
SELECT is(
  public.ghi_nhan_da_tra(940002, 8250000, 'FT-OK-01', '2026-12-16 10:05:00', '{"code":"00"}'::jsonb, 'webhook'),
  'PAID',
  'PayOS lần 1 (webhook): ghi nhận thành công trả PAID'
);

SELECT is(
  public.ghi_nhan_da_tra(940002, 8250000, 'FT-OK-01', '2026-12-16 10:05:02', '{"code":"00"}'::jsonb, 'sync'),
  'ALREADY_PAID',
  'PayOS lần 2 liên tiếp (sync): idempotent trả ALREADY_PAID, không ghi trùng'
);

RESET ROLE;
SELECT is(
  (SELECT coalesce(sum(amount), 0)::int FROM public.payments WHERE "registrationId" = 940002 AND status = 'PAID'),
  8250000,
  'PayOS idempotent: tổng tiền PAID chỉ cộng đúng 1 lần (8.250.000đ)'
);

SELECT is(
  (SELECT count(*)::int FROM public.audit_logs WHERE action = 'PAYOS_PAID' AND "entityId" = '940002'),
  1,
  'PayOS idempotent: nhật ký PAYOS_PAID chỉ ghi đúng 1 lần'
);

SELECT is(public.ho_so_da_kich_hoat(940002), true, 'BR27: Đóng đủ Đợt 1 qua PayOS mở khóa học viên ngay lập tức');

-- =====================================================================
-- 2. THU QUẦY LẺ NHIỀU LẦN (BR28), KHÔNG VƯỢT CÔNG NỢ, HỦY PHIẾU GHI CANCELLED VÀ TỰ KHÓA LẠI BR27
-- =====================================================================
SELECT pg_temp.switch_actor('authenticated', '94000000-0000-0000-0000-000000000001');

-- Lần 1: thu lẻ 3.000.000đ (< Đợt 1 8.250.000đ) -> chưa kích hoạt
SELECT lives_ok(
  $$SELECT public.thu_quay(940003, 'INSTALLMENT', 3000000, 'TIEN_MAT', 'PT-940-1', CURRENT_DATE, 'Thu lẻ đợt 1 lần 1')$$,
  'BR28: Kế toán thu lẻ lần 1 (3.000.000đ) thành công'
);
SELECT is(public.ho_so_da_kich_hoat(940003), false, 'BR27: Tổng thu 3tr < 8.25tr Đợt 1 nên học viên vẫn chờ kích hoạt');

-- Lần 2: thu lẻ tiếp 5.250.000đ (cộng dồn đủ 8.250.000đ Đợt 1) -> mở khóa tức thì
SELECT lives_ok(
  $$SELECT public.thu_quay(940003, 'INSTALLMENT', 5250000, 'CHUYEN_KHOAN', 'PT-940-2', CURRENT_DATE, 'Thu lẻ đủ Đợt 1')$$,
  'BR28: Kế toán thu lẻ lần 2 (5.250.000đ) trên cùng Đợt 1 thành công'
);
SELECT is(public.ho_so_da_kich_hoat(940003), true, 'BR27: Cộng dồn 2 phiếu thu lẻ đủ 8.25tr -> kích hoạt học viên ngay');

-- Thu vượt công nợ còn lại (công nợ còn 8.250.000đ, nhập 8.250.001đ) -> bị từ chối
SELECT throws_ok(
  $$SELECT public.thu_quay(940003, 'INSTALLMENT', 8250001, 'TIEN_MAT', 'PT-940-OVER', CURRENT_DATE, 'Thu lố')$$,
  '23505',
  NULL,
  'BR28: Thu tiền tại quầy vượt công nợ còn lại bị chặn ngay trong transaction'
);

-- Hủy phiếu không nhập lý do -> bị chặn
SELECT throws_ok(
  format(
    $$SELECT public.huy_phieu_thu(%s, '   ')$$,
    (SELECT id FROM public.payments WHERE "registrationId" = 940003 AND "transactionRef" = 'PT-940-2')
  ),
  NULL,
  'Phải nhập lý do hủy (tối đa 500 ký tự)',
  'BR28: Hủy phiếu thu bắt buộc nhập lý do'
);

-- Hủy phiếu thu lần 2 (5.250.000đ) với lý do hợp lệ -> giữ dòng CANCELLED và tự khóa lại BR27
SELECT lives_ok(
  format(
    $$SELECT public.huy_phieu_thu(%s, 'Nhập sai số tiền phiếu PT-940-2')$$,
    (SELECT id FROM public.payments WHERE "registrationId" = 940003 AND "transactionRef" = 'PT-940-2')
  ),
  'BR28: Hủy phiếu thu tại quầy có lý do thành công'
);

RESET ROLE;
SELECT is(
  (SELECT status::text FROM public.payments WHERE "registrationId" = 940003 AND "transactionRef" = 'PT-940-2'),
  'CANCELLED',
  'BR28: Hủy phiếu thu giữ nguyên dòng với trạng thái CANCELLED (không xóa dòng)'
);

SELECT is(
  public.ho_so_da_kich_hoat(940003),
  false,
  'BR27 + BR28: Sau khi hủy phiếu khiến tổng PAID (3tr) < Đợt 1 (8.25tr), học viên tự động bị khóa lại ngay'
);

-- Kiểm tra chính học viên đó gọi RPC học tập bị chặn lại ngay với ACCOUNT_PENDING_ACTIVATION
SELECT pg_temp.switch_actor('authenticated', '94000000-0000-0000-0000-000000000003');
SELECT is(public.trang_thai_kich_hoat(), false, 'BR27: trang_thai_kich_hoat() của học viên trả false ngay sau khi phiếu thu bị hủy');
SELECT throws_ok(
  $$SELECT public.thi_lich_su()$$,
  '42501',
  'ACCOUNT_PENDING_ACTIVATION',
  'BR27: Học viên bị khóa lại không vào được RPC học tập sau khi hủy phiếu thu'
);

-- =====================================================================
-- 3. REMINDER_LOGS CHỐNG GỬI NHẮC TRÙNG (BR18)
-- =====================================================================
RESET ROLE;
INSERT INTO public.reminder_logs (type, "targetId", "userId")
VALUES ('TUITION_50_DUE_10D', 940003, 940003);

SELECT throws_ok(
  $$INSERT INTO public.reminder_logs (type, "targetId", "userId") VALUES ('TUITION_50_DUE_10D', 940003, 940003)$$,
  '23505',
  NULL,
  'BR18: reminder_logs chặn ghi trùng cùng (type, targetId, userId) để không gửi nhắc 2 lần'
);

-- =====================================================================
-- 4. TRIGGER BẤT BIẾN CHẶN UPDATE / DELETE TRÊN dat_raw_records, dat_adjustment_logs, audit_logs
-- =====================================================================
INSERT INTO public.dat_import_jobs (id, source, status) VALUES (940001, 'MANUAL', 'COMPLETED');
INSERT INTO public.dat_raw_records (id, "importJobId", "dedupKey", payload)
VALUES (940001, 940001, 'pgtap:immut:940001', '{"km":10}');

INSERT INTO public.dat_sessions (id, "rawRecordId", source, "enrollmentId", "startedAt", "endedAt", "distanceMeters", "durationSeconds", verification)
VALUES (940001, 940001, 'MANUAL', 940002, '2030-07-01 08:00', '2030-07-01 09:00', 10000, 3600, 'UNVERIFIED');

INSERT INTO public.dat_adjustment_logs (id, "sessionId", reason, before, after, "createdById")
VALUES (940001, 940001, 'Hiệu chỉnh thử nghiệm', '{"km":10}', '{"km":12}', 940001);

INSERT INTO public.audit_logs (id, "actorId", action, entity, "entityId")
VALUES (940001, 940001, 'TEST_IMMUTABLE', 'Payment', '940002');

SELECT throws_ok(
  $$UPDATE public.dat_raw_records SET payload = '{"km":99}'::jsonb WHERE id = 940001$$,
  NULL,
  NULL,
  'Trigger bất biến chặn UPDATE trên dat_raw_records'
);

SELECT throws_ok(
  $$DELETE FROM public.dat_raw_records WHERE id = 940001$$,
  NULL,
  NULL,
  'Trigger bất biến chặn DELETE trên dat_raw_records'
);

SELECT throws_ok(
  $$UPDATE public.dat_adjustment_logs SET reason = 'Sửa lại lý do' WHERE id = 940001$$,
  NULL,
  NULL,
  'Trigger bất biến chặn UPDATE trên dat_adjustment_logs'
);

SELECT throws_ok(
  $$DELETE FROM public.dat_adjustment_logs WHERE id = 940001$$,
  NULL,
  NULL,
  'Trigger bất biến chặn DELETE trên dat_adjustment_logs'
);

SELECT throws_ok(
  $$UPDATE public.audit_logs SET action = 'TAMPERED' WHERE id = 940001$$,
  NULL,
  NULL,
  'Trigger bất biến chặn UPDATE trên audit_logs'
);

SELECT throws_ok(
  $$DELETE FROM public.audit_logs WHERE id = 940001$$,
  NULL,
  NULL,
  'Trigger bất biến chặn DELETE trên audit_logs'
);

-- Nhật ký CMS ghi nội dung thay đổi như API cũ (migration 20261220000000)
RESET ROLE;
INSERT INTO auth.users (id, email) VALUES ('94000000-0000-0000-0000-000000000009', 'pgtap.admin94@minhhuy.test');
INSERT INTO public.users (id, email, name, role, "isActive", "authId") VALUES (940009, 'pgtap.admin94@minhhuy.test', 'Admin 94 [TEST]', 'ADMIN', true, '94000000-0000-0000-0000-000000000009');
SELECT pg_temp.switch_actor('authenticated', '94000000-0000-0000-0000-000000000009');
SELECT public.cms_luu('faqs', NULL, '{"group":"pgTAP","question":"Câu hỏi thử?","answer":"Trả lời thử","order":1}');
SELECT public.cms_luu_cai_dat('{"hotline":"0900000000"}');
RESET ROLE;
SELECT is((SELECT after FROM public.audit_logs WHERE "actorId" = 940009 AND action = 'CREATE_FAQ'), '{"group":"pgTAP","question":"Câu hỏi thử?"}'::jsonb, 'Nhật ký CREATE_FAQ có group và question');
SELECT is((SELECT after->'after' FROM public.audit_logs WHERE "actorId" = 940009 AND action = 'UPDATE_SETTINGS'), '{"hotline":"0900000000"}'::jsonb, 'Nhật ký UPDATE_SETTINGS có before/after');

SELECT * FROM finish();
ROLLBACK;
