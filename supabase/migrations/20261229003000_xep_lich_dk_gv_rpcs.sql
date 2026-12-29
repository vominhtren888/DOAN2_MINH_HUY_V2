-- ============================================================================
-- MIGRATION 2B: Đồng bộ luồng Đăng ký lịch dạy Giáo viên <-> Admin theo Khóa đang hoạt động & Chạy đêm DAT
-- ============================================================================

-- 1. dk_lich_day_tuy_chon_gv: chỉ trả Khóa đang hoạt động (OPEN / IN_PROGRESS) & Học viên đã kích hoạt thuộc khóa đang hoạt động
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
          'transmission', c.transmission,
          'status', c.status,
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
      WHERE c.status IN ('OPEN', 'IN_PROGRESS')
    ), '[]'::jsonb),
    'enrollments', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'studentName', u.name,
          'licenseClassCode', k."licenseClassCode",
          'transmission', k.transmission,
          'classId', c.id,
          'classCode', c.code,
          'className', c.name,
          'courseStartDate', c."startDate"::text,
          'courseEndDate', c."endDate"::text
        )
        ORDER BY c."startDate" DESC, u.name ASC
      )
      FROM public.phan_cong_giao_vien pc
      JOIN public.ghi_danh e ON e.id = pc."enrollmentId"
      JOIN public.lop_hoc c ON c.id = e."classId"
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = hv."userId"
      JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
      JOIN public.khoa_hoc k ON k.id = hs."courseId"
      WHERE pc."teacherId" = v_teacher_id
        AND pc."endedAt" IS NULL
        AND e.status = 'STUDYING'
        AND c.status IN ('OPEN', 'IN_PROGRESS')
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

-- 2. dk_lich_day_tao: kiểm tra khóa đang hoạt động, BR-27, ngày nằm trong khóa, tự gắn is_night_session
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
  v_enr_class_id integer;
  v_is_night boolean := false;
BEGIN
  IF v_teacher_id IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501');
  END IF;
  IF v_type NOT IN ('THEORY', 'PRACTICE', 'SA_HINH', 'DAT') THEN
    PERFORM public.loi('Loại buổi dạy không hợp lệ');
  END IF;

  v_start := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
  v_end := (p->>'endsAt')::timestamptz AT TIME ZONE 'UTC';
  IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
    PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu');
  END IF;
  IF extract(epoch FROM (v_end - v_start)) > 12 * 3600 THEN
    PERFORM public.loi('Một buổi dạy không được vượt quá 12 giờ');
  END IF;
  IF length(coalesce(v_note, '')) > 1000 THEN
    PERFORM public.loi('Ghi chú tối đa 1000 ký tự');
  END IF;

  SELECT name INTO v_teacher_name FROM public.nguoi_dung WHERE id = v_user_id;

  IF v_type = 'THEORY' THEN
    v_class_id := nullif(btrim(coalesce(p->>'classId', '')), '')::integer;
    IF v_class_id IS NULL THEN
      PERFORM public.loi('Vui lòng chọn khóa/lớp học cho buổi Lý thuyết');
    END IF;
    PERFORM public.kiem_khoa_dang_hoat_dong(v_class_id, v_start, v_end);
    SELECT code || ' - ' || name INTO v_target_label FROM public.lop_hoc WHERE id = v_class_id;
    IF v_room IS NOT NULL AND v_room NOT IN ('Phòng LT-101', 'Phòng LT-102', 'Phòng Online Zoom 01') THEN
      PERFORM public.loi('Phòng học dự kiến không thuộc danh sách phòng quy định');
    END IF;
  ELSE
    v_enrollment_id := nullif(btrim(coalesce(p->>'enrollmentId', '')), '')::integer;
    IF v_enrollment_id IS NULL THEN
      PERFORM public.loi('Vui lòng chọn học viên cho buổi ' || public.ten_loai_buoi_day(v_type));
    END IF;

    SELECT e."classId", u.name || ' (Hạng ' || k."licenseClassCode" || ' - ' || CASE k.transmission WHEN 'AUTO' THEN 'Số tự động' ELSE 'Số sàn' END || ')'
    INTO v_enr_class_id, v_target_label
    FROM public.ghi_danh e
    JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL
    JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
    JOIN public.nguoi_dung u ON u.id = hv."userId"
    JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
    JOIN public.khoa_hoc k ON k.id = hs."courseId"
    WHERE e.id = v_enrollment_id
      AND pc."teacherId" = v_teacher_id
      AND e.status = 'STUDYING'
      AND public.ho_so_da_kich_hoat(e."registrationId");

    IF v_target_label IS NULL THEN
      PERFORM public.loi('Học viên không thuộc danh sách phụ trách, không ở trạng thái đang học hoặc chưa hoàn tất học phí (BR-27)');
    END IF;

    PERFORM public.kiem_khoa_dang_hoat_dong(v_enr_class_id, v_start, v_end);

    v_vehicle_id := nullif(btrim(coalesce(p->>'requestedVehicleId', '')), '')::integer;
    IF v_vehicle_id IS NOT NULL THEN
      SELECT (v."isActive" AND v."licenseClassCode" = k."licenseClassCode" AND v.transmission = k.transmission)
      INTO v_vehicle_ok
      FROM public.xe_tap_lai v,
           public.ghi_danh e
           JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
           JOIN public.khoa_hoc k ON k.id = hs."courseId"
      WHERE v.id = v_vehicle_id AND e.id = v_enrollment_id;
      IF NOT coalesce(v_vehicle_ok, false) THEN
        PERFORM public.loi('Xe dự kiến không hoạt động hoặc không khớp hạng/hộp số của học viên');
      END IF;
    END IF;
  END IF;

  SELECT 'Lý thuyết #' || id || ' (' || public.dinh_dang_khung_gio_vn("startsAt", "endsAt") || ')' AS label
  INTO v_conflict
  FROM public.lich_ly_thuyet
  WHERE "teacherId" = v_teacher_id AND status <> 'CANCELLED' AND "startsAt" < v_end AND "endsAt" > v_start
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi('Bạn đã có lịch dạy ' || v_conflict.label || ' trùng khung giờ này', '23505');
  END IF;

  SELECT 'Thực hành #' || id || ' (' || public.dinh_dang_khung_gio_vn("startsAt", "endsAt") || ')' AS label
  INTO v_conflict
  FROM public.lich_thuc_hanh
  WHERE "teacherId" = v_teacher_id AND status <> 'CANCELLED' AND "startsAt" < v_end AND "endsAt" > v_start
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi('Bạn đã có lịch dạy ' || v_conflict.label || ' trùng khung giờ này', '23505');
  END IF;

  SELECT id INTO v_conflict
  FROM public.teaching_schedule_requests
  WHERE "teacherId" = v_teacher_id AND status = 'PENDING' AND "startsAt" < v_end AND "endsAt" > v_start
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi('Bạn đã gửi yêu cầu #' || v_conflict.id || ' đang chờ duyệt trùng khung giờ này', '23505');
  END IF;

  v_is_night := public.la_buoi_chay_dem(v_start, v_end, v_note, v_type);

  INSERT INTO public.teaching_schedule_requests (
    "teacherId", "sessionType", "classId", "enrollmentId", "startsAt", "endsAt",
    "requestedRoom", "requestedVehicleId", "teacherNote", is_night_session, status
  )
  VALUES (
    v_teacher_id, v_type, v_class_id, v_enrollment_id, v_start, v_end,
    v_room, v_vehicle_id, v_note, v_is_night, 'PENDING'
  )
  RETURNING * INTO v_req;

  PERFORM public.ghi_nhat_ky(
    'CREATE_TEACHING_SCHEDULE_REQUEST',
    'TeachingScheduleRequest',
    v_req.id::text,
    jsonb_build_object('sessionType', v_type, 'classId', v_class_id, 'enrollmentId', v_enrollment_id, 'isNightSession', v_is_night)
  );

  FOR v_admin_id IN SELECT id FROM public.nguoi_dung WHERE role = 'ADMIN' AND "isActive" = true LOOP
    PERFORM public.gui_thong_bao_he_thong(
      v_user_id,
      v_admin_id,
      format('Đơn đăng ký lịch dạy mới (#%s)%s', v_req.id, CASE WHEN v_is_night THEN ' [Chạy đêm DAT]' ELSE '' END),
      format('Giáo viên %s vừa đăng ký lịch dạy %s%s cho %s vào khung giờ %s.%s',
        coalesce(v_teacher_name, 'Giáo viên'),
        public.ten_loai_buoi_day(v_type),
        CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END,
        v_target_label,
        public.dinh_dang_khung_gio_vn(v_start, v_end),
        CASE WHEN v_note IS NOT NULL THEN ' Ghi chú: ' || v_note ELSE '' END)
    );
  END LOOP;

  RETURN public.json_dk_lich_day(v_req);
END
$$;

-- 3. dk_lich_day_kiem_tra: kiểm tra thêm khóa đang hoạt động + ngày trong phạm vi khóa + trả isNightSession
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
  v_cls public.lop_hoc;
  v_d1 date;
  v_d2 date;
  v_can_approve boolean := true;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');

  SELECT * INTO r FROM public.teaching_schedule_requests WHERE id = p_id;
  IF r.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy đơn đăng ký lịch dạy', 'P0002');
  END IF;

  v_d1 := ((r."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  v_d2 := ((r."endsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;

  SELECT coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_teacher_conflicts
  FROM (
    SELECT 'Trùng lịch Lý thuyết #' || lt.id || ' (' || public.dinh_dang_khung_gio_vn(lt."startsAt", lt."endsAt") || ')' AS msg
    FROM public.lich_ly_thuyet lt
    WHERE lt."teacherId" = r."teacherId" AND lt.status <> 'CANCELLED' AND lt."startsAt" < r."endsAt" AND lt."endsAt" > r."startsAt"
    UNION ALL
    SELECT 'Trùng lịch Thực hành #' || th.id || ' (' || public.dinh_dang_khung_gio_vn(th."startsAt", th."endsAt") || ')' AS msg
    FROM public.lich_thuc_hanh th
    WHERE th."teacherId" = r."teacherId" AND th.status <> 'CANCELLED' AND th."startsAt" < r."endsAt" AND th."endsAt" > r."startsAt"
    UNION ALL
    SELECT 'Giáo viên đã đăng ký nghỉ phép (' || public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt") || ')' AS msg
    FROM public.lich_ranh_giao_vien a
    WHERE a."teacherId" = r."teacherId" AND a.type = 'LEAVE' AND a."startsAt" < r."endsAt" AND a."endsAt" > r."startsAt"
  ) t;

  SELECT coalesce(jsonb_agg(
    'Giáo viên có báo bận (' || public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt") || ')' ||
    CASE WHEN a.note IS NOT NULL THEN ' - ' || a.note ELSE '' END
  ), '[]'::jsonb)
  INTO v_teacher_warnings
  FROM public.lich_ranh_giao_vien a
  WHERE a."teacherId" = r."teacherId" AND a.type = 'BUSY' AND a."startsAt" < r."endsAt" AND a."endsAt" > r."startsAt";

  IF r."sessionType" = 'THEORY' THEN
    SELECT * INTO v_cls FROM public.lop_hoc WHERE id = r."classId";
    IF v_cls.id IS NULL THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array('Khóa/lớp học không tồn tại.');
    ELSIF v_cls.status NOT IN ('OPEN', 'IN_PROGRESS') THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Khóa %s hiện không hoạt động (%s).', v_cls.code, v_cls.status));
    ELSE
      IF v_cls."startDate" IS NOT NULL AND v_d1 < v_cls."startDate" THEN
        v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Ngày dạy sớm hơn khai giảng khóa %s (%s).', v_cls.code, to_char(v_cls."startDate", 'DD/MM/YYYY')));
      END IF;
      IF v_cls."endDate" IS NOT NULL AND v_d2 > v_cls."endDate" THEN
        v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Ngày dạy vượt quá ngày kết thúc khóa %s (%s).', v_cls.code, to_char(v_cls."endDate", 'DD/MM/YYYY')));
      END IF;
    END IF;

    SELECT v_target_conflicts || coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_target_conflicts
    FROM (
      SELECT 'Lớp đã có buổi Lý thuyết #' || lt.id || ' (' || public.dinh_dang_khung_gio_vn(lt."startsAt", lt."endsAt") || ')' AS msg
      FROM public.lich_ly_thuyet lt
      WHERE lt."classId" = r."classId" AND lt.status <> 'CANCELLED' AND lt."startsAt" < r."endsAt" AND lt."endsAt" > r."startsAt"
      UNION ALL
      SELECT 'Học viên trong lớp đã có lịch Thực hành #' || th.id || ' (' || public.dinh_dang_khung_gio_vn(th."startsAt", th."endsAt") || ')' AS msg
      FROM public.lich_thuc_hanh th
      JOIN public.ghi_danh e ON e.id = th."enrollmentId"
      WHERE e."classId" = r."classId" AND th.status <> 'CANCELLED' AND th."startsAt" < r."endsAt" AND th."endsAt" > r."startsAt"
    ) c;

    WITH room_list(room_name) AS (
      VALUES ('Phòng LT-101'), ('Phòng LT-102'), ('Phòng Online Zoom 01')
    ),
    room_status AS (
      SELECT
        rl.room_name,
        NOT EXISTS (
          SELECT 1 FROM public.lich_ly_thuyet lt
          WHERE lt.status <> 'CANCELLED'
            AND lt."startsAt" < r."endsAt" AND lt."endsAt" > r."startsAt"
            AND public.chuan_hoa_phong_lt(lt.room) = public.chuan_hoa_phong_lt(rl.room_name)
        ) AS available,
        (
          SELECT 'Đang có lớp ' || cl.code || ' (' || public.dinh_dang_khung_gio_vn(lt."startsAt", lt."endsAt") || ')'
          FROM public.lich_ly_thuyet lt
          JOIN public.lop_hoc cl ON cl.id = lt."classId"
          WHERE lt.status <> 'CANCELLED'
            AND lt."startsAt" < r."endsAt" AND lt."endsAt" > r."startsAt"
            AND public.chuan_hoa_phong_lt(lt.room) = public.chuan_hoa_phong_lt(rl.room_name)
          LIMIT 1
        ) AS busy_reason
      FROM room_list rl
    )
    SELECT
      coalesce(jsonb_agg(jsonb_build_object('room', room_name, 'available', available, 'busyReason', busy_reason)), '[]'::jsonb),
      coalesce(jsonb_agg(room_name) FILTER (WHERE available), '[]'::jsonb)
    INTO v_rooms, v_available_rooms
    FROM room_status;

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

    IF v_enrollment_status IS DISTINCT FROM 'STUDYING' THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array('Học viên không còn ở trạng thái Đang học.');
    END IF;
    IF NOT coalesce(v_enrollment_activated, false) THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array('Học viên chưa hoàn tất đóng học phí (BR-27).');
    END IF;

    SELECT * INTO v_cls FROM public.lop_hoc WHERE id = v_enrollment_class_id;
    IF v_cls.id IS NULL THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array('Học viên chưa được xếp khóa học.');
    ELSIF v_cls.status NOT IN ('OPEN', 'IN_PROGRESS') THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Khóa %s của học viên không còn hoạt động (%s).', v_cls.code, v_cls.status));
    ELSE
      IF v_cls."startDate" IS NOT NULL AND v_d1 < v_cls."startDate" THEN
        v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Ngày dạy sớm hơn khai giảng khóa %s (%s).', v_cls.code, to_char(v_cls."startDate", 'DD/MM/YYYY')));
      END IF;
      IF v_cls."endDate" IS NOT NULL AND v_d2 > v_cls."endDate" THEN
        v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Ngày dạy vượt quá kết thúc khóa %s (%s).', v_cls.code, to_char(v_cls."endDate", 'DD/MM/YYYY')));
      END IF;
    END IF;

    SELECT v_target_conflicts || coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_target_conflicts
    FROM (
      SELECT 'Học viên đã có lịch Thực hành #' || th.id || ' (' || public.dinh_dang_khung_gio_vn(th."startsAt", th."endsAt") || ')' AS msg
      FROM public.lich_thuc_hanh th
      WHERE th."enrollmentId" = r."enrollmentId" AND th.status <> 'CANCELLED' AND th."startsAt" < r."endsAt" AND th."endsAt" > r."startsAt"
      UNION ALL
      SELECT 'Lớp của học viên có buổi Lý thuyết #' || lt.id || ' (' || public.dinh_dang_khung_gio_vn(lt."startsAt", lt."endsAt") || ')' AS msg
      FROM public.lich_ly_thuyet lt
      WHERE v_enrollment_class_id IS NOT NULL AND lt."classId" = v_enrollment_class_id AND lt.status <> 'CANCELLED' AND lt."startsAt" < r."endsAt" AND lt."endsAt" > r."startsAt"
    ) s;

    WITH veh_status AS (
      SELECT
        v.id, v.plate, v."licenseClassCode", v.transmission, v.note,
        NOT EXISTS (
          SELECT 1 FROM public.lich_thuc_hanh th
          WHERE th."vehicleId" = v.id AND th.status <> 'CANCELLED' AND th."startsAt" < r."endsAt" AND th."endsAt" > r."startsAt"
        ) AS available,
        (
          SELECT 'Đang xếp lịch #' || th.id || ' (' || public.dinh_dang_khung_gio_vn(th."startsAt", th."endsAt") || ')'
          FROM public.lich_thuc_hanh th
          WHERE th."vehicleId" = v.id AND th.status <> 'CANCELLED' AND th."startsAt" < r."endsAt" AND th."endsAt" > r."startsAt"
          LIMIT 1
        ) AS busy_reason
      FROM public.xe_tap_lai v
      WHERE v."isActive" = true AND v."licenseClassCode" = v_course_class AND v.transmission = v_course_tx
      ORDER BY v.plate ASC
    )
    SELECT
      coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'plate', plate, 'licenseClassCode', "licenseClassCode", 'transmission', transmission, 'note', note,
        'available', available, 'busyReason', busy_reason
      )), '[]'::jsonb),
      coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'plate', plate, 'licenseClassCode', "licenseClassCode", 'transmission', transmission, 'note', note
      )) FILTER (WHERE available), '[]'::jsonb)
    INTO v_vehicles, v_available_vehicles
    FROM veh_status;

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
    'isNightSession', r.is_night_session,
    'licenseClassCode', v_course_class,
    'transmission', v_course_tx,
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

-- 4. dk_lich_day_duyet: kiểm tra khóa đang hoạt động + ghi nhận is_night_session vào lich_thuc_hanh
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
  v_enr_class_id integer;
  v_is_night boolean := false;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));

  SELECT * INTO r FROM public.teaching_schedule_requests WHERE id = p_id FOR UPDATE;
  IF r.id IS NULL THEN PERFORM public.loi('Không tìm thấy đơn đăng ký lịch dạy', 'P0002'); END IF;
  IF r.status <> 'PENDING' THEN PERFORM public.loi('Đơn này đã được xử lý trước đó', '23505'); END IF;
  IF v_action NOT IN ('APPROVE', 'REJECT') THEN PERFORM public.loi('Thao tác duyệt không hợp lệ (APPROVE hoặc REJECT)'); END IF;

  SELECT gv."userId", u.name INTO v_teacher_user_id, v_teacher_name
  FROM public.ho_so_giao_vien gv JOIN public.nguoi_dung u ON u.id = gv."userId"
  WHERE gv.id = r."teacherId";

  v_slot_text := public.dinh_dang_khung_gio_vn(r."startsAt", r."endsAt");

  IF v_action = 'REJECT' THEN
    IF v_review_note IS NULL THEN
      PERFORM public.loi('Vui lòng chọn hoặc nhập lý do không duyệt');
    END IF;

    UPDATE public.teaching_schedule_requests
    SET status = 'REJECTED', "reviewedById" = v_admin_id, "reviewedAt" = now() AT TIME ZONE 'UTC',
        "reviewNote" = v_review_note, "updatedAt" = now() AT TIME ZONE 'UTC'
    WHERE id = r.id RETURNING * INTO r;

    PERFORM public.ghi_nhat_ky('REJECT_TEACHING_SCHEDULE_REQUEST', 'TeachingScheduleRequest', r.id::text, jsonb_build_object('reviewNote', v_review_note));

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_user_id,
      format('Không duyệt đăng ký lịch dạy #%s', r.id),
      format('Đơn đăng ký dạy %s khung giờ %s không được duyệt. Lý do: %s.',
        public.ten_loai_buoi_day(r."sessionType"), v_slot_text, v_review_note)
    );
    RETURN public.json_dk_lich_day(r);
  END IF;

  -- Trùng lịch giáo viên
  SELECT id INTO v_conflict FROM public.lich_ly_thuyet
  WHERE "teacherId" = r."teacherId" AND status <> 'CANCELLED' AND "startsAt" < r."endsAt" AND "endsAt" > r."startsAt" LIMIT 1;
  IF FOUND THEN PERFORM public.loi('Giáo viên đã có lịch Lý thuyết #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

  SELECT id INTO v_conflict FROM public.lich_thuc_hanh
  WHERE "teacherId" = r."teacherId" AND status <> 'CANCELLED' AND "startsAt" < r."endsAt" AND "endsAt" > r."startsAt" LIMIT 1;
  IF FOUND THEN PERFORM public.loi('Giáo viên đã có lịch Thực hành #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

  SELECT id INTO v_conflict FROM public.lich_ranh_giao_vien
  WHERE "teacherId" = r."teacherId" AND type = 'LEAVE' AND "startsAt" < r."endsAt" AND "endsAt" > r."startsAt" LIMIT 1;
  IF FOUND THEN PERFORM public.loi('Giáo viên đã đăng ký nghỉ phép trong khung giờ này', '23505'); END IF;

  IF r."sessionType" = 'THEORY' THEN
    PERFORM public.kiem_khoa_dang_hoat_dong(r."classId", r."startsAt", r."endsAt");
    v_room := nullif(btrim(coalesce(p->>'room', r."requestedRoom", '')), '');
    IF v_room IS NULL THEN PERFORM public.loi('Vui lòng chọn phòng học trống trước khi duyệt'); END IF;

    SELECT id INTO v_conflict FROM public.lich_ly_thuyet
    WHERE status <> 'CANCELLED' AND "startsAt" < r."endsAt" AND "endsAt" > r."startsAt"
      AND public.chuan_hoa_phong_lt(room) = public.chuan_hoa_phong_lt(v_room) LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Phòng ' || v_room || ' đã bị trùng lịch Lý thuyết #' || v_conflict.id, '23505'); END IF;

    SELECT id INTO v_conflict FROM public.lich_ly_thuyet
    WHERE "classId" = r."classId" AND status <> 'CANCELLED' AND "startsAt" < r."endsAt" AND "endsAt" > r."startsAt" LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Lớp học đã có buổi Lý thuyết #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

    SELECT th.id INTO v_conflict FROM public.lich_thuc_hanh th JOIN public.ghi_danh e ON e.id = th."enrollmentId"
    WHERE e."classId" = r."classId" AND th.status <> 'CANCELLED' AND th."startsAt" < r."endsAt" AND th."endsAt" > r."startsAt" LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Học viên trong lớp đã có lịch Thực hành #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

    SELECT code, name INTO v_class_code, v_class_name FROM public.lop_hoc WHERE id = r."classId";
    v_meeting_url := CASE WHEN public.chuan_hoa_phong_lt(v_room) = 'phòng online zoom 01' THEN 'https://zoom.us/j/minhhuy-lt01' ELSE NULL END;
    v_content := coalesce(r."teacherNote", 'Lý thuyết ' || v_class_code);

    INSERT INTO public.lich_ly_thuyet ("classId", "teacherId", "startsAt", "endsAt", room, "meetingUrl", content, status, "createdById")
    VALUES (r."classId", r."teacherId", r."startsAt", r."endsAt", v_room, v_meeting_url, v_content, 'SCHEDULED', v_admin_id)
    RETURNING id INTO v_theory_id;

    UPDATE public.teaching_schedule_requests
    SET status = 'APPROVED', "approvedRoom" = v_room, "createdTheoryScheduleId" = v_theory_id,
        "reviewedById" = v_admin_id, "reviewedAt" = now() AT TIME ZONE 'UTC',
        "reviewNote" = v_review_note, "updatedAt" = now() AT TIME ZONE 'UTC'
    WHERE id = r.id RETURNING * INTO r;

    PERFORM public.ghi_nhat_ky('APPROVE_TEACHING_SCHEDULE_REQUEST', 'TeachingScheduleRequest', r.id::text, jsonb_build_object('theoryScheduleId', v_theory_id, 'room', v_room));

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_user_id,
      format('Đã duyệt lịch dạy Lý thuyết #%s', r.id),
      format('Đơn đăng ký dạy Lý thuyết lớp %s (%s) khung giờ %s đã được duyệt. Phòng xếp: %s.',
        v_class_code, v_class_name, v_slot_text, v_room)
    );

    FOR v_stu_uid IN
      SELECT DISTINCT hv."userId"
      FROM public.ghi_danh e JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      WHERE e."classId" = r."classId" AND e.status = 'STUDYING' AND public.ho_so_da_kich_hoat(e."registrationId")
    LOOP
      PERFORM public.gui_thong_bao_he_thong(
        v_admin_id, v_stu_uid,
        format('Lịch học Lý thuyết mới — %s', v_class_code),
        format('Lớp %s có buổi học Lý thuyết cùng GV %s vào %s tại %s.', v_class_code, v_teacher_name, v_slot_text, v_room)
      );
    END LOOP;
  ELSE
    SELECT hv."userId", u.name, e."classId" INTO v_student_user_id, v_student_name, v_enr_class_id
    FROM public.ghi_danh e JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId" JOIN public.nguoi_dung u ON u.id = hv."userId"
    WHERE e.id = r."enrollmentId" AND e.status = 'STUDYING' AND public.ho_so_da_kich_hoat(e."registrationId");
    IF v_student_user_id IS NULL THEN
      PERFORM public.loi('Học viên không còn ở trạng thái Đang học hoặc chưa đóng học phí (BR-27)');
    END IF;

    PERFORM public.kiem_khoa_dang_hoat_dong(v_enr_class_id, r."startsAt", r."endsAt");

    v_vehicle_id := nullif(btrim(coalesce(p->>'vehicleId', r."requestedVehicleId"::text, '')), '')::integer;
    IF v_vehicle_id IS NULL THEN PERFORM public.loi('Vui lòng chọn xe tập lái rảnh trước khi duyệt'); END IF;

    SELECT v.plate, (v."isActive" AND v."licenseClassCode" = k."licenseClassCode" AND v.transmission = k.transmission)
    INTO v_vehicle_plate, v_vehicle_ok
    FROM public.xe_tap_lai v,
         public.ghi_danh e JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId" JOIN public.khoa_hoc k ON k.id = hs."courseId"
    WHERE v.id = v_vehicle_id AND e.id = r."enrollmentId";
    IF NOT coalesce(v_vehicle_ok, false) THEN
      PERFORM public.loi('Xe đã chọn không hoạt động hoặc không khớp hạng/hộp số của học viên');
    END IF;

    SELECT id INTO v_conflict FROM public.lich_thuc_hanh
    WHERE "vehicleId" = v_vehicle_id AND status <> 'CANCELLED' AND "startsAt" < r."endsAt" AND "endsAt" > r."startsAt" LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Xe ' || v_vehicle_plate || ' đã bị trùng lịch Thực hành #' || v_conflict.id, '23505'); END IF;

    SELECT id INTO v_conflict FROM public.lich_thuc_hanh
    WHERE "enrollmentId" = r."enrollmentId" AND status <> 'CANCELLED' AND "startsAt" < r."endsAt" AND "endsAt" > r."startsAt" LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Học viên đã có lịch Thực hành #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

    SELECT id INTO v_conflict FROM public.lich_ly_thuyet
    WHERE "classId" = v_enr_class_id AND status <> 'CANCELLED' AND "startsAt" < r."endsAt" AND "endsAt" > r."startsAt" LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Lớp của học viên đã có buổi Lý thuyết #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

    v_is_night := public.la_buoi_chay_dem(r."startsAt", r."endsAt", r."teacherNote", r."sessionType");
    v_content := CASE r."sessionType"
      WHEN 'DAT' THEN CASE WHEN v_is_night THEN 'Chạy DAT (Chạy đêm)' ELSE 'Chạy DAT' END
      WHEN 'SA_HINH' THEN 'Sa hình'
      ELSE 'Thực hành'
    END || CASE WHEN r."teacherNote" IS NOT NULL THEN ' — ' || r."teacherNote" ELSE '' END;

    INSERT INTO public.lich_thuc_hanh ("enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, is_night_session, status, "confirmedAt", "createdById")
    VALUES (r."enrollmentId", r."teacherId", v_vehicle_id, r."startsAt", r."endsAt", v_content, v_is_night, 'CONFIRMED', now() AT TIME ZONE 'UTC', v_admin_id)
    RETURNING id INTO v_practice_id;

    UPDATE public.teaching_schedule_requests
    SET status = 'APPROVED', "approvedVehicleId" = v_vehicle_id, "createdPracticeScheduleId" = v_practice_id,
        is_night_session = v_is_night,
        "reviewedById" = v_admin_id, "reviewedAt" = now() AT TIME ZONE 'UTC',
        "reviewNote" = v_review_note, "updatedAt" = now() AT TIME ZONE 'UTC'
    WHERE id = r.id RETURNING * INTO r;

    PERFORM public.ghi_nhat_ky('APPROVE_TEACHING_SCHEDULE_REQUEST', 'TeachingScheduleRequest', r.id::text,
      jsonb_build_object('practiceScheduleId', v_practice_id, 'vehicleId', v_vehicle_id, 'isNightSession', v_is_night));

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_user_id,
      format('Đã duyệt lịch dạy %s%s #%s', public.ten_loai_buoi_day(r."sessionType"), CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END, r.id),
      format('Đơn đăng ký %s%s cùng học viên %s khung giờ %s đã được duyệt. Xe tập lái: %s.',
        public.ten_loai_buoi_day(r."sessionType"), CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END, v_student_name, v_slot_text, v_vehicle_plate)
    );

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_student_user_id,
      format('Lịch học %s%s mới', public.ten_loai_buoi_day(r."sessionType"), CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END),
      format('Bạn có buổi %s%s cùng GV %s vào %s, xe tập lái: %s.',
        public.ten_loai_buoi_day(r."sessionType"), CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END, v_teacher_name, v_slot_text, v_vehicle_plate)
    );
  END IF;

  RETURN public.json_dk_lich_day(r);
END
$$;
