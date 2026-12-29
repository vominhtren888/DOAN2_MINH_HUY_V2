-- Luồng khép kín "Đăng ký lịch dạy" giữa Giáo viên và Admin
-- Đồng bộ 100% quy ước schema hiện có: khóa chính int4/SERIAL, cột quoted camelCase, timestamp UTC

CREATE TABLE IF NOT EXISTS public.teaching_schedule_requests (
  id SERIAL PRIMARY KEY,
  "teacherId" INTEGER NOT NULL REFERENCES public.ho_so_giao_vien(id) ON DELETE CASCADE,
  "sessionType" TEXT NOT NULL CHECK ("sessionType" IN ('THEORY', 'PRACTICE', 'SA_HINH', 'DAT')),
  "classId" INTEGER REFERENCES public.lop_hoc(id) ON DELETE RESTRICT,
  "enrollmentId" INTEGER REFERENCES public.ghi_danh(id) ON DELETE RESTRICT,
  "startsAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL,
  "endsAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL,
  "requestedRoom" TEXT,
  "requestedVehicleId" INTEGER REFERENCES public.xe_tap_lai(id) ON DELETE SET NULL,
  "approvedRoom" TEXT,
  "approvedVehicleId" INTEGER REFERENCES public.xe_tap_lai(id) ON DELETE SET NULL,
  "teacherNote" TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  "reviewedById" INTEGER REFERENCES public.nguoi_dung(id) ON DELETE SET NULL,
  "reviewedAt" TIMESTAMP WITHOUT TIME ZONE,
  "reviewNote" TEXT,
  "createdTheoryScheduleId" INTEGER REFERENCES public.lich_ly_thuyet(id) ON DELETE SET NULL,
  "createdPracticeScheduleId" INTEGER REFERENCES public.lich_thuc_hanh(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
  "updatedAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
  CONSTRAINT teaching_schedule_requests_time_chk CHECK ("endsAt" > "startsAt"),
  CONSTRAINT teaching_schedule_requests_target_chk CHECK (
    ("sessionType" = 'THEORY' AND "classId" IS NOT NULL AND "enrollmentId" IS NULL)
    OR ("sessionType" IN ('PRACTICE', 'SA_HINH', 'DAT') AND "enrollmentId" IS NOT NULL AND "classId" IS NULL)
  )
);

COMMENT ON TABLE public.teaching_schedule_requests IS 'Yêu cầu đăng ký lịch dạy do giáo viên gửi và Admin kiểm tra điều kiện, phê duyệt';

CREATE INDEX IF NOT EXISTS idx_tsr_teacher_status
  ON public.teaching_schedule_requests ("teacherId", status, "createdAt" DESC);

CREATE INDEX IF NOT EXISTS idx_tsr_status_starts
  ON public.teaching_schedule_requests (status, "startsAt");

CREATE INDEX IF NOT EXISTS idx_tsr_class
  ON public.teaching_schedule_requests ("classId") WHERE "classId" IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tsr_enrollment
  ON public.teaching_schedule_requests ("enrollmentId") WHERE "enrollmentId" IS NOT NULL;

ALTER TABLE public.teaching_schedule_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS admin_all ON public.teaching_schedule_requests;
CREATE POLICY admin_all ON public.teaching_schedule_requests
  FOR ALL
  USING ((SELECT public.auth_role()) = 'ADMIN')
  WITH CHECK ((SELECT public.auth_role()) = 'ADMIN');

DROP POLICY IF EXISTS giao_vien_xem ON public.teaching_schedule_requests;
CREATE POLICY giao_vien_xem ON public.teaching_schedule_requests
  FOR SELECT
  USING (
    (SELECT public.auth_role()) = 'TEACHER'
    AND "teacherId" = (SELECT public.auth_teacher_id())
  );

DROP POLICY IF EXISTS giao_vien_tao ON public.teaching_schedule_requests;
CREATE POLICY giao_vien_tao ON public.teaching_schedule_requests
  FOR INSERT
  WITH CHECK (
    (SELECT public.auth_role()) = 'TEACHER'
    AND "teacherId" = (SELECT public.auth_teacher_id())
    AND status = 'PENDING'
  );

-- Chuẩn hóa tên phòng lý thuyết để nhận diện trùng cả dữ liệu cũ ("Phòng lý thuyết 101/102") lẫn danh sách cố định mới
CREATE OR REPLACE FUNCTION public.chuan_hoa_phong_lt(p_room text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE lower(btrim(coalesce(p_room, '')))
    WHEN 'phòng lý thuyết 101' THEN 'phòng lt-101'
    WHEN 'phong ly thuyet 101' THEN 'phòng lt-101'
    WHEN 'phòng lt-101' THEN 'phòng lt-101'
    WHEN 'phòng lý thuyết 102' THEN 'phòng lt-102'
    WHEN 'phong ly thuyet 102' THEN 'phòng lt-102'
    WHEN 'phòng lt-102' THEN 'phòng lt-102'
    WHEN 'phòng online zoom 01' THEN 'phòng online zoom 01'
    ELSE lower(btrim(coalesce(p_room, '')))
  END
$$;

CREATE OR REPLACE FUNCTION public.ten_loai_buoi_day(p_type text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE p_type
    WHEN 'THEORY' THEN 'Lý thuyết'
    WHEN 'PRACTICE' THEN 'Thực hành'
    WHEN 'SA_HINH' THEN 'Sa hình'
    WHEN 'DAT' THEN 'Chạy DAT'
    ELSE p_type
  END
$$;

CREATE OR REPLACE FUNCTION public.dinh_dang_khung_gio_vn(
  p_start timestamp without time zone,
  p_end timestamp without time zone
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT to_char((p_start AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI')
    || ' - '
    || to_char((p_end AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI')
$$;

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
        'licenseClassCode', c."licenseClassCode"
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
          SELECT jsonb_build_object('id', lc.id, 'code', lc.code, 'name', lc.name)
          FROM public.lop_hoc lc WHERE lc.id = e."classId"
        ) END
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

-- Dữ liệu lựa chọn cho form Đăng ký lịch dạy của Giáo viên
CREATE OR REPLACE FUNCTION public.dk_lich_day_tuy_chon_gv()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_teacher_id integer;
BEGIN
  PERFORM public.yeu_cau_vai_tro('TEACHER');
  v_teacher_id := public.auth_teacher_id();
  IF v_teacher_id IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501');
  END IF;

  RETURN jsonb_build_object(
    'rooms', jsonb_build_array('Phòng LT-101', 'Phòng LT-102', 'Phòng Online Zoom 01'),
    'classes', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', c.id,
          'code', c.code,
          'name', c.name,
          'licenseClassCode', c."licenseClassCode",
          'startDate', c."startDate"::text,
          'endDate', c."endDate"::text,
          'hasMyStudents', EXISTS (
            SELECT 1
            FROM public.ghi_danh e
            JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL
            WHERE e."classId" = c.id AND pc."teacherId" = v_teacher_id AND e.status = 'STUDYING'
          )
        )
        ORDER BY
          EXISTS (
            SELECT 1
            FROM public.ghi_danh e
            JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL
            WHERE e."classId" = c.id AND pc."teacherId" = v_teacher_id AND e.status = 'STUDYING'
          ) DESC,
          c."startDate" DESC,
          c.id DESC
      )
      FROM public.lop_hoc c
    ), '[]'::jsonb),
    'enrollments', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'studentName', u.name,
          'licenseClassCode', k."licenseClassCode",
          'transmission', k.transmission,
          'classCode', lc.code
        )
        ORDER BY u.name ASC, e.id DESC
      )
      FROM public.ghi_danh e
      JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL AND pc."teacherId" = v_teacher_id
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = hv."userId"
      JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
      JOIN public.khoa_hoc k ON k.id = hs."courseId"
      LEFT JOIN public.lop_hoc lc ON lc.id = e."classId"
      WHERE e.status = 'STUDYING'
        AND public.ho_so_da_kich_hoat(e."registrationId")
    ), '[]'::jsonb),
    'vehicles', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', v.id,
          'plate', v.plate,
          'licenseClassCode', v."licenseClassCode",
          'transmission', v.transmission,
          'note', v.note
        )
        ORDER BY v."licenseClassCode", v.transmission, v.plate
      )
      FROM public.xe_tap_lai v
      WHERE v."isActive" = true
    ), '[]'::jsonb)
  );
END
$$;

-- Danh sách đơn đăng ký lịch dạy (Giáo viên xem đơn của mình, Admin xem tất cả)
CREATE OR REPLACE FUNCTION public.dk_lich_day_danh_sach(
  p_admin boolean DEFAULT false,
  p_status text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_teacher_id integer;
BEGIN
  IF p_admin THEN
    PERFORM public.yeu_cau_vai_tro('ADMIN');
    RETURN coalesce((
      SELECT jsonb_agg(public.json_dk_lich_day(r) ORDER BY
        CASE r.status WHEN 'PENDING' THEN 0 WHEN 'APPROVED' THEN 1 ELSE 2 END,
        r."createdAt" DESC,
        r.id DESC
      )
      FROM public.teaching_schedule_requests r
      WHERE p_status IS NULL OR r.status = upper(p_status)
    ), '[]'::jsonb);
  END IF;

  PERFORM public.yeu_cau_vai_tro('TEACHER');
  v_teacher_id := public.auth_teacher_id();
  RETURN coalesce((
    SELECT jsonb_agg(public.json_dk_lich_day(r) ORDER BY r."createdAt" DESC, r.id DESC)
    FROM public.teaching_schedule_requests r
    WHERE r."teacherId" = v_teacher_id
      AND (p_status IS NULL OR r.status = upper(p_status))
  ), '[]'::jsonb);
END
$$;

-- Đếm số đơn chờ duyệt để hiện badge trên menu Admin
CREATE OR REPLACE FUNCTION public.dk_lich_day_so_cho_duyet()
RETURNS integer
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN (SELECT count(*)::int FROM public.teaching_schedule_requests WHERE status = 'PENDING');
END
$$;

-- Giáo viên tạo đơn đăng ký lịch dạy (trạng thái PENDING + thông báo cho tất cả Admin)
CREATE OR REPLACE FUNCTION public.dk_lich_day_tao(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_user_id integer := public.yeu_cau_vai_tro('TEACHER');
  v_teacher_id integer := public.auth_teacher_id();
  v_teacher_name text;
  v_type text := upper(btrim(coalesce(p->>'sessionType', '')));
  v_class_id integer := NULL;
  v_enrollment_id integer := NULL;
  v_room text := nullif(btrim(coalesce(p->>'requestedRoom', '')), '');
  v_vehicle_id integer := NULL;
  v_note text := nullif(btrim(coalesce(p->>'teacherNote', '')), '');
  v_start timestamp without time zone;
  v_end timestamp without time zone;
  v_target_label text;
  v_conflict record;
  v_req public.teaching_schedule_requests;
  v_admin_id integer;
  v_vehicle_ok boolean;
BEGIN
  IF v_teacher_id IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501');
  END IF;

  IF v_type NOT IN ('THEORY', 'PRACTICE', 'SA_HINH', 'DAT') THEN
    PERFORM public.loi('Loại buổi dạy không hợp lệ');
  END IF;

  IF nullif(btrim(coalesce(p->>'startsAt', '')), '') IS NULL OR nullif(btrim(coalesce(p->>'endsAt', '')), '') IS NULL THEN
    PERFORM public.loi('Vui lòng chọn đầy đủ thời gian bắt đầu và kết thúc');
  END IF;

  v_start := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
  v_end := (p->>'endsAt')::timestamptz AT TIME ZONE 'UTC';

  IF v_end <= v_start THEN
    PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu');
  END IF;

  IF extract(epoch FROM (v_end - v_start)) > 12 * 3600 THEN
    PERFORM public.loi('Thời lượng mỗi buổi dạy không vượt quá 12 giờ');
  END IF;

  IF length(coalesce(v_note, '')) > 1000 THEN
    PERFORM public.loi('Ghi chú tối đa 1000 ký tự');
  END IF;

  IF v_type = 'THEORY' THEN
    v_class_id := nullif(btrim(coalesce(p->>'classId', '')), '')::int;
    IF v_class_id IS NULL THEN
      PERFORM public.loi('Vui lòng chọn lớp học cho buổi lý thuyết');
    END IF;
    SELECT code || ' - ' || name INTO v_target_label FROM public.lop_hoc WHERE id = v_class_id;
    IF v_target_label IS NULL THEN
      PERFORM public.loi('Lớp học không tồn tại', 'P0002');
    END IF;
    IF v_room IS NOT NULL AND v_room NOT IN ('Phòng LT-101', 'Phòng LT-102', 'Phòng Online Zoom 01') THEN
      PERFORM public.loi('Phòng học dự kiến phải nằm trong danh sách phòng của trung tâm');
    END IF;
  ELSE
    v_room := NULL;
    v_enrollment_id := nullif(btrim(coalesce(p->>'enrollmentId', '')), '')::int;
    IF v_enrollment_id IS NULL THEN
      PERFORM public.loi('Vui lòng chọn học viên phụ trách');
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.ghi_danh e
      JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL
      WHERE e.id = v_enrollment_id
        AND pc."teacherId" = v_teacher_id
        AND e.status = 'STUDYING'
        AND public.ho_so_da_kich_hoat(e."registrationId")
    ) THEN
      PERFORM public.loi('Bạn chỉ được đăng ký lịch dạy cho học viên đang học do mình phụ trách và đã kích hoạt khóa học', '42501');
    END IF;

    SELECT u.name || ' (Hạng ' || k."licenseClassCode" || ' - ' || CASE k.transmission WHEN 'AUTO' THEN 'Số tự động' ELSE 'Số sàn' END || ')'
      INTO v_target_label
      FROM public.ghi_danh e
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = hv."userId"
      JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
      JOIN public.khoa_hoc k ON k.id = hs."courseId"
      WHERE e.id = v_enrollment_id;

    v_vehicle_id := nullif(btrim(coalesce(p->>'requestedVehicleId', '')), '')::int;
    IF v_vehicle_id IS NOT NULL THEN
      SELECT (v."isActive" AND v."licenseClassCode" = k."licenseClassCode" AND v.transmission = k.transmission)
        INTO v_vehicle_ok
        FROM public.xe_tap_lai v, public.ghi_danh e
        JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
        JOIN public.khoa_hoc k ON k.id = hs."courseId"
        WHERE v.id = v_vehicle_id AND e.id = v_enrollment_id;
      IF NOT coalesce(v_vehicle_ok, false) THEN
        PERFORM public.loi('Xe dự kiến không hoạt động hoặc không khớp hạng/hộp số của học viên');
      END IF;
    END IF;
  END IF;

  -- Kiểm tra trùng lịch đã duyệt của chính giáo viên (cả thực hành và lý thuyết)
  SELECT id INTO v_conflict
    FROM public.lich_thuc_hanh
    WHERE "teacherId" = v_teacher_id
      AND status <> 'CANCELLED'
      AND "startsAt" < v_end
      AND "endsAt" > v_start
    LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('Bạn đã có lịch thực hành/DAT #%s trùng khung giờ này', v_conflict.id), '23505');
  END IF;

  SELECT id INTO v_conflict
    FROM public.lich_ly_thuyet
    WHERE "teacherId" = v_teacher_id
      AND status <> 'CANCELLED'
      AND "startsAt" < v_end
      AND "endsAt" > v_start
    LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('Bạn đã có lịch lý thuyết #%s trùng khung giờ này', v_conflict.id), '23505');
  END IF;

  -- Chặn giáo viên gửi trùng 2 đơn PENDING chồng giờ
  SELECT id INTO v_conflict
    FROM public.teaching_schedule_requests
    WHERE "teacherId" = v_teacher_id
      AND status = 'PENDING'
      AND "startsAt" < v_end
      AND "endsAt" > v_start
    LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('Bạn đã có đơn đăng ký #%s đang chờ duyệt trùng khung giờ này', v_conflict.id), '23505');
  END IF;

  INSERT INTO public.teaching_schedule_requests (
    "teacherId", "sessionType", "classId", "enrollmentId",
    "startsAt", "endsAt", "requestedRoom", "requestedVehicleId",
    "teacherNote", status, "createdAt", "updatedAt"
  )
  VALUES (
    v_teacher_id, v_type, v_class_id, v_enrollment_id,
    v_start, v_end, v_room, v_vehicle_id,
    v_note, 'PENDING', now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
  )
  RETURNING * INTO v_req;

  SELECT name INTO v_teacher_name FROM public.nguoi_dung WHERE id = v_user_id;

  -- Gửi thông báo tới tất cả Admin đang hoạt động
  FOR v_admin_id IN
    SELECT id FROM public.nguoi_dung WHERE role = 'ADMIN' AND "isActive" = true
  LOOP
    PERFORM public.gui_thong_bao_he_thong(
      v_user_id,
      v_admin_id,
      format('Đơn đăng ký lịch dạy mới (#%s)', v_req.id),
      format(
        'Giáo viên %s vừa đăng ký lịch dạy %s cho %s vào khung giờ %s.%s',
        coalesce(v_teacher_name, 'Giáo viên'),
        public.ten_loai_buoi_day(v_type),
        coalesce(v_target_label, ''),
        public.dinh_dang_khung_gio_vn(v_start, v_end),
        CASE WHEN v_note IS NOT NULL THEN ' Ghi chú: ' || v_note ELSE '' END
      )
    );
  END LOOP;

  PERFORM public.ghi_nhat_ky('CREATE_TEACHING_SCHEDULE_REQUEST', 'TeachingScheduleRequest', v_req.id::text, p);
  RETURN public.json_dk_lich_day(v_req);
END
$$;

-- Admin kiểm tra điều kiện thực tế cho đơn PENDING (phòng trống / xe rảnh, trùng GV, trùng lớp/học viên)
CREATE OR REPLACE FUNCTION public.dk_lich_day_kiem_tra(p_id integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  r public.teaching_schedule_requests;
  v_teacher_conflicts jsonb := '[]'::jsonb;
  v_target_conflicts jsonb := '[]'::jsonb;
  v_teacher_warnings jsonb := '[]'::jsonb;
  v_rooms jsonb := '[]'::jsonb;
  v_available_rooms jsonb := '[]'::jsonb;
  v_vehicles jsonb := '[]'::jsonb;
  v_available_vehicles jsonb := '[]'::jsonb;
  v_course_class text;
  v_course_tx public."Transmission";
  v_enrollment_class_id integer;
  v_enrollment_status text;
  v_enrollment_activated boolean;
  v_can_approve boolean := true;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');

  SELECT * INTO r FROM public.teaching_schedule_requests WHERE id = p_id;
  IF r.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy đơn đăng ký lịch dạy', 'P0002');
  END IF;

  -- Trùng lịch của giáo viên (cả thực hành & lý thuyết)
  SELECT coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_teacher_conflicts
  FROM (
    SELECT format('Giáo viên đã có lịch thực hành/DAT #%s (%s)', l.id, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt")) AS msg
    FROM public.lich_thuc_hanh l
    WHERE l."teacherId" = r."teacherId"
      AND l.status <> 'CANCELLED'
      AND l."startsAt" < r."endsAt"
      AND l."endsAt" > r."startsAt"
    UNION ALL
    SELECT format('Giáo viên đã có buổi lý thuyết #%s (%s)', t.id, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt")) AS msg
    FROM public.lich_ly_thuyet t
    WHERE t."teacherId" = r."teacherId"
      AND t.status <> 'CANCELLED'
      AND t."startsAt" < r."endsAt"
      AND t."endsAt" > r."startsAt"
  ) x;

  -- Cảnh báo mềm nếu giáo viên có khai báo bận/nghỉ phép
  SELECT coalesce(public.giao_vien_ban(r."teacherId", r."startsAt", r."endsAt"), '[]'::jsonb)
    INTO v_teacher_warnings;

  IF r."sessionType" = 'THEORY' THEN
    -- Kiểm tra trùng lịch lớp trên lich_ly_thuyet và học viên của lớp trên lich_thuc_hanh
    SELECT coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_target_conflicts
    FROM (
      SELECT format('Lớp đã có buổi lý thuyết #%s (%s)', t.id, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt")) AS msg
      FROM public.lich_ly_thuyet t
      WHERE t."classId" = r."classId"
        AND t.status <> 'CANCELLED'
        AND t."startsAt" < r."endsAt"
        AND t."endsAt" > r."startsAt"
      UNION ALL
      SELECT format('Học viên %s thuộc lớp này đã có lịch thực hành #%s (%s)', u.name, l.id, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt")) AS msg
      FROM public.lich_thuc_hanh l
      JOIN public.ghi_danh e ON e.id = l."enrollmentId"
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = hv."userId"
      WHERE e."classId" = r."classId"
        AND l.status <> 'CANCELLED'
        AND l."startsAt" < r."endsAt"
        AND l."endsAt" > r."startsAt"
    ) x;

    -- Danh sách 3 phòng cố định và trạng thái trống/trùng
    WITH ds_phong(room_name, ord) AS (
      VALUES
        ('Phòng LT-101', 1),
        ('Phòng LT-102', 2),
        ('Phòng Online Zoom 01', 3)
    ),
    kt AS (
      SELECT
        p.room_name,
        p.ord,
        (
          SELECT format('Đang dùng cho lớp %s (%s)', c.code, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt"))
          FROM public.lich_ly_thuyet t
          JOIN public.lop_hoc c ON c.id = t."classId"
          WHERE t.status <> 'CANCELLED'
            AND t."startsAt" < r."endsAt"
            AND t."endsAt" > r."startsAt"
            AND public.chuan_hoa_phong_lt(t.room) = public.chuan_hoa_phong_lt(p.room_name)
          LIMIT 1
        ) AS conflict_reason
      FROM ds_phong p
    )
    SELECT
      coalesce(jsonb_agg(jsonb_build_object(
        'room', room_name,
        'available', conflict_reason IS NULL,
        'conflictReason', conflict_reason
      ) ORDER BY ord), '[]'::jsonb),
      coalesce(jsonb_agg(room_name ORDER BY ord) FILTER (WHERE conflict_reason IS NULL), '[]'::jsonb)
    INTO v_rooms, v_available_rooms
    FROM kt;

    v_can_approve := (
      r.status = 'PENDING'
      AND jsonb_array_length(v_teacher_conflicts) = 0
      AND jsonb_array_length(v_target_conflicts) = 0
      AND jsonb_array_length(v_available_rooms) > 0
    );
  ELSE
    SELECT k."licenseClassCode", k.transmission, e."classId", e.status::text, public.ho_so_da_kich_hoat(e."registrationId")
      INTO v_course_class, v_course_tx, v_enrollment_class_id, v_enrollment_status, v_enrollment_activated
      FROM public.ghi_danh e
      JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
      JOIN public.khoa_hoc k ON k.id = hs."courseId"
      WHERE e.id = r."enrollmentId";

    -- Kiểm tra trùng lịch học viên (cả thực hành & lý thuyết của lớp học viên) + điều kiện đang học
    SELECT coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_target_conflicts
    FROM (
      SELECT 'Học viên không còn ở trạng thái đang học' AS msg
      WHERE coalesce(v_enrollment_status, '') <> 'STUDYING'
      UNION ALL
      SELECT 'Học viên chưa đóng đủ học phí đợt 1 để kích hoạt lịch thực hành' AS msg
      WHERE NOT coalesce(v_enrollment_activated, false)
      UNION ALL
      SELECT format('Học viên đã có lịch thực hành/DAT #%s (%s)', l.id, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt")) AS msg
      FROM public.lich_thuc_hanh l
      WHERE l."enrollmentId" = r."enrollmentId"
        AND l.status <> 'CANCELLED'
        AND l."startsAt" < r."endsAt"
        AND l."endsAt" > r."startsAt"
      UNION ALL
      SELECT format('Lớp của học viên đã có buổi lý thuyết #%s (%s)', t.id, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt")) AS msg
      FROM public.lich_ly_thuyet t
      WHERE v_enrollment_class_id IS NOT NULL
        AND t."classId" = v_enrollment_class_id
        AND t.status <> 'CANCELLED'
        AND t."startsAt" < r."endsAt"
        AND t."endsAt" > r."startsAt"
    ) x;

    -- Danh sách xe khớp hạng & hộp số + trạng thái rảnh/bận
    WITH kt_xe AS (
      SELECT
        v.id,
        v.plate,
        v."licenseClassCode",
        v.transmission,
        v.note,
        (
          SELECT format('Xe đang chạy lịch #%s cùng GV %s (%s)', l.id, u.name, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt"))
          FROM public.lich_thuc_hanh l
          JOIN public.ho_so_giao_vien gv ON gv.id = l."teacherId"
          JOIN public.nguoi_dung u ON u.id = gv."userId"
          WHERE l."vehicleId" = v.id
            AND l.status <> 'CANCELLED'
            AND l."startsAt" < r."endsAt"
            AND l."endsAt" > r."startsAt"
          LIMIT 1
        ) AS conflict_reason
      FROM public.xe_tap_lai v
      WHERE v."isActive" = true
        AND v."licenseClassCode" = v_course_class
        AND v.transmission = v_course_tx
    )
    SELECT
      coalesce(jsonb_agg(jsonb_build_object(
        'id', id,
        'plate', plate,
        'licenseClassCode', "licenseClassCode",
        'transmission', transmission,
        'note', note,
        'available', conflict_reason IS NULL,
        'conflictReason', conflict_reason
      ) ORDER BY (conflict_reason IS NULL) DESC, plate ASC), '[]'::jsonb),
      coalesce(jsonb_agg(jsonb_build_object(
        'id', id,
        'plate', plate,
        'licenseClassCode', "licenseClassCode",
        'transmission', transmission,
        'note', note
      ) ORDER BY plate ASC) FILTER (WHERE conflict_reason IS NULL), '[]'::jsonb)
    INTO v_vehicles, v_available_vehicles
    FROM kt_xe;

    v_can_approve := (
      r.status = 'PENDING'
      AND jsonb_array_length(v_teacher_conflicts) = 0
      AND jsonb_array_length(v_target_conflicts) = 0
      AND jsonb_array_length(v_available_vehicles) > 0
    );
  END IF;

  RETURN jsonb_build_object(
    'requestId', r.id,
    'sessionType', r."sessionType",
    'status', r.status,
    'canApprove', v_can_approve,
    'teacherConflicts', v_teacher_conflicts,
    'targetConflicts', v_target_conflicts,
    'teacherWarnings', v_teacher_warnings,
    'rooms', v_rooms,
    'availableRooms', v_available_rooms,
    'vehicles', v_vehicles,
    'availableVehicles', v_available_vehicles
  );
END
$$;

-- Admin Duyệt (APPROVED -> sinh lịch thật + thông báo) hoặc Không duyệt (REJECTED -> lý do + thông báo)
CREATE OR REPLACE FUNCTION public.dk_lich_day_duyet(p_id integer, p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_admin_id integer := public.yeu_cau_vai_tro('ADMIN');
  r public.teaching_schedule_requests;
  v_action text := upper(btrim(coalesce(p->>'action', '')));
  v_review_note text := nullif(btrim(coalesce(p->>'reviewNote', '')), '');
  v_teacher_user_id integer;
  v_teacher_name text;
  v_student_user_id integer;
  v_student_name text;
  v_class_code text;
  v_class_name text;
  v_room text;
  v_meeting_url text;
  v_vehicle_id integer;
  v_vehicle_plate text;
  v_vehicle_ok boolean;
  v_content text;
  v_theory_id integer;
  v_practice_id integer;
  v_conflict record;
  v_slot_text text;
  v_stu_uid integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));

  SELECT * INTO r FROM public.teaching_schedule_requests WHERE id = p_id FOR UPDATE;
  IF r.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy đơn đăng ký lịch dạy', 'P0002');
  END IF;
  IF r.status <> 'PENDING' THEN
    PERFORM public.loi('Đơn đăng ký lịch dạy này đã được xử lý trước đó', '23505');
  END IF;

  IF length(coalesce(v_review_note, '')) > 1000 THEN
    PERFORM public.loi('Lý do / ghi chú tối đa 1000 ký tự');
  END IF;

  SELECT gv."userId", u.name
    INTO v_teacher_user_id, v_teacher_name
    FROM public.ho_so_giao_vien gv
    JOIN public.nguoi_dung u ON u.id = gv."userId"
    WHERE gv.id = r."teacherId";

  v_slot_text := public.dinh_dang_khung_gio_vn(r."startsAt", r."endsAt");

  IF v_action = 'REJECT' THEN
    IF v_review_note IS NULL THEN
      PERFORM public.loi('Vui lòng chọn hoặc nhập lý do không duyệt');
    END IF;

    UPDATE public.teaching_schedule_requests
      SET status = 'REJECTED',
          "reviewedById" = v_admin_id,
          "reviewedAt" = now() AT TIME ZONE 'UTC',
          "reviewNote" = v_review_note,
          "updatedAt" = now() AT TIME ZONE 'UTC'
      WHERE id = r.id
      RETURNING * INTO r;

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id,
      v_teacher_user_id,
      format('Đơn đăng ký lịch dạy #%s không được duyệt', r.id),
      format(
        'Yêu cầu đăng ký lịch dạy %s khung giờ %s không được duyệt. Lý do: %s',
        public.ten_loai_buoi_day(r."sessionType"),
        v_slot_text,
        v_review_note
      )
    );

    PERFORM public.ghi_nhat_ky('REJECT_TEACHING_SCHEDULE_REQUEST', 'TeachingScheduleRequest', r.id::text, p);
    RETURN public.json_dk_lich_day(r);
  END IF;

  IF v_action <> 'APPROVE' THEN
    PERFORM public.loi('Thao tác duyệt không hợp lệ (chỉ chấp nhận APPROVE hoặc REJECT)');
  END IF;

  -- Chặn cứng trùng lịch giáo viên ở backend
  SELECT id INTO v_conflict
    FROM public.lich_thuc_hanh
    WHERE "teacherId" = r."teacherId"
      AND status <> 'CANCELLED'
      AND "startsAt" < r."endsAt"
      AND "endsAt" > r."startsAt"
    LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('Giáo viên đã có lịch thực hành/DAT #%s trùng khung giờ này', v_conflict.id), '23505');
  END IF;

  SELECT id INTO v_conflict
    FROM public.lich_ly_thuyet
    WHERE "teacherId" = r."teacherId"
      AND status <> 'CANCELLED'
      AND "startsAt" < r."endsAt"
      AND "endsAt" > r."startsAt"
    LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('Giáo viên đã có lịch lý thuyết #%s trùng khung giờ này', v_conflict.id), '23505');
  END IF;

  IF r."sessionType" = 'THEORY' THEN
    v_room := nullif(btrim(coalesce(p->>'room', r."requestedRoom", '')), '');
    IF v_room IS NULL THEN
      PERFORM public.loi('Vui lòng chọn phòng học trước khi duyệt buổi lý thuyết');
    END IF;
    IF v_room NOT IN ('Phòng LT-101', 'Phòng LT-102', 'Phòng Online Zoom 01') THEN
      PERFORM public.loi('Phòng học không nằm trong danh sách cho phép');
    END IF;

    -- Chặn cứng trùng phòng
    SELECT id INTO v_conflict
      FROM public.lich_ly_thuyet
      WHERE status <> 'CANCELLED'
        AND "startsAt" < r."endsAt"
        AND "endsAt" > r."startsAt"
        AND public.chuan_hoa_phong_lt(room) = public.chuan_hoa_phong_lt(v_room)
      LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi(format('%s đã bị trùng lịch (buổi #%s) trong khung giờ này', v_room, v_conflict.id), '23505');
    END IF;

    -- Chặn cứng trùng lớp lý thuyết
    SELECT id INTO v_conflict
      FROM public.lich_ly_thuyet
      WHERE "classId" = r."classId"
        AND status <> 'CANCELLED'
        AND "startsAt" < r."endsAt"
        AND "endsAt" > r."startsAt"
      LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi(format('Lớp đã có buổi lý thuyết #%s trùng khung giờ này', v_conflict.id), '23505');
    END IF;

    -- Chặn cứng trùng học viên của lớp đang có lịch thực hành
    SELECT l.id INTO v_conflict
      FROM public.lich_thuc_hanh l
      JOIN public.ghi_danh e ON e.id = l."enrollmentId"
      WHERE e."classId" = r."classId"
        AND l.status <> 'CANCELLED'
        AND l."startsAt" < r."endsAt"
        AND l."endsAt" > r."startsAt"
      LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi(format('Có học viên trong lớp đang vướng lịch thực hành #%s trùng khung giờ này', v_conflict.id), '23505');
    END IF;

    SELECT code, name INTO v_class_code, v_class_name FROM public.lop_hoc WHERE id = r."classId";
    v_content := coalesce(nullif(btrim(r."teacherNote"), ''), 'Buổi học lý thuyết theo lịch đăng ký');
    v_meeting_url := CASE WHEN v_room = 'Phòng Online Zoom 01' THEN 'https://zoom.us/j/minhhuy-lt01' ELSE NULL END;

    INSERT INTO public.lich_ly_thuyet (
      "classId", "teacherId", "startsAt", "endsAt",
      room, "meetingUrl", content, status,
      "createdById", "createdAt", "updatedAt"
    )
    VALUES (
      r."classId", r."teacherId", r."startsAt", r."endsAt",
      v_room, v_meeting_url, v_content, 'SCHEDULED'::public."ScheduleStatus",
      v_admin_id, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
    )
    RETURNING id INTO v_theory_id;

    UPDATE public.teaching_schedule_requests
      SET status = 'APPROVED',
          "approvedRoom" = v_room,
          "reviewedById" = v_admin_id,
          "reviewedAt" = now() AT TIME ZONE 'UTC',
          "reviewNote" = v_review_note,
          "createdTheoryScheduleId" = v_theory_id,
          "updatedAt" = now() AT TIME ZONE 'UTC'
      WHERE id = r.id
      RETURNING * INTO r;

    -- Thông báo cho Giáo viên
    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id,
      v_teacher_user_id,
      format('Đã duyệt lịch dạy Lý thuyết #%s', r.id),
      format(
        'Đơn đăng ký dạy Lý thuyết lớp %s (%s) khung giờ %s đã được duyệt. Phòng xếp: %s.%s',
        coalesce(v_class_code, ''),
        coalesce(v_class_name, ''),
        v_slot_text,
        v_room,
        CASE WHEN v_review_note IS NOT NULL THEN ' Ghi chú Admin: ' || v_review_note ELSE '' END
      )
    );

    -- Thông báo cho các học viên đang học trong lớp
    FOR v_stu_uid IN
      SELECT DISTINCT hv."userId"
      FROM public.ghi_danh e
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      WHERE e."classId" = r."classId"
        AND e.status NOT IN ('SUSPENDED', 'DROPPED')
    LOOP
      PERFORM public.gui_thong_bao_he_thong(
        v_admin_id,
        v_stu_uid,
        format('Lịch học Lý thuyết mới — lớp %s', coalesce(v_class_code, '')),
        format(
          'Bạn có buổi học Lý thuyết cùng GV %s vào %s tại %s. Nội dung: %s.',
          coalesce(v_teacher_name, ''),
          v_slot_text,
          v_room,
          v_content
        )
      );
    END LOOP;
  ELSE
    v_vehicle_id := coalesce(nullif(btrim(coalesce(p->>'vehicleId', '')), '')::int, r."requestedVehicleId");
    IF v_vehicle_id IS NULL THEN
      PERFORM public.loi('Vui lòng chọn xe tập lái trước khi duyệt');
    END IF;

    -- Kiểm tra trạng thái học viên & kích hoạt
    IF NOT EXISTS (
      SELECT 1 FROM public.ghi_danh e
      WHERE e.id = r."enrollmentId"
        AND e.status = 'STUDYING'
        AND public.ho_so_da_kich_hoat(e."registrationId")
    ) THEN
      PERFORM public.loi('Học viên không còn đang học hoặc chưa đóng đủ học phí đợt 1');
    END IF;

    -- Kiểm tra xe tồn tại, đang hoạt động và khớp hạng/hộp số
    SELECT
      (v."isActive" AND v."licenseClassCode" = k."licenseClassCode" AND v.transmission = k.transmission),
      v.plate,
      hv."userId",
      u.name
    INTO v_vehicle_ok, v_vehicle_plate, v_student_user_id, v_student_name
    FROM public.xe_tap_lai v, public.ghi_danh e
    JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
    JOIN public.nguoi_dung u ON u.id = hv."userId"
    JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
    JOIN public.khoa_hoc k ON k.id = hs."courseId"
    WHERE v.id = v_vehicle_id AND e.id = r."enrollmentId";

    IF NOT coalesce(v_vehicle_ok, false) THEN
      PERFORM public.loi('Xe tập lái không hoạt động hoặc không khớp hạng/hộp số của học viên');
    END IF;

    -- Chặn cứng trùng xe tập lái
    SELECT id INTO v_conflict
      FROM public.lich_thuc_hanh
      WHERE "vehicleId" = v_vehicle_id
        AND status <> 'CANCELLED'
        AND "startsAt" < r."endsAt"
        AND "endsAt" > r."startsAt"
      LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi(format('Xe %s đã bị trùng lịch (#%s) trong khung giờ này', v_vehicle_plate, v_conflict.id), '23505');
    END IF;

    -- Chặn cứng trùng lịch học viên (thực hành & lý thuyết)
    SELECT id INTO v_conflict
      FROM public.lich_thuc_hanh
      WHERE "enrollmentId" = r."enrollmentId"
        AND status <> 'CANCELLED'
        AND "startsAt" < r."endsAt"
        AND "endsAt" > r."startsAt"
      LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi(format('Học viên đã có lịch thực hành/DAT #%s trùng khung giờ này', v_conflict.id), '23505');
    END IF;

    SELECT t.id INTO v_conflict
      FROM public.lich_ly_thuyet t
      WHERE t."classId" = (SELECT "classId" FROM public.ghi_danh WHERE id = r."enrollmentId")
        AND t.status <> 'CANCELLED'
        AND t."startsAt" < r."endsAt"
        AND t."endsAt" > r."startsAt"
      LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi(format('Lớp của học viên đã có buổi lý thuyết #%s trùng khung giờ này', v_conflict.id), '23505');
    END IF;

    -- Chuẩn hóa nội dung để phân biệt rõ Thực hành / Sa hình / Chạy DAT trên lưới tuần
    IF r."sessionType" = 'DAT' THEN
      IF r."teacherNote" IS NOT NULL AND r."teacherNote" ~* '\mdat\M' THEN
        v_content := r."teacherNote";
      ELSE
        v_content := 'Chạy DAT — ' || coalesce(nullif(btrim(r."teacherNote"), ''), 'Buổi chạy đường trường DAT');
      END IF;
    ELSIF r."sessionType" = 'SA_HINH' THEN
      IF r."teacherNote" IS NOT NULL AND lower(r."teacherNote") LIKE '%sa hình%' THEN
        v_content := r."teacherNote";
      ELSE
        v_content := 'Tập sa hình — ' || coalesce(nullif(btrim(r."teacherNote"), ''), 'Buổi tập sa hình sát hạch');
      END IF;
    ELSE
      v_content := coalesce(nullif(btrim(r."teacherNote"), ''), 'Thực hành lái xe theo lịch đăng ký');
    END IF;

    INSERT INTO public.lich_thuc_hanh (
      "enrollmentId", "teacherId", "vehicleId",
      "startsAt", "endsAt", content,
      status, "confirmedAt", "createdById", "createdAt", "updatedAt"
    )
    VALUES (
      r."enrollmentId", r."teacherId", v_vehicle_id,
      r."startsAt", r."endsAt", v_content,
      'CONFIRMED'::public."ScheduleStatus", now() AT TIME ZONE 'UTC',
      v_admin_id, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
    )
    RETURNING id INTO v_practice_id;

    UPDATE public.teaching_schedule_requests
      SET status = 'APPROVED',
          "approvedVehicleId" = v_vehicle_id,
          "reviewedById" = v_admin_id,
          "reviewedAt" = now() AT TIME ZONE 'UTC',
          "reviewNote" = v_review_note,
          "createdPracticeScheduleId" = v_practice_id,
          "updatedAt" = now() AT TIME ZONE 'UTC'
      WHERE id = r.id
      RETURNING * INTO r;

    -- Thông báo cho Giáo viên
    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id,
      v_teacher_user_id,
      format('Đã duyệt lịch dạy %s #%s', public.ten_loai_buoi_day(r."sessionType"), r.id),
      format(
        'Đơn đăng ký %s cùng học viên %s khung giờ %s đã được duyệt. Xe xếp: %s.%s',
        public.ten_loai_buoi_day(r."sessionType"),
        coalesce(v_student_name, ''),
        v_slot_text,
        v_vehicle_plate,
        CASE WHEN v_review_note IS NOT NULL THEN ' Ghi chú Admin: ' || v_review_note ELSE '' END
      )
    );

    -- Thông báo cho Học viên
    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id,
      v_student_user_id,
      format('Lịch %s mới đã được xếp', public.ten_loai_buoi_day(r."sessionType")),
      format(
        'Bạn có buổi %s cùng GV %s vào %s, xe tập lái biển số %s. Nội dung: %s.',
        public.ten_loai_buoi_day(r."sessionType"),
        coalesce(v_teacher_name, ''),
        v_slot_text,
        v_vehicle_plate,
        v_content
      )
    );
  END IF;

  PERFORM public.ghi_nhat_ky('APPROVE_TEACHING_SCHEDULE_REQUEST', 'TeachingScheduleRequest', r.id::text, p);
  RETURN public.json_dk_lich_day(r);
END
$$;

GRANT EXECUTE ON FUNCTION public.chuan_hoa_phong_lt(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ten_loai_buoi_day(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dinh_dang_khung_gio_vn(timestamp without time zone, timestamp without time zone) TO authenticated;
GRANT EXECUTE ON FUNCTION public.json_dk_lich_day(public.teaching_schedule_requests) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_tuy_chon_gv() TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_danh_sach(boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_so_cho_duyet() TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_tao(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_kiem_tra(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_duyet(integer, jsonb) TO authenticated;
