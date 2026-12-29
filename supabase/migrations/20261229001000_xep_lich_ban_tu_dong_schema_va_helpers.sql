-- ============================================================================
-- MIGRATION 1/2: Xếp lịch bán tự động theo Khóa học đang hoạt động & Chạy đêm DAT
-- ============================================================================

-- 1. Chuẩn hóa 3 khóa K234 (đang có 28 học viên demo hoạt động) sang IN_PROGRESS
--    bao phủ trọn vẹn tuần demo 28/12/2026 - 03/01/2027 (chuẩn 3 tháng: 16/10/2026 - 16/01/2027)
UPDATE public.lop_hoc
SET status = 'IN_PROGRESS',
    "regOpenDate" = DATE '2026-10-01',
    "regCloseDate" = DATE '2026-10-15',
    "startDate" = DATE '2026-10-16',
    "endDate" = DATE '2027-01-16',
    "updatedAt" = now() AT TIME ZONE 'UTC'
WHERE code IN ('K234-B-AUTO', 'K234-B-MANUAL', 'K234-C1-MANUAL');

-- 2. Thêm cột is_night_session (cờ Chạy đêm DAT) vào lich_thuc_hanh & teaching_schedule_requests
ALTER TABLE public.lich_thuc_hanh
  ADD COLUMN IF NOT EXISTS is_night_session boolean NOT NULL DEFAULT false;

ALTER TABLE public.teaching_schedule_requests
  ADD COLUMN IF NOT EXISTS is_night_session boolean NOT NULL DEFAULT false;

-- 3. Helper tính số giây giao vào khung giờ Chạy đêm 18:00 - 22:00 giờ Việt Nam (+07:00)
CREATE OR REPLACE FUNCTION public.tinh_giay_chay_dem_vn(
  p_starts_at timestamp without time zone,
  p_ends_at timestamp without time zone
)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO ''
AS $$
DECLARE
  v_start_vn timestamp without time zone;
  v_end_vn timestamp without time zone;
  v_day date;
  v_win_start timestamp without time zone;
  v_win_end timestamp without time zone;
  v_ov_start timestamp without time zone;
  v_ov_end timestamp without time zone;
  v_total integer := 0;
BEGIN
  IF p_starts_at IS NULL OR p_ends_at IS NULL OR p_ends_at <= p_starts_at THEN
    RETURN 0;
  END IF;

  v_start_vn := (p_starts_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_end_vn := (p_ends_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';

  v_day := v_start_vn::date;
  WHILE v_day <= v_end_vn::date LOOP
    v_win_start := v_day + time '18:00:00';
    v_win_end := v_day + time '22:00:00';
    v_ov_start := greatest(v_start_vn, v_win_start);
    v_ov_end := least(v_end_vn, v_win_end);
    IF v_ov_end > v_ov_start THEN
      v_total := v_total + floor(extract(epoch FROM (v_ov_end - v_ov_start)))::integer;
    END IF;
    v_day := v_day + 1;
  END LOOP;

  RETURN v_total;
END
$$;

CREATE OR REPLACE FUNCTION public.la_buoi_chay_dem(
  p_starts_at timestamp without time zone,
  p_ends_at timestamp without time zone,
  p_content text DEFAULT NULL,
  p_session_type text DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT (
    upper(coalesce(p_session_type, '')) = 'DAT'
    OR coalesce(p_content, '') ~* '\mdat\M'
  )
  AND public.tinh_giay_chay_dem_vn(p_starts_at, p_ends_at) > 0
$$;

-- Backfill cờ Chạy đêm cho dữ liệu lịch hiện có
UPDATE public.lich_thuc_hanh
SET is_night_session = public.la_buoi_chay_dem("startsAt", "endsAt", content, NULL);

UPDATE public.teaching_schedule_requests
SET is_night_session = public.la_buoi_chay_dem("startsAt", "endsAt", "teacherNote", "sessionType");

-- 4. Helper kiểm tra Khóa học đang hoạt động & ngày xếp lịch nằm trong phạm vi khóa
CREATE OR REPLACE FUNCTION public.kiem_khoa_dang_hoat_dong(
  p_class_id integer,
  p_starts_at timestamp without time zone,
  p_ends_at timestamp without time zone
)
RETURNS public.lop_hoc
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_cls public.lop_hoc;
  v_start_date date;
  v_end_date date;
BEGIN
  IF p_class_id IS NULL THEN
    PERFORM public.loi('Chưa gắn khóa học cho lớp/học viên này');
  END IF;

  SELECT * INTO v_cls FROM public.lop_hoc WHERE id = p_class_id;
  IF v_cls.id IS NULL THEN
    PERFORM public.loi('Khóa học không tồn tại', 'P0002');
  END IF;

  IF v_cls.status NOT IN ('OPEN', 'IN_PROGRESS') THEN
    PERFORM public.loi(format(
      'Khóa %s (%s) hiện không ở trạng thái hoạt động (%s), không thể xếp lịch',
      v_cls.code,
      v_cls.name,
      CASE v_cls.status
        WHEN 'COMPLETED' THEN 'Đã kết thúc'
        WHEN 'UPCOMING' THEN 'Sắp mở / Chưa khai giảng'
        ELSE v_cls.status
      END
    ));
  END IF;

  IF p_starts_at IS NOT NULL AND p_ends_at IS NOT NULL THEN
    v_start_date := ((p_starts_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    v_end_date := ((p_ends_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;

    IF v_cls."startDate" IS NOT NULL AND v_start_date < v_cls."startDate" THEN
      PERFORM public.loi(format(
        'Ngày xếp lịch (%s) sớm hơn ngày khai giảng khóa %s (%s)',
        to_char(v_start_date, 'DD/MM/YYYY'),
        v_cls.code,
        to_char(v_cls."startDate", 'DD/MM/YYYY')
      ));
    END IF;

    IF v_cls."endDate" IS NOT NULL AND v_end_date > v_cls."endDate" THEN
      PERFORM public.loi(format(
        'Ngày xếp lịch (%s) vượt quá ngày kết thúc khóa %s (%s)',
        to_char(v_end_date, 'DD/MM/YYYY'),
        v_cls.code,
        to_char(v_cls."endDate", 'DD/MM/YYYY')
      ));
    END IF;
  END IF;

  RETURN v_cls;
END
$$;

-- 5. Cập nhật json_lich_thuc_hanh để trả thêm isNightSession và thông tin khóa học
CREATE OR REPLACE FUNCTION public.json_lich_thuc_hanh(l public.lich_thuc_hanh)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT jsonb_build_object(
    'id', l.id,
    'startsAt', public.iso(l."startsAt"),
    'endsAt', public.iso(l."endsAt"),
    'content', l.content,
    'status', l.status,
    'isNightSession', l.is_night_session,
    'confirmedAt', public.iso(l."confirmedAt"),
    'enrollment', (
      SELECT jsonb_build_object(
        'id', e.id,
        'classId', e."classId",
        'class', CASE WHEN e."classId" IS NULL THEN NULL ELSE (
          SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name, 'status', c.status)
          FROM public.lop_hoc c WHERE c.id = e."classId"
        ) END,
        'student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))
      )
      FROM public.ghi_danh e
      JOIN public.ho_so_hoc_vien p ON p.id = e."studentId"
      WHERE e.id = l."enrollmentId"
    ),
    'teacher', public.json_giao_vien(l."teacherId"),
    'vehicle', (SELECT jsonb_build_object('id', v.id, 'plate', v.plate) FROM public.xe_tap_lai v WHERE v.id = l."vehicleId"),
    'session', (SELECT public.json_buoi_thuc_hanh(s) FROM public.buoi_thuc_hanh s WHERE s."scheduleId" = l.id)
  )
$$;

-- 6. Cập nhật json_dk_lich_day để trả thêm isNightSession + tiến độ DAT (khi đơn là DAT) + thông tin khóa
CREATE OR REPLACE FUNCTION public.json_dk_lich_day(r public.teaching_schedule_requests)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT jsonb_build_object(
    'id', r.id,
    'sessionType', r."sessionType",
    'startsAt', public.iso(r."startsAt"),
    'endsAt', public.iso(r."endsAt"),
    'isNightSession', r.is_night_session,
    'requestedRoom', r."requestedRoom",
    'approvedRoom', r."approvedRoom",
    'teacherNote', r."teacherNote",
    'status', r.status,
    'reviewedAt', CASE WHEN r."reviewedAt" IS NOT NULL THEN public.iso(r."reviewedAt") ELSE NULL END,
    'reviewNote', r."reviewNote",
    'createdTheoryScheduleId', r."createdTheoryScheduleId",
    'createdPracticeScheduleId', r."createdPracticeScheduleId",
    'createdAt', public.iso(r."createdAt"),
    'teacher', (
      SELECT jsonb_build_object(
        'id', gv.id,
        'user', jsonb_build_object('id', u.id, 'name', u.name, 'email', u.email)
      )
      FROM public.ho_so_giao_vien gv
      JOIN public.nguoi_dung u ON u.id = gv."userId"
      WHERE gv.id = r."teacherId"
    ),
    'class', CASE WHEN r."classId" IS NULL THEN NULL ELSE (
      SELECT jsonb_build_object(
        'id', c.id,
        'code', c.code,
        'name', c.name,
        'licenseClassCode', c."licenseClassCode",
        'status', c.status,
        'startDate', c."startDate"::text,
        'endDate', c."endDate"::text
      )
      FROM public.lop_hoc c
      WHERE c.id = r."classId"
    ) END,
    'enrollment', CASE WHEN r."enrollmentId" IS NULL THEN NULL ELSE (
      SELECT jsonb_build_object(
        'id', e.id,
        'student', jsonb_build_object('user', jsonb_build_object('id', u.id, 'name', u.name)),
        'registration', jsonb_build_object(
          'course', jsonb_build_object(
            'licenseClassCode', k."licenseClassCode",
            'transmission', k.transmission
          )
        ),
        'class', CASE WHEN e."classId" IS NULL THEN NULL ELSE (
          SELECT jsonb_build_object(
            'id', lc.id,
            'code', lc.code,
            'name', lc.name,
            'status', lc.status,
            'startDate', lc."startDate"::text,
            'endDate', lc."endDate"::text
          )
          FROM public.lop_hoc lc WHERE lc.id = e."classId"
        ) END,
        'datSummary', CASE WHEN r."sessionType" = 'DAT' THEN (
          SELECT (public.kiem_tra_dieu_kien_enrollment(e.id))->'dat'
        ) ELSE NULL END,
        'saHinhSummary', CASE WHEN r."sessionType" = 'SA_HINH' THEN (
          SELECT (public.kiem_tra_dieu_kien_enrollment(e.id))->'saHinh'
        ) ELSE NULL END
      )
      FROM public.ghi_danh e
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = hv."userId"
      JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
      JOIN public.khoa_hoc k ON k.id = hs."courseId"
      WHERE e.id = r."enrollmentId"
    ) END,
    'requestedVehicle', CASE WHEN r."requestedVehicleId" IS NULL THEN NULL ELSE (
      SELECT jsonb_build_object(
        'id', v.id,
        'plate', v.plate,
        'licenseClassCode', v."licenseClassCode",
        'transmission', v.transmission
      )
      FROM public.xe_tap_lai v
      WHERE v.id = r."requestedVehicleId"
    ) END,
    'approvedVehicle', CASE WHEN r."approvedVehicleId" IS NULL THEN NULL ELSE (
      SELECT jsonb_build_object(
        'id', v.id,
        'plate', v.plate,
        'licenseClassCode', v."licenseClassCode",
        'transmission', v.transmission
      )
      FROM public.xe_tap_lai v
      WHERE v.id = r."approvedVehicleId"
    ) END,
    'reviewedBy', CASE WHEN r."reviewedById" IS NULL THEN NULL ELSE (
      SELECT jsonb_build_object('id', u.id, 'name', u.name)
      FROM public.nguoi_dung u
      WHERE u.id = r."reviewedById"
    ) END
  )
$$;

-- 7. Cập nhật th_ghi_nhan: khi ghi nhận buổi DAT Chạy đêm (PRESENT), tự cộng đúng thời lượng chạy đêm vào phien_chay_dat
CREATE OR REPLACE FUNCTION public.th_ghi_nhan(p_id integer, p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  l public.lich_thuc_hanh := public.lich_cua_giao_vien(p_id);
  s public.buoi_thuc_hanh;
  bd timestamp := (p->>'startedAt')::timestamptz AT TIME ZONE 'UTC';
  kt timestamp := (p->>'endedAt')::timestamptz AT TIME ZONE 'UTC';
  dg jsonb := coalesce(p->'evaluations', '[]');
  v_night_sec integer := 0;
  v_dur_sec integer := 0;
  v_is_dat boolean := false;
BEGIN
  IF l.status <> 'CONFIRMED' THEN PERFORM public.loi('Phải xác nhận lịch trước khi ghi nhận buổi học', '23505'); END IF;
  IF p->>'attendance' = 'PRESENT' AND (bd IS NULL OR kt IS NULL) THEN PERFORM public.loi('Có mặt thì phải nhập giờ bắt đầu và kết thúc'); END IF;
  IF kt <= bd THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF jsonb_array_length(dg) > 30 OR length(p->>'content') > 2000 OR length(p->>'comment') > 2000 THEN PERFORM public.loi('Nội dung quá dài'); END IF;
  IF (SELECT count(*) <> count(DISTINCT x->>'skill') FROM jsonb_array_elements(dg) x) THEN PERFORM public.loi('Mỗi kỹ năng chỉ nhận xét một lần'); END IF;

  BEGIN
    INSERT INTO public.buoi_thuc_hanh ("scheduleId", "vehicleId", attendance, "startedAt", "endedAt", content, comment, "recordedById")
      VALUES (p_id, (p->>'vehicleId')::int, (p->>'attendance')::public."Attendance", bd, kt, p->>'content', p->>'comment', public.auth_user_id())
      RETURNING * INTO s;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Buổi này đã được ghi nhận', '23505');
    WHEN foreign_key_violation THEN PERFORM public.loi('Xe hoặc dữ liệu liên quan không tồn tại');
  END;

  INSERT INTO public.danh_gia_thuc_hanh ("sessionId", skill, result, comment)
    SELECT s.id, x->>'skill', (x->>'result')::public."SkillResult", x->>'comment'
    FROM jsonb_array_elements(dg) x;

  -- Nếu buổi học là DAT và có mặt -> tự động cộng đúng phần thời lượng chạy đêm (giao 18:00-22:00 giờ VN) vào phien_chay_dat
  v_is_dat := l.is_night_session OR coalesce(l.content, '') ~* '\mdat\M' OR coalesce(s.content, '') ~* '\mdat\M';
  IF s.attendance = 'PRESENT' AND v_is_dat AND bd IS NOT NULL AND kt IS NOT NULL THEN
    v_night_sec := public.tinh_giay_chay_dem_vn(bd, kt);
    v_dur_sec := greatest(0, floor(extract(epoch FROM (kt - bd)))::integer);
    IF v_night_sec > 0 AND NOT EXISTS (
      SELECT 1 FROM public.phien_chay_dat d WHERE d."practiceSessionId" = s.id
    ) THEN
      INSERT INTO public.phien_chay_dat (
        source, "enrollmentId", "teacherId", "vehicleId", "practiceSessionId",
        "startedAt", "endedAt", "distanceMeters", "durationSeconds", "nightSeconds",
        verification, "verifiedById", "verifiedAt", "createdAt", "updatedAt"
      )
      VALUES (
        'MANUAL'::public."DatSource",
        l."enrollmentId",
        l."teacherId",
        coalesce(s."vehicleId", l."vehicleId"),
        s.id,
        bd,
        kt,
        0,
        v_dur_sec,
        v_night_sec,
        'VERIFIED'::public."DatVerification",
        public.auth_user_id(),
        now() AT TIME ZONE 'UTC',
        now() AT TIME ZONE 'UTC',
        now() AT TIME ZONE 'UTC'
      );
    END IF;
  END IF;

  PERFORM public.ghi_nhat_ky('RECORD_PRACTICE_SESSION', 'PracticeSession', s.id::text,
    jsonb_build_object(
      'source', 'MANUAL',
      'scheduleId', p_id,
      'enrollmentId', l."enrollmentId",
      'attendance', s.attendance,
      'minutes', round(extract(epoch FROM kt - bd) / 60),
      'nightSecondsAdded', v_night_sec
    ));

  RETURN public.json_buoi_thuc_hanh(s) || jsonb_build_object('source', 'MANUAL', 'nightSecondsAdded', v_night_sec);
END
$$;
