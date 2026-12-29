-- Bộ kiểm thử pgTAP toàn diện cho CSDL 56 bảng tiếng Việt (RLS, GiST, Unique Index, IDOR)
-- Chạy an toàn trong giao dịch BEGIN; ... ROLLBACK; không làm thay đổi dữ liệu demo.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT extensions.plan(14);

-- 1. 100% bảng public đã bật RLS
SELECT extensions.is(
  (SELECT count(*)::int FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity),
  0,
  '100% bảng public đã bật RLS (rowsecurity = true)'
);

-- 2. Mọi bảng nghiệp vụ public đều có ít nhất 1 policy RLS (riêng he_thong_khoa là bảng khóa nội bộ deny-all)
SELECT extensions.is(
  (SELECT count(*)::int FROM pg_tables t
   WHERE t.schemaname = 'public' AND t.tablename <> 'he_thong_khoa'
     AND NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = t.tablename)),
  0,
  'Mọi bảng nghiệp vụ public đều có policy RLS'
);

-- 3. Đủ 6 ràng buộc EXCLUDE USING gist chống trùng lịch và phiên DAT
SELECT extensions.is(
  (SELECT count(*)::int FROM pg_constraint WHERE contype = 'x' AND connamespace = 'public'::regnamespace),
  6,
  'Đủ 6 ràng buộc EXCLUDE USING gist chống trùng lịch lý thuyết/thực hành/DAT'
);

-- 4. Đủ 4 partial unique index nghiệp vụ quan trọng
SELECT extensions.is(
  (SELECT count(*)::int FROM pg_indexes WHERE schemaname = 'public' AND indexname IN (
    'payments_one_pending_payos',
    'teacher_assignments_one_active',
    'registrations_one_active',
    'yeu_cau_cap_lai_mat_khau_one_pending_idx'
  )),
  4,
  'Đủ 4 partial unique index nghiệp vụ'
);

-- 5. GiST chặn phiên DAT trùng khung giờ với phiên đã xác minh (23P01)
INSERT INTO du_lieu_dat_tho ("importJobId", "externalRef", "dedupKey", payload)
SELECT "importJobId", 'QA_PGTAP_RAW_1', 'QA_PGTAP_DEDUP_1', '{}'::jsonb
FROM du_lieu_dat_tho LIMIT 1;

SELECT extensions.throws_ok(
  $$INSERT INTO phien_chay_dat ("rawRecordId","enrollmentId","teacherId","vehicleId",source,"startedAt","endedAt","distanceMeters","durationSeconds","nightSeconds",verification)
    SELECT (SELECT id FROM du_lieu_dat_tho WHERE "dedupKey" = 'QA_PGTAP_DEDUP_1' LIMIT 1),
           "enrollmentId","teacherId","vehicleId",'MANUAL',"startedAt","endedAt",1000,3600,0,'VERIFIED'
    FROM phien_chay_dat WHERE "enrollmentId" = 151 AND verification = 'VERIFIED' LIMIT 1$$,
  '23P01',
  NULL,
  'GiST chặn phiên DAT trùng khung giờ với phiên đã xác minh'
);

-- 6. GiST chặn lịch thực hành trùng khung giờ cùng học viên (23P01)
SELECT extensions.throws_ok(
  $$INSERT INTO lich_thuc_hanh ("enrollmentId","teacherId","startsAt","endsAt",status,"createdById")
    SELECT "enrollmentId","teacherId","startsAt","endsAt",'SCHEDULED',"createdById"
    FROM lich_thuc_hanh WHERE status <> 'CANCELLED' LIMIT 1$$,
  '23P01',
  NULL,
  'GiST chặn lịch thực hành trùng khung giờ'
);

-- 7. GiST chặn lịch lý thuyết trùng khung giờ cùng lớp (23P01)
SELECT extensions.throws_ok(
  $$INSERT INTO lich_ly_thuyet ("classId","teacherId","startsAt","endsAt",room,status,"createdById")
    SELECT "classId","teacherId","startsAt","endsAt",coalesce(room, 'Phòng 101'),'SCHEDULED',"createdById"
    FROM lich_ly_thuyet WHERE status <> 'CANCELLED' LIMIT 1$$,
  '23P01',
  NULL,
  'GiST chặn lịch lý thuyết trùng khung giờ lớp'
);

-- 8. Unique index chặn hồ sơ đăng ký trùng CCCD cùng khóa đang mở (23505)
SELECT extensions.throws_ok(
  $$INSERT INTO ho_so_dang_ky (code,"fullName","birthDate",phone,"nationalId","nationalIdHash",address,"consentAt","feeSchedule","courseId",status)
    SELECT 'QA_PGTAP_DUP','QA Dup','2000-01-01','0900000000',"nationalId","nationalIdHash",'Test',now(),"feeSchedule","courseId",'NEW'
    FROM ho_so_dang_ky WHERE status = 'APPROVED' LIMIT 1$$,
  '23505',
  NULL,
  'Unique index chặn hồ sơ đăng ký trùng CCCD cùng khóa'
);

-- 9 & 10. RLS/Grant: anon không đọc được ho_so_dang_ky và nguoi_dung
SET LOCAL ROLE anon;
SELECT extensions.throws_ok($$SELECT count(*) FROM ho_so_dang_ky$$, '42501', NULL, 'RLS/Grant: anon bị chặn đọc ho_so_dang_ky');
SELECT extensions.throws_ok($$SELECT count(*) FROM nguoi_dung$$, '42501', NULL, 'RLS/Grant: anon bị chặn đọc nguoi_dung');

-- 11 & 12. RLS Học viên: Lý Minh Oanh chỉ thấy hồ sơ và giao dịch của chính mình
RESET ROLE;
SELECT set_config('request.jwt.claims', json_build_object('sub', (SELECT "authId"::text FROM nguoi_dung WHERE email = 'hv.lyminhoanh.k1226.01@gmail.com'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT extensions.is((SELECT count(*)::int FROM ho_so_hoc_vien), 1, 'RLS Học viên: chỉ thấy đúng 1 hồ sơ của chính mình');
SELECT extensions.is((SELECT count(*)::int FROM giao_dich_thanh_toan WHERE "registrationId" <> 151), 0, 'RLS Học viên: không thấy giao dịch thanh toán của học viên khác');

-- 13 & 14. RLS Giáo viên: Đỗ Tấn Huỳnh không thấy HV của GV khác (IDOR) và chỉ thấy HV đã phân công
RESET ROLE;
SELECT set_config('request.jwt.claims', json_build_object('sub', (SELECT "authId"::text FROM nguoi_dung WHERE email = 'gv.dotanhuynh@laixeminhhuy.vn'), 'role', 'authenticated')::text, true);
SET LOCAL ROLE authenticated;
SELECT extensions.is(
  (SELECT count(*)::int FROM ho_so_hoc_vien hv JOIN nguoi_dung u ON u.id = hv."userId" WHERE u.email = 'hv.phamthanhphong.k1226.09@gmail.com'),
  0,
  'RLS Giáo viên: Đỗ Tấn Huỳnh không xem được học viên của GV khác (chống IDOR)'
);
SELECT extensions.ok(
  (SELECT count(*)::int FROM ho_so_hoc_vien) <= 30,
  'RLS Giáo viên: phạm vi học viên bị cô lập đúng phân công (<= 30 thay vì 174)'
);

SELECT * FROM extensions.finish();
ROLLBACK;
