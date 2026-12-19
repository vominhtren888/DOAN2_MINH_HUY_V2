-- Nghiệp vụ DAT (BR12): cho phép TEACHER nhập phiên DAT thủ công cho học viên đang phụ trách (đã kích hoạt),
-- lưu thẳng VERIFIED để cộng ngay vào tiến độ DAT và điều kiện dự thi BR17. Giữ nguyên dữ liệu gốc bất biến.

-- 1. Cộng mọi phiên VERIFIED (gồm đồng bộ/file và nhập tay đã xác minh) vào tiến độ chính thức (BR12).
--    dieu_kien_du_thi (BR17) gọi trực tiếp dat_tien_do_cua nên tự động hưởng thay đổi này.
CREATE OR REPLACE FUNCTION public.dat_tien_do_cua(e public.enrollments) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH req AS (
    SELECT q.* FROM public.dat_requirements q
    JOIN public.courses c ON c."licenseClassCode" = q."licenseClassCode" AND c.transmission = q.transmission
    JOIN public.registrations r ON r."courseId" = c.id
    WHERE r.id = e."registrationId"
  ),
  g AS (
    SELECT k.key, jsonb_build_object(
      'sessions', count(s.id),
      'distanceMeters', coalesce(sum(s."distanceMeters"), 0),
      'durationSeconds', coalesce(sum(s."durationSeconds"), 0),
      'nightSeconds', coalesce(sum(s."nightSeconds"), 0),
      'nightUnknown', count(s.id) FILTER (WHERE s."nightSeconds" IS NULL)
    ) t
    FROM (VALUES
      ('syncedVerified', false, 'VERIFIED'),
      ('syncedUnverified', false, 'UNVERIFIED'),
      ('manualVerified', true, 'VERIFIED'),
      ('manualUnverified', true, 'UNVERIFIED')
    ) k(key, manual, v)
    LEFT JOIN public.dat_sessions s
      ON s."enrollmentId" = e.id AND (s.source = 'MANUAL') = k.manual AND s.verification::text = k.v
    GROUP BY k.key
  ),
  v AS (
    SELECT
      coalesce(sum((t->>'sessions')::int), 0) sessions,
      coalesce(sum((t->>'distanceMeters')::bigint), 0) distance_m,
      coalesce(sum((t->>'durationSeconds')::bigint), 0) duration_s,
      coalesce(sum((t->>'nightSeconds')::bigint), 0) night_s,
      coalesce(sum((t->>'nightUnknown')::int), 0) night_unknown
    FROM g WHERE key IN ('syncedVerified', 'manualVerified')
  ),
  c AS (
    SELECT
      distance_m::numeric / 1000 km,
      duration_s::numeric / 3600 hours,
      CASE
        WHEN NOT coalesce((SELECT "requiresNight" FROM req), false) THEN NULL
        WHEN night_s > 0 THEN 'DONE'
        WHEN night_unknown > 0 OR sessions = 0 THEN 'NO_DATA'
        ELSE 'MISSING'
      END night
    FROM v
  )
  SELECT jsonb_build_object(
    'requirement', (SELECT to_jsonb(req) || jsonb_build_object('createdAt', public.iso(req."createdAt"), 'updatedAt', public.iso(req."updatedAt")) FROM req),
    'counted', jsonb_build_object(
      'km', c.km,
      'hours', c.hours,
      'kmPercent', (SELECT least(100, floor(c.km * 100 / "minKm")) FROM req),
      'hoursPercent', (SELECT least(100, floor(c.hours * 100 / "minHours")) FROM req),
      'night', c.night,
      'done', coalesce((SELECT c.km >= "minKm" AND c.hours >= "minHours" AND (NOT "requiresNight" OR c.night = 'DONE') FROM req), false)
    ),
    'totals', (SELECT jsonb_object_agg(key, t) FROM g)
  )
  FROM c
$$;

-- 2. Trả thêm teacherId trong datSessions để giao diện phân biệt rõ "Giáo viên nhập tay" và "Nhập tay".
CREATE OR REPLACE FUNCTION public.dat_tien_do(p_id int DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE kq jsonb;
BEGIN
  IF public.auth_role() = 'STUDENT' THEN PERFORM public.yeu_cau_da_kich_hoat(); ELSE PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER'); END IF;
  SELECT jsonb_agg(jsonb_build_object(
      'id', e.id,
      'status', e.status,
      'student', (SELECT jsonb_build_object('user', public.ten_nguoi_dung(s."userId")) FROM public.student_profiles s WHERE s.id = e."studentId"),
      'class', (SELECT jsonb_build_object('code', c.code, 'name', c.name) FROM public.classes c WHERE c.id = e."classId"),
      'registration', public.json_khoa_cua_ho_so(e."registrationId"),
      'dat', public.dat_tien_do_cua(e)
    )
    || CASE WHEN p_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('datSessions', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', d.id,
        'source', d.source,
        'verification', d.verification,
        'teacherId', d."teacherId",
        'startedAt', public.iso(d."startedAt"),
        'endedAt', public.iso(d."endedAt"),
        'distanceMeters', d."distanceMeters",
        'durationSeconds', d."durationSeconds",
        'nightSeconds', d."nightSeconds",
        'vehicle', (SELECT jsonb_build_object('plate', v.plate) FROM public.vehicles v WHERE v.id = d."vehicleId")
      ) ORDER BY d."startedAt" DESC)
      FROM public.dat_sessions d WHERE d."enrollmentId" = e.id), '[]')) END
    ORDER BY e.id DESC)
    INTO kq FROM public.enrollments e WHERE (p_id IS NULL OR e.id = p_id) AND public.trong_pham_vi(e);
  IF p_id IS NULL THEN RETURN coalesce(kq, '[]'); END IF;
  IF kq IS NULL THEN
    IF public.auth_role() = 'ADMIN' THEN PERFORM public.loi('Không tìm thấy', 'P0002'); ELSE PERFORM public.loi('Không có quyền', '42501'); END IF;
  END IF;
  RETURN kq->0;
END $$;

-- 3. RPC cho TEACHER nhập phiên DAT thủ công (lưu thẳng VERIFIED, không tin teacher_id/user_id từ client).
CREATE FUNCTION public.teacher_nhap_dat(p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  tid int := public.auth_teacher_id();
  s public.dat_sessions;
  job int;
  v_note text;
BEGIN
  IF tid IS NULL THEN PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501'); END IF;

  IF NULLIF(p->>'enrollmentId', '') IS NULL THEN PERFORM public.loi('Thiếu thông tin học viên'); END IF;
  s."enrollmentId" := (p->>'enrollmentId')::int;
  s."vehicleId" := NULLIF(p->>'vehicleId', '')::int;
  s."startedAt" := public.doc_gio_vn(p->>'startedAt');
  s."endedAt" := public.doc_gio_vn(p->>'endedAt');

  IF s."startedAt" IS NULL OR s."endedAt" IS NULL OR NULLIF(p->>'distanceKm', '') IS NULL THEN
    PERFORM public.loi('Thiếu thời gian hoặc quãng đường');
  END IF;

  -- Kiểm phân công đang hiệu lực VÀ trạng thái kích hoạt (BR27)
  IF NOT EXISTS (
    SELECT 1 FROM public.teacher_assignments a
    WHERE a."enrollmentId" = s."enrollmentId" AND a."teacherId" = tid AND a."endedAt" IS NULL
  ) THEN
    PERFORM public.loi('Bạn không phụ trách học viên này hoặc phân công đã kết thúc', '42501');
  END IF;
  IF NOT public.ghi_danh_da_kich_hoat(s."enrollmentId") THEN
    PERFORM public.loi('Học viên chưa đóng đủ Đợt 1 nên chưa thể nhập DAT', '42501');
  END IF;

  -- Kiểm dữ liệu đầu vào
  v_note := NULLIF(btrim(coalesce(p->>'note', '')), '');
  IF length(v_note) > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;

  s."distanceMeters" := round((p->>'distanceKm')::numeric * 1000)::int;
  s."durationSeconds" := CASE
    WHEN NULLIF(p->>'durationMinutes', '') IS NOT NULL THEN round((p->>'durationMinutes')::numeric * 60)::int
    ELSE round(extract(epoch FROM s."endedAt" - s."startedAt"))::int
  END;
  s."nightSeconds" := CASE
    WHEN NULLIF(p->>'nightMinutes', '') IS NOT NULL THEN round((p->>'nightMinutes')::numeric * 60)::int
    ELSE NULL
  END;
  PERFORM public.dat_kiem_gia_tri(s);

  IF s."vehicleId" IS NOT NULL THEN
    PERFORM 1 FROM public.vehicles WHERE id = s."vehicleId" AND "isActive";
    IF NOT FOUND THEN PERFORM public.loi('Xe không tồn tại hoặc đã ngừng sử dụng'); END IF;
  END IF;

  -- Ghi job -> raw record (chống bấm đúp) -> dat_sessions (VERIFIED ngay) -> audit_logs
  INSERT INTO public.dat_import_jobs (source, status, "totalRows", "importedRows", "createdById", "finishedAt")
    VALUES ('MANUAL', 'COMPLETED', 1, 1, me, now())
    RETURNING id INTO job;

  BEGIN
    INSERT INTO public.dat_raw_records ("importJobId", "dedupKey", payload)
      VALUES (
        job,
        md5(concat_ws('|', 'MANUAL', s."enrollmentId", s."startedAt", s."endedAt", s."distanceMeters", s."durationSeconds")),
        jsonb_strip_nulls(jsonb_build_object(
          'enrollmentId', s."enrollmentId",
          'teacherId', tid,
          'vehicleId', s."vehicleId",
          'startedAt', public.iso(s."startedAt"),
          'endedAt', public.iso(s."endedAt"),
          'distanceMeters', s."distanceMeters",
          'durationSeconds', s."durationSeconds",
          'nightSeconds', s."nightSeconds",
          'note', v_note,
          'enteredById', me,
          'origin', 'Giáo viên nhập tay'
        ))
      )
      RETURNING id INTO s."rawRecordId";
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Phiên DAT này đã được nhập trước đó', '23505');
  END;

  BEGIN
    INSERT INTO public.dat_sessions (
      "rawRecordId", source, "enrollmentId", "teacherId", "vehicleId",
      "startedAt", "endedAt", "distanceMeters", "durationSeconds", "nightSeconds",
      verification, "verifiedById", "verifiedAt"
    )
      VALUES (
        s."rawRecordId", 'MANUAL', s."enrollmentId", tid, s."vehicleId",
        s."startedAt", s."endedAt", s."distanceMeters", s."durationSeconds", s."nightSeconds",
        'VERIFIED', me, now()
      )
      RETURNING * INTO s;
  EXCEPTION
    WHEN exclusion_violation THEN
      PERFORM public.loi('Trùng khoảng giờ với một phiên DAT đã xác minh của học viên này', '23P01');
    WHEN foreign_key_violation THEN
      PERFORM public.loi('Không tìm thấy ghi danh hoặc xe này');
  END;

  PERFORM public.ghi_nhat_ky(
    'TEACHER_CREATE_DAT_MANUAL',
    'DatSession',
    s.id::text,
    jsonb_strip_nulls(jsonb_build_object(
      'enrollmentId', s."enrollmentId",
      'teacherId', tid,
      'vehicleId', s."vehicleId",
      'distanceMeters', s."distanceMeters",
      'durationSeconds', s."durationSeconds",
      'nightSeconds', s."nightSeconds",
      'note', v_note
    ))
  );

  RETURN jsonb_build_object(
    'id', s.id,
    'source', s.source,
    'verification', s.verification,
    'enrollmentId', s."enrollmentId",
    'teacherId', s."teacherId",
    'vehicleId', s."vehicleId",
    'startedAt', public.iso(s."startedAt"),
    'endedAt', public.iso(s."endedAt"),
    'distanceMeters', s."distanceMeters",
    'durationSeconds', s."durationSeconds",
    'nightSeconds', s."nightSeconds",
    'verifiedById', s."verifiedById",
    'verifiedAt', public.iso(s."verifiedAt"),
    'createdAt', public.iso(s."createdAt"),
    'updatedAt', public.iso(s."updatedAt")
  );
END $$;

REVOKE ALL ON FUNCTION public.teacher_nhap_dat(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teacher_nhap_dat(jsonb) TO authenticated;
