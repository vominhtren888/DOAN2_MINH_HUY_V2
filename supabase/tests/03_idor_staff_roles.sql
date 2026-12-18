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

-- Dữ liệu mẫu nhân viên & hồ sơ
INSERT INTO auth.users (id, email) VALUES
  ('92000000-0000-0000-0000-000000000001', 'pgtap.admin@minhhuy.test'),
  ('92000000-0000-0000-0000-000000000002', 'pgtap.tuvan@minhhuy.test'),
  ('92000000-0000-0000-0000-000000000003', 'pgtap.ketoan@minhhuy.test');

INSERT INTO public.users (id, email, name, role, "isActive", "authId") VALUES
  (920001, 'pgtap.admin@minhhuy.test', 'Admin [TEST]', 'ADMIN', true, '92000000-0000-0000-0000-000000000001'),
  (920002, 'pgtap.tuvan@minhhuy.test', 'Tư vấn [TEST]', 'CONSULTANT', true, '92000000-0000-0000-0000-000000000002'),
  (920003, 'pgtap.ketoan@minhhuy.test', 'Kế toán [TEST]', 'ACCOUNTANT', true, '92000000-0000-0000-0000-000000000003');

INSERT INTO public.license_classes (code, name, vehicles, "minAge", "validityYears", "trainingHoursManual", "trainingHoursAuto", "trainingKm")
VALUES ('T2', 'Hạng T2 [TEST]', 'Ô tô con', 18, 10, 20, 12, 810)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.courses (id, "licenseClassCode", transmission, tuition, description)
VALUES (920001, 'T2', 'MANUAL', 16500000, 'Gói T2 số sàn [TEST]')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.fee_installments (id, "courseId", "order", amount, "dueNote") VALUES
  (920001, 920001, 1, 8250000, 'Đợt 1 khi nhập học'),
  (920002, 920001, 2, 8250000, 'Đợt 2 trước thi')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.registrations (id, code, "fullName", "birthDate", phone, email, "nationalId", "nationalIdHash", address, "consentAt", "feeSchedule", "courseId", status)
VALUES (920001, 'REG920001', 'Học Viên Hồ Sơ [TEST]', '1999-09-09', '0909200001', 'hv920@gmail.com', 'cipher_cccd_920001', 'hash_920001', 'Quận 7', now(), '{8250000,8250000}', 920001, 'NEW');

INSERT INTO public.consultations (id, "fullName", phone, "licenseClass", message, "consentAt")
VALUES (920001, 'Khách Hỏi [TEST]', '0909200999', 'T2', 'Cần tư vấn', now());

INSERT INTO public.payments (id, "registrationId", installment, "orderCode", amount, channel, status, "paidAt", "webhookData")
VALUES (920001, 920001, 1, 920001, 8250000, 'CASH', 'PAID', now(), '{"bank":"TEST"}');

INSERT INTO public.incidental_fees (id, "registrationId", type, description, amount, status, "createdById")
VALUES (920001, 920001, 'HEALTH_CHECK', 'Khám sức khỏe [TEST]', 300000, 'UNPAID', 920001);

-- =====================================================================
-- 1. CONSULTANT: đọc bảng học phí hoặc CCCD đầy đủ -> BỊ CHẶN 100%
-- =====================================================================
SELECT pg_temp.switch_actor('authenticated', '92000000-0000-0000-0000-000000000002');

SELECT is((SELECT count(*)::int FROM public.payments WHERE id = 920001), 0, 'CONSULTANT bị chặn đọc bảng giao dịch học phí payments');
SELECT is((SELECT count(*)::int FROM public.incidental_fees WHERE id = 920001), 0, 'CONSULTANT bị chặn đọc bảng phí phát sinh incidental_fees');
SELECT is((SELECT count(*)::int FROM public.audit_logs), 0, 'CONSULTANT bị chặn đọc bảng audit_logs');
SELECT is((SELECT count(*)::int FROM public.dat_raw_records), 0, 'CONSULTANT bị chặn đọc bảng dat_raw_records');
SELECT is((SELECT count(*)::int FROM public.enrollments), 0, 'CONSULTANT bị chặn đọc bảng đào tạo enrollments');

SELECT throws_ok(
  $$SELECT "nationalId" FROM public.registrations WHERE id = 920001$$,
  '42501',
  NULL,
  'BR24: CONSULTANT bị chặn SELECT trực tiếp cột CCCD (nationalId)'
);

SELECT throws_ok(
  $$SELECT "nationalIdHash" FROM public.registrations WHERE id = 920001$$,
  '42501',
  NULL,
  'BR24: CONSULTANT bị chặn SELECT trực tiếp cột nationalIdHash'
);

SELECT throws_ok(
  $$SELECT public.xem_cccd_ma_hoa(920001)$$,
  '42501',
  NULL,
  'BR24: CONSULTANT bị chặn gọi RPC xem_cccd_ma_hoa()'
);

SELECT throws_ok(
  $$SELECT public.thanh_toan_danh_sach()$$,
  '42501',
  NULL,
  'CONSULTANT bị chặn gọi RPC tài chính thanh_toan_danh_sach()'
);

SELECT throws_ok(
  $$SELECT public.thanh_toan_cong_no()$$,
  '42501',
  NULL,
  'CONSULTANT bị chặn gọi RPC tài chính thanh_toan_cong_no()'
);

SELECT throws_ok(
  $$SELECT public.thu_quay(920001, 'INSTALLMENT', 1000000, 'TIEN_MAT')$$,
  '42501',
  NULL,
  'CONSULTANT bị chặn gọi RPC thu_quay()'
);

SELECT is(
  public.xem_ngay_sinh(920001),
  DATE '1999-09-09',
  'CONSULTANT được phép xem ngày sinh hồ sơ tuyển sinh qua RPC xem_ngay_sinh()'
);

-- =====================================================================
-- 2. ACCOUNTANT: đọc CCCD hoặc ngày sinh -> BỊ CHẶN 100%
-- =====================================================================
SELECT pg_temp.switch_actor('authenticated', '92000000-0000-0000-0000-000000000003');

SELECT throws_ok(
  $$SELECT "nationalId" FROM public.registrations WHERE id = 920001$$,
  '42501',
  NULL,
  'BR24: ACCOUNTANT bị chặn SELECT cột CCCD (nationalId)'
);

SELECT throws_ok(
  $$SELECT "birthDate" FROM public.registrations WHERE id = 920001$$,
  '42501',
  NULL,
  'Bảo mật PII: ACCOUNTANT bị chặn SELECT trực tiếp cột ngày sinh (birthDate)'
);

SELECT throws_ok(
  $$SELECT public.xem_cccd_ma_hoa(920001)$$,
  '42501',
  NULL,
  'BR24: ACCOUNTANT bị chặn gọi RPC xem_cccd_ma_hoa()'
);

SELECT throws_ok(
  $$SELECT public.xem_ngay_sinh(920001)$$,
  '42501',
  NULL,
  'Bảo mật PII: ACCOUNTANT bị chặn gọi RPC xem_ngay_sinh()'
);

SELECT throws_ok(
  $$SELECT "webhookData" FROM public.payments WHERE id = 920001$$,
  '42501',
  NULL,
  'ACCOUNTANT không đọc trực tiếp cột nhạy cảm webhookData trên bảng payments'
);

SELECT is((SELECT count(*)::int FROM public.consultations WHERE id = 920001), 0, 'ACCOUNTANT bị chặn đọc bảng yêu cầu tư vấn consultations');
SELECT is((SELECT count(*)::int FROM public.registration_logs), 0, 'ACCOUNTANT bị chặn đọc nhật ký tuyển sinh registration_logs');
SELECT is((SELECT count(*)::int FROM public.student_documents), 0, 'ACCOUNTANT bị chặn đọc giấy tờ học viên student_documents');
SELECT is((SELECT count(*)::int FROM public.audit_logs), 0, 'ACCOUNTANT bị chặn đọc nhật ký kiểm toán audit_logs');

SELECT throws_ok(
  $$SELECT public.ho_so_danh_sach()$$,
  '42501',
  NULL,
  'ACCOUNTANT bị chặn gọi RPC tuyển sinh ho_so_danh_sach()'
);

SELECT throws_ok(
  $$SELECT public.sua_hoc_phi(920001, 16500000, '[{"amount":8250000,"dueNote":"Đợt 1"},{"amount":8250000,"dueNote":"Đợt 2"}]'::jsonb)$$,
  '42501',
  NULL,
  'BR26: ACCOUNTANT bị chặn sửa bảng giá gói học sua_hoc_phi()'
);

SELECT is((SELECT count(*)::int FROM public.payments WHERE id = 920001), 1, 'ACCOUNTANT đọc được giao dịch học phí payments theo đúng vai trò');

-- =====================================================================
-- 3. ADMIN xem CCCD qua RPC bắt buộc ghi audit_logs (BR24)
-- =====================================================================
SELECT pg_temp.switch_actor('authenticated', '92000000-0000-0000-0000-000000000001');

SELECT is(
  public.xem_cccd_ma_hoa(920001),
  'cipher_cccd_920001',
  'BR24: ADMIN gọi được xem_cccd_ma_hoa()'
);

SELECT is(
  (
    SELECT count(*)::int
    FROM public.audit_logs
    WHERE action = 'VIEW_NATIONAL_ID'
      AND entity = 'registrations'
      AND "entityId" = '920001'
      AND "actorId" = 920001
  ),
  1,
  'BR24: Mỗi lần ADMIN xem CCCD bắt buộc tự động ghi 1 dòng VIEW_NATIONAL_ID vào audit_logs'
);

-- =====================================================================
-- 4. ANON (khách chưa đăng nhập): đọc trực tiếp toàn bộ 53 bảng nội bộ -> BỊ CHẶN 100%
-- =====================================================================
SELECT pg_temp.switch_actor('anon', NULL);

SELECT throws_ok(
  format('SELECT count(*) FROM public.%I', tablename),
  '42501',
  NULL,
  format('ANON bị chặn đọc trực tiếp bảng nội bộ public.%s', tablename)
)
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Khách chỉ đọc dữ liệu công khai qua RPC, không đọc thẳng view
SELECT throws_ok(
  $$SELECT count(*) FROM public.cong_khai_courses$$,
  '42501',
  NULL,
  'ANON bị chặn đọc trực tiếp view cong_khai_courses'
);
SELECT ok(
  jsonb_array_length(public.cong_khai_khoa_hoc()) > 0,
  'ANON vẫn đọc được khóa học qua RPC cong_khai_khoa_hoc()'
);

SELECT throws_ok(
  $$SELECT public.xem_cccd_ma_hoa(920001)$$,
  '42501',
  NULL,
  'ANON bị chặn gọi RPC xem_cccd_ma_hoa()'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
