-- ============================================================================
-- SCRIPT CHUẨN HÓA DỮ LIỆU DEMO ĐỢT 2 (IDEMPOTENT — CHẠY LẠI KHÔNG TRÙNG LẶP)
-- Mục tiêu:
--   1. Đồng bộ số liệu thật: Admin quản lý 50 HV (chia đều 5 GV), GV Đỗ Tấn Huỳnh phụ trách 7 HV đã kích hoạt (+1 HV4 chưa kích hoạt)
--   2. Phủ kín Lưới Thời Khóa Biểu tuần 28/12/2026 – 03/01/2027 cho GV Đỗ Tấn Huỳnh (đủ 4 loại buổi, 3 ca, 0 trùng chéo)
--   3. Chuẩn hóa 4 hồ sơ Học viên đại diện (HV1 đủ 4/4, HV2 thiếu đêm/LT, HV3 đang học bình thường, HV4 khóa BR-27)
--   4. Tạo sẵn 3 đơn Đăng ký lịch dạy mẫu (1 PENDING, 1 APPROVED gắn lịch thật, 1 REJECTED)
-- ============================================================================

BEGIN;

-- 1. PHÂN BỔ LẠI HỌC VIÊN ĐỂ ĐỒNG BỘ SỐ LIỆU THẬT (KHÔNG TRÙNG CON SỐ 16)
-- Chuyển 8 học viên K231/K232 (eid 11..16, 25, 26) từ GV Đỗ Tấn Huỳnh (13) sang GV Võ Thành Nhân (17)
UPDATE public.phan_cong_giao_vien
SET "teacherId" = 17,
    reason = 'Cân bằng phân công giữa các giáo viên trung tâm',
    "updatedAt" = now() AT TIME ZONE 'UTC'
WHERE "enrollmentId" IN (11, 12, 13, 14, 15, 16, 25, 26)
  AND "endedAt" IS NULL;

-- Đảm bảo 8 học viên của GV Đỗ Tấn Huỳnh (13): 10, 38, 39, 40, 41, 42, 43 (đã kích hoạt) + 58 (HV4 chưa kích hoạt Đợt 1)
UPDATE public.phan_cong_giao_vien
SET "teacherId" = 13,
    "updatedAt" = now() AT TIME ZONE 'UTC'
WHERE "enrollmentId" IN (10, 38, 39, 40, 41, 42, 43, 58)
  AND "endedAt" IS NULL;

-- 2. CHUẨN HÓA 4 HỒ SƠ HỌC VIÊN ĐẠI DIỆN

-- 2.1. HV 1 — Phạm Văn Thịnh (eid=43, reg_id=53): ĐỦ 100% 4 TIÊU CHÍ DỰ THI
-- Xóa sạch lượt thi thử cũ của eid=43 và tạo đúng 20/20 bộ đề hạng B đạt (không sai câu điểm liệt)
DELETE FROM public.chi_tiet_bai_thi_thu
WHERE "attemptId" IN (SELECT id FROM public.luot_thi_thu WHERE "enrollmentId" = 43);
DELETE FROM public.luot_thi_thu WHERE "enrollmentId" = 43;

INSERT INTO public.luot_thi_thu (
  "enrollmentId", "examConfigId", "paperId",
  "startedAt", "submittedAt", "correctCount", "failedCritical", passed,
  "createdAt", "updatedAt"
)
SELECT
  43, 1, gs,
  timestamp '2026-12-10 01:00:00' + (gs || ' hours')::interval,
  timestamp '2026-12-10 01:18:00' + (gs || ' hours')::interval,
  29, false, true,
  now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
FROM generate_series(1, 20) AS gs;

-- Đảm bảo HV 1 (eid=43) đủ 2.0/2 giờ Sa hình (idempotent qua tag [DEMO_SA_HINH_HV1])
DELETE FROM public.buoi_thuc_hanh
WHERE "scheduleId" IN (
  SELECT id FROM public.lich_thuc_hanh
  WHERE "enrollmentId" = 43 AND content LIKE '%[DEMO_SA_HINH_HV1]%'
);
DELETE FROM public.lich_thuc_hanh
WHERE "enrollmentId" = 43 AND content LIKE '%[DEMO_SA_HINH_HV1]%';

WITH sch AS (
  INSERT INTO public.lich_thuc_hanh (
    "enrollmentId", "teacherId", "vehicleId",
    "startsAt", "endsAt", content, status, "confirmedAt", "createdById", "createdAt", "updatedAt"
  )
  VALUES (
    43, 13, 2,
    timestamp '2026-12-18 01:00:00', timestamp '2026-12-18 03:00:00',
    'Tập sa hình liên hoàn 11 bài thi sát hạch hạng B [DEMO_SA_HINH_HV1]',
    'CONFIRMED'::public."ScheduleStatus", timestamp '2026-12-17 08:00:00', 46,
    now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
  )
  RETURNING id
)
INSERT INTO public.buoi_thuc_hanh (
  "scheduleId", "vehicleId", attendance,
  "startedAt", "endedAt", content, comment, "visibleToStudent", "recordedById", "createdAt", "updatedAt"
)
SELECT
  id, 2, 'PRESENT'::public."Attendance",
  timestamp '2026-12-18 01:00:00', timestamp '2026-12-18 03:00:00',
  'Tập sa hình liên hoàn 11 bài thi sát hạch hạng B',
  'Học viên xử lý đề-pa, ghép dọc, ghép ngang ổn định, đạt chuẩn dự thi.',
  true, 47, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
FROM sch;

-- Đảm bảo HV 1 chưa có đăng ký kỳ thi sẵn để thuận tiện demo luồng Đề xuất & Duyệt lịch thi
DELETE FROM public.dang_ky_du_thi WHERE "enrollmentId" IN (43, 38);

-- 2.2. HV 2 — Trần Minh Quân (eid=38, reg_id=48): CHƯA ĐỦ ĐIỀU KIỆN (Đủ 810/810 km DAT & 2/2h sa hình, nhưng THIẾU chạy đêm 1.0/2h & Lý thuyết 12/20 đề)
UPDATE public.phien_chay_dat
SET "distanceMeters" = 195000,
    "nightSeconds" = 0,
    "updatedAt" = now() AT TIME ZONE 'UTC'
WHERE id = 57 AND "enrollmentId" = 38;

DELETE FROM public.chi_tiet_bai_thi_thu
WHERE "attemptId" IN (SELECT id FROM public.luot_thi_thu WHERE "enrollmentId" = 38);
DELETE FROM public.luot_thi_thu WHERE "enrollmentId" = 38;

INSERT INTO public.luot_thi_thu (
  "enrollmentId", "examConfigId", "paperId",
  "startedAt", "submittedAt", "correctCount", "failedCritical", passed,
  "createdAt", "updatedAt"
)
SELECT
  38, 1, gs,
  timestamp '2026-12-12 01:00:00' + (gs || ' hours')::interval,
  timestamp '2026-12-12 01:17:00' + (gs || ' hours')::interval,
  28, false, true,
  now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
FROM generate_series(1, 12) AS gs;

DELETE FROM public.buoi_thuc_hanh
WHERE "scheduleId" IN (
  SELECT id FROM public.lich_thuc_hanh
  WHERE "enrollmentId" = 38 AND content LIKE '%[DEMO_SA_HINH_HV2]%'
);
DELETE FROM public.lich_thuc_hanh
WHERE "enrollmentId" = 38 AND content LIKE '%[DEMO_SA_HINH_HV2]%';

WITH sch AS (
  INSERT INTO public.lich_thuc_hanh (
    "enrollmentId", "teacherId", "vehicleId",
    "startsAt", "endsAt", content, status, "confirmedAt", "createdById", "createdAt", "updatedAt"
  )
  VALUES (
    38, 13, 4,
    timestamp '2026-12-19 01:00:00', timestamp '2026-12-19 03:00:00',
    'Tập sa hình cơ bản & ghép xe [DEMO_SA_HINH_HV2]',
    'CONFIRMED'::public."ScheduleStatus", timestamp '2026-12-18 08:00:00', 46,
    now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
  )
  RETURNING id
)
INSERT INTO public.buoi_thuc_hanh (
  "scheduleId", "vehicleId", attendance,
  "startedAt", "endedAt", content, comment, "visibleToStudent", "recordedById", "createdAt", "updatedAt"
)
SELECT
  id, 4, 'PRESENT'::public."Attendance",
  timestamp '2026-12-19 01:00:00', timestamp '2026-12-19 03:00:00',
  'Tập sa hình cơ bản & ghép xe',
  'Đủ 2 giờ sa hình, cần bổ sung thêm 1 giờ chạy DAT ban đêm và hoàn thành 20 bộ đề.',
  true, 47, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
FROM sch;

-- 2.3. HV 3 — Phạm Hoàng Quốc Phi (eid=39, reg_id=49): ĐANG HỌC BÌNH THƯỜNG (8/20 đề, 540/810 km DAT, 1/2h sa hình)
UPDATE public.buoi_thuc_hanh
SET "startedAt" = timestamp '2026-12-16 06:30:00',
    "endedAt" = timestamp '2026-12-16 07:30:00',
    "updatedAt" = now() AT TIME ZONE 'UTC'
WHERE id = 10;

DELETE FROM public.chi_tiet_bai_thi_thu
WHERE "attemptId" IN (SELECT id FROM public.luot_thi_thu WHERE "enrollmentId" = 39);
DELETE FROM public.luot_thi_thu WHERE "enrollmentId" = 39;

INSERT INTO public.luot_thi_thu (
  "enrollmentId", "examConfigId", "paperId",
  "startedAt", "submittedAt", "correctCount", "failedCritical", passed,
  "createdAt", "updatedAt"
)
SELECT
  39, 1, gs,
  timestamp '2026-12-15 02:00:00' + (gs || ' hours')::interval,
  timestamp '2026-12-15 02:16:00' + (gs || ' hours')::interval,
  28, false, true,
  now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
FROM generate_series(1, 8) AS gs;

-- 2.4. HV 4 — Phạm Minh Anh (eid=58, reg_id=80): CHƯA THANH TOÁN ĐỢT 1 -> KHÓA BR-27
UPDATE public.ho_so_dang_ky
SET "feeSchedule" = ARRAY[8250000, 8250000],
    "updatedAt" = now() AT TIME ZONE 'UTC'
WHERE id = 80;

UPDATE public.giao_dich_thanh_toan
SET status = 'CANCELLED'::public."PaymentStatus",
    "updatedAt" = now() AT TIME ZONE 'UTC'
WHERE "registrationId" = 80 AND status = 'PAID';

-- 3. PHỦ KÍN LƯỚI THỜI KHÓA BIỂU TUẦN 28/12/2026 – 03/01/2027 CHO GV ĐỖ TẤN HUỲNH (tid=13)
-- Xóa sạch đơn đăng ký lịch dạy cũ của GV 13 và lịch tuần 28/12–03/01 của GV 13 để tái tạo sạch, 0 trùng lặp
DELETE FROM public.teaching_schedule_requests WHERE "teacherId" = 13;

DELETE FROM public.buoi_thuc_hanh
WHERE "scheduleId" IN (
  SELECT id FROM public.lich_thuc_hanh
  WHERE "teacherId" = 13
    AND "startsAt" >= timestamp '2026-12-27 17:00:00'
    AND "startsAt" < timestamp '2027-01-03 17:00:00'
);

DELETE FROM public.lich_thuc_hanh
WHERE "teacherId" = 13
  AND "startsAt" >= timestamp '2026-12-27 17:00:00'
  AND "startsAt" < timestamp '2027-01-03 17:00:00';

DELETE FROM public.lich_ly_thuyet
WHERE "teacherId" = 13
  AND "startsAt" >= timestamp '2026-12-27 17:00:00'
  AND "startsAt" < timestamp '2027-01-03 17:00:00';

-- 3.1. Các buổi LÝ THUYẾT cố định (lớp K234-B-MANUAL id=10 -> HV1, HV2, HV3 đều thấy trên Dashboard & Lịch học)
INSERT INTO public.lich_ly_thuyet (
  "classId", "teacherId", "startsAt", "endsAt",
  room, "meetingUrl", content, status, "createdById", "createdAt", "updatedAt"
) VALUES
  -- Thứ 2 28/12/2026 Ca Tối: 18:30 – 20:30 VN (11:30 – 13:30 UTC)
  (10, 13, timestamp '2026-12-28 11:30:00', timestamp '2026-12-28 13:30:00',
   'Phòng LT-101', NULL, 'Luật giao thông đường bộ & 60 câu điểm liệt',
   'SCHEDULED'::public."ScheduleStatus", 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- Thứ 4 30/12/2026 Ca Tối: 18:30 – 20:30 VN (11:30 – 13:30 UTC) — Lý thuyết Online cố định
  (10, 13, timestamp '2026-12-30 11:30:00', timestamp '2026-12-30 13:30:00',
   'Phòng Online Zoom 01', 'https://zoom.us/j/minhhuy-lt01', 'Hệ thống biển báo & kỹ năng xử lý tình huống sa hình',
   'SCHEDULED'::public."ScheduleStatus", 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- Chủ nhật 03/01/2027 Ca Sáng: 08:00 – 10:00 VN (01:00 – 03:00 UTC)
  (10, 13, timestamp '2027-01-03 01:00:00', timestamp '2027-01-03 03:00:00',
   'Phòng LT-102', NULL, 'Tổng ôn 600 câu lý thuyết & hướng dẫn thi mô phỏng',
   'SCHEDULED'::public."ScheduleStatus", 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC');

-- 3.2. Các buổi THỰC HÀNH, SA HÌNH, CHẠY DAT rải kín Thứ 2 -> Chủ nhật (Sáng / Chiều / Tối, 0 trùng xe với GV 14)
INSERT INTO public.lich_thuc_hanh (
  "enrollmentId", "teacherId", "vehicleId",
  "startsAt", "endsAt", content, status, "confirmedAt", "createdById", "createdAt", "updatedAt"
) VALUES
  -- T2 28/12 Sáng 08:00-10:30 VN: Thực hành (HV Ngô Hồng Chi eid=40, Xe 4)
  (40, 13, 4, timestamp '2026-12-28 01:00:00', timestamp '2026-12-28 03:30:00',
   'Thực hành lái xe cơ bản: đánh lái, căn lề & chuyển số êm',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T2 28/12 Chiều 14:00-16:30 VN: Sa hình (HV Lê Văn Kiệt eid=42, Xe 2)
  (42, 13, 2, timestamp '2026-12-28 07:00:00', timestamp '2026-12-28 09:30:00',
   'Tập sa hình: qua vệt bánh xe, đường vòng vuông góc & ghép dọc',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T3 29/12 Sáng 08:00-10:30 VN: Sa hình (HV2 Trần Minh Quân eid=38, Xe 4)
  (38, 13, 4, timestamp '2026-12-29 01:00:00', timestamp '2026-12-29 03:30:00',
   'Tập sa hình: đề-pa lên dốc, qua vệt bánh xe & ghép dọc',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T3 29/12 Tối 18:00-20:30 VN: Chạy DAT ban đêm (HV2 Trần Minh Quân eid=38, Xe 2)
  (38, 13, 2, timestamp '2026-12-29 11:00:00', timestamp '2026-12-29 13:30:00',
   'Chạy DAT ban đêm — Luyện đèn chiếu sáng & vượt xe tuyến QL1A (60 km)',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T4 30/12 Sáng 08:00-11:30 VN: Chạy DAT ban ngày (HV Trần Tấn Tuyền eid=10 B-AUTO, Xe 1)
  (10, 13, 1, timestamp '2026-12-30 01:00:00', timestamp '2026-12-30 04:30:00',
   'Chạy DAT đường trường (ban ngày) — Tuyến Bạc Liêu – Sóc Trăng 110 km',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T5 31/12 Chiều 14:00-16:30 VN: Sa hình (HV3 Phạm Hoàng Quốc Phi eid=39, Xe 2)
  (39, 13, 2, timestamp '2026-12-31 07:00:00', timestamp '2026-12-31 09:30:00',
   'Tập sa hình liên hoàn 11 bài thi sát hạch hạng B',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T5 31/12 Tối 18:00-20:30 VN: Chạy DAT ban đêm (HV Ngô Hồng Chi eid=40, Xe 4)
  (40, 13, 4, timestamp '2026-12-31 11:00:00', timestamp '2026-12-31 13:30:00',
   'Chạy DAT ban đêm — Thực hành xử lý đèn pha/cốt tuyến QL1A (65 km)',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T6 01/01 Sáng 08:00-11:30 VN: Chạy DAT ban ngày (HV Ngô Hồng Chi eid=40, Xe 2)
  (40, 13, 2, timestamp '2027-01-01 01:00:00', timestamp '2027-01-01 04:30:00',
   'Chạy DAT đường trường (ban ngày) — Tuyến Bạc Liêu – Cần Thơ 130 km',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T6 01/01 Chiều 14:00-16:30 VN: Thực hành (HV Trần Tấn Tuyền eid=10 B-AUTO, Xe 5)
  (10, 13, 5, timestamp '2027-01-01 07:00:00', timestamp '2027-01-01 09:30:00',
   'Thực hành lái xe số tự động qua giao lộ & quay đầu xe trong phố',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T7 02/01 Sáng 08:00-11:00 VN: Chạy DAT ban ngày (HV3 Phạm Hoàng Quốc Phi eid=39, Xe 4 — Xe 2 đang chạy cho GV 14)
  (39, 13, 4, timestamp '2027-01-02 01:00:00', timestamp '2027-01-02 04:00:00',
   'Chạy DAT đường trường (ban ngày) — Tuyến QL1A Bạc Liêu – Giá Rai 95 km',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T7 02/01 Chiều 14:00-16:30 VN: Sa hình (HV Trần Tấn Tuyền eid=10 B-AUTO, Xe 5)
  (10, 13, 5, timestamp '2027-01-02 07:00:00', timestamp '2027-01-02 09:30:00',
   'Tập sa hình: ghép xe ngang vào nơi đỗ & qua ngã tư có đèn tín hiệu',
   'SCHEDULED'::public."ScheduleStatus", NULL, 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- T7 02/01 Tối 18:00-20:30 VN: Chạy DAT ban đêm (HV Huỳnh Tân Thời eid=41, Xe 4)
  (41, 13, 4, timestamp '2027-01-02 11:00:00', timestamp '2027-01-02 13:30:00',
   'Chạy DAT ban đêm — Luyện đèn chiếu sáng & vượt xe an toàn ban đêm (75 km)',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'),
  -- CN 03/01 Chiều 14:00-16:30 VN: Thực hành (HV Lê Văn Kiệt eid=42, Xe 4)
  (42, 13, 4, timestamp '2027-01-03 07:00:00', timestamp '2027-01-03 09:30:00',
   'Thực hành lái xe trên đường đông & ghép xe tổng hợp',
   'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC');

-- 4. TẠO SẴN 3 ĐƠN ĐĂNG KÝ LỊCH DẠY MẪU CỦA GV ĐỖ TẤN HUỲNH (1 PENDING, 1 APPROVED + LỊCH THẬT, 1 REJECTED)

-- 4.1. Đơn APPROVED -> Tạo buổi Thực hành T4 30/12 Ca Chiều 14:00–16:30 VN (HV Huỳnh Tân Thời eid=41, Xe 4) và liên kết vào đơn
WITH approved_schedule AS (
  INSERT INTO public.lich_thuc_hanh (
    "enrollmentId", "teacherId", "vehicleId",
    "startsAt", "endsAt", content, status, "confirmedAt", "createdById", "createdAt", "updatedAt"
  )
  VALUES (
    41, 13, 4,
    timestamp '2026-12-30 07:00:00', timestamp '2026-12-30 09:30:00',
    'Thực hành căn đường, phanh chủ động & lùi chuồng theo lịch đăng ký',
    'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC', 46,
    now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
  )
  RETURNING id
)
INSERT INTO public.teaching_schedule_requests (
  "teacherId", "sessionType", "classId", "enrollmentId",
  "startsAt", "endsAt", "requestedRoom", "requestedVehicleId",
  "approvedRoom", "approvedVehicleId", "teacherNote",
  status, "reviewedById", "reviewedAt", "reviewNote",
  "createdTheoryScheduleId", "createdPracticeScheduleId", "createdAt", "updatedAt"
)
SELECT
  13, 'PRACTICE', NULL, 41,
  timestamp '2026-12-30 07:00:00', timestamp '2026-12-30 09:30:00', NULL, 4,
  NULL, 4, 'Thực hành căn đường, phanh chủ động & lùi chuồng',
  'APPROVED', 46, (now() AT TIME ZONE 'UTC') - interval '2 hours', 'Đã kiểm tra và bố trí xe 94A-025.08 đúng khung giờ.',
  NULL, id, (now() AT TIME ZONE 'UTC') - interval '3 hours', (now() AT TIME ZONE 'UTC') - interval '2 hours'
FROM approved_schedule;

-- 4.2. Đơn PENDING (T3 29/12 Ca Chiều 14:00–16:30 VN, HV3 Phạm Hoàng Quốc Phi eid=39, Xe 2 & Xe 4 đều rảnh để Admin bấm Duyệt ngay khi demo)
INSERT INTO public.teaching_schedule_requests (
  "teacherId", "sessionType", "classId", "enrollmentId",
  "startsAt", "endsAt", "requestedRoom", "requestedVehicleId",
  "teacherNote", status, "createdAt", "updatedAt"
)
VALUES (
  13, 'PRACTICE', NULL, 39,
  timestamp '2026-12-29 07:00:00', timestamp '2026-12-29 09:30:00', NULL, 2,
  'Thực hành xử lý tình huống giao thông nội ô & ghép xe ngang',
  'PENDING', (now() AT TIME ZONE 'UTC') - interval '20 minutes', (now() AT TIME ZONE 'UTC') - interval '20 minutes'
);

-- 4.3. Đơn REJECTED (T5 31/12 Ca Sáng 08:00–10:30 VN, HV Lê Văn Kiệt eid=42, kèm đúng lý do từ chối mẫu)
INSERT INTO public.teaching_schedule_requests (
  "teacherId", "sessionType", "classId", "enrollmentId",
  "startsAt", "endsAt", "requestedRoom", "requestedVehicleId",
  "teacherNote", status, "reviewedById", "reviewedAt", "reviewNote", "createdAt", "updatedAt"
)
VALUES (
  13, 'SA_HINH', NULL, 42,
  timestamp '2026-12-31 01:00:00', timestamp '2026-12-31 03:30:00', NULL, 4,
  'Đăng ký bổ sung buổi sa hình sáng thứ 5',
  'REJECTED', 46, (now() AT TIME ZONE 'UTC') - interval '1 hour', 'Hết xe tập lái số sàn trong khung giờ này',
  (now() AT TIME ZONE 'UTC') - interval '4 hours', (now() AT TIME ZONE 'UTC') - interval '1 hour'
);

COMMIT;
