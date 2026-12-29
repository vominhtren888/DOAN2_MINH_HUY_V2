-- Tái cấu trúc toàn bộ luồng Học viên, Điều kiện dự thi (100% 3 tiến độ), Lịch thi (2 tuần, GV đề xuất - Admin duyệt),
-- Luồng thông báo Sa hình thêm, Hiển thị câu điểm liệt trong phòng thi, 20 đề cho cả B & C1,
-- Chia DAT thành 4 phiên (nghỉ 15 phút) và rút gọn còn 3 vai trò (ADMIN, TEACHER, STUDENT).

-- 1. Hàm nội bộ gửi thông báo tự động cho 1 người dùng
CREATE OR REPLACE FUNCTION public.gui_thong_bao_he_thong(
  p_actor_id integer,
  p_user_id integer,
  p_title text,
  p_body text
)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_notif_id integer;
BEGIN
  IF p_user_id IS NULL THEN RETURN; END IF;
  INSERT INTO public.notifications (title, body, "createdById")
  VALUES (left(p_title, 150), left(p_body, 5000), p_actor_id)
  RETURNING id INTO v_notif_id;

  INSERT INTO public.notification_recipients ("notificationId", "userId", "emailStatus")
  VALUES (v_notif_id, p_user_id, 'SKIPPED'::public."EmailStatus");
END $function$;

REVOKE ALL ON FUNCTION public.gui_thong_bao_he_thong(integer, integer, text, text) FROM PUBLIC;

-- 2. Rút gọn hệ thống còn 3 vai trò: ADMIN, TEACHER, STUDENT (vô hiệu hóa CONSULTANT và ACCOUNTANT)
UPDATE public.users
SET "isActive" = false, "updatedAt" = now()
WHERE role IN ('CONSULTANT', 'ACCOUNTANT') AND "isActive" = true;

CREATE OR REPLACE FUNCTION public.kiem_tra_cong_dang_nhap(cong text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r public."Role"; cong_that text;
BEGIN
  SELECT role INTO r FROM public.users WHERE "authId" = auth.uid() AND "isActive";
  IF r IS NULL THEN RAISE EXCEPTION 'Tài khoản không hoạt động' USING ERRCODE = '28000'; END IF;
  IF r NOT IN ('STUDENT', 'TEACHER', 'ADMIN') THEN
    RAISE EXCEPTION 'Hệ thống hiện chỉ hỗ trợ 3 vai trò: Quản trị, Giáo viên và Học viên' USING ERRCODE = '42501';
  END IF;
  cong_that := CASE WHEN r IN ('STUDENT', 'TEACHER') THEN r::text ELSE 'STAFF' END;
  IF cong IS NOT NULL AND cong <> cong_that THEN
    RAISE EXCEPTION 'Tài khoản này không thuộc vai trò đã chọn. Hãy chọn lại đúng vai trò.' USING ERRCODE = '42501';
  END IF;
  RETURN r::text;
END $function$;

-- 3. Bổ sung đủ 20 bộ đề thi thử cho cả Hạng B và Hạng C1
DO $$
DECLARE
  cfg public.exam_configs;
  cur_count int;
  next_no int;
  ids int[];
  pid int;
BEGIN
  FOR cfg IN SELECT * FROM public.exam_configs WHERE "licenseClassCode" IN ('B', 'C1') ORDER BY id LOOP
    SELECT count(*) INTO cur_count FROM public.exam_papers WHERE "examConfigId" = cfg.id AND "isActive";
    WHILE cur_count < 20 LOOP
      ids := public.thi_rut_cau_hoi(public.json_cau_hinh_thi(cfg), NULL);
      SELECT coalesce(max(number), 0) + 1 INTO next_no FROM public.exam_papers WHERE "examConfigId" = cfg.id;
      INSERT INTO public.exam_papers ("examConfigId", number, "isActive")
      VALUES (cfg.id, next_no, true)
      RETURNING id INTO pid;

      INSERT INTO public.exam_paper_questions ("paperId", "questionId", "order")
      SELECT pid, t.q, t.n - 1 FROM unnest(ids) WITH ORDINALITY t(q, n);

      cur_count := cur_count + 1;
    END LOOP;
  END LOOP;
END $$;

-- 4. Hiển thị rõ nhãn "Câu điểm liệt" trong đề thi đang làm
CREATE OR REPLACE FUNCTION public.thi_cau_hoi_lam_bai(p_ids integer[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', q.id,
        'content', q.content,
        'imageUrl', q."imageUrl",
        'isCritical', q."isCritical",
        'answers', (
          SELECT coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content) ORDER BY a."order"), '[]'::jsonb)
          FROM public.answers a WHERE a."questionId" = q.id
        )
      ) ORDER BY t.o
    ),
    '[]'::jsonb
  )
  FROM unnest(p_ids) WITH ORDINALITY t(id, o)
  JOIN public.questions q ON q.id = t.id
$function$;

-- 5. Cập nhật hàm tính tiến độ DAT: yêu cầu tối thiểu 2 giờ chạy ban đêm (7200 giây)
CREATE OR REPLACE FUNCTION public.dat_tien_do_cua(e enrollments)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      round((night_s::numeric / 3600.0), 1)::float8 night_hours,
      CASE
        WHEN NOT coalesce((SELECT "requiresNight" FROM req), false) THEN NULL
        WHEN night_s >= 7200 THEN 'DONE'
        WHEN sessions = 0 THEN 'NO_DATA'
        ELSE 'MISSING'
      END night
    FROM v
  )
  SELECT jsonb_build_object(
    'requirement', (SELECT to_jsonb(req) || jsonb_build_object('createdAt', public.iso(req."createdAt"), 'updatedAt', public.iso(req."updatedAt")) FROM req),
    'counted', jsonb_build_object(
      'km', c.km,
      'hours', c.hours,
      'nightHours', c.night_hours,
      'minNightHours', CASE WHEN coalesce((SELECT "requiresNight" FROM req), false) THEN 2 ELSE 0 END,
      'kmPercent', (SELECT least(100, floor(c.km * 100 / "minKm")) FROM req),
      'hoursPercent', (SELECT least(100, floor(c.hours * 100 / "minHours")) FROM req),
      'night', c.night,
      'done', coalesce((SELECT c.km >= "minKm" AND (NOT "requiresNight" OR c.night = 'DONE') FROM req), false)
    ),
    'totals', (SELECT jsonb_object_agg(key, t) FROM g)
  )
  FROM c
$function$;

-- 6. Chia các phiên DAT đơn dài (>= 5 giờ) thành 4 phiên, mỗi phiên nghỉ cách nhau 15 phút
DO $$
DECLARE
  rec record;
  orig_raw record;
  base_d int;
  rem_d int;
  base_m int;
  rem_m int;
  total_n int;
  d int[];
  m int[];
  n int[];
  t_start timestamp;
  t_end timestamp;
  i int;
  new_raw_id int;
  overlap_exists boolean;
BEGIN
  FOR rec IN
    SELECT ds.*
    FROM public.dat_sessions ds
    WHERE ds."durationSeconds" >= 18000
      AND ds.verification = 'VERIFIED'
    ORDER BY ds.id
  LOOP
    -- Kiểm tra không chồng lấn với phiên VERIFIED khác của cùng học viên trong khung mở rộng +45 phút
    SELECT EXISTS (
      SELECT 1 FROM public.dat_sessions other
      WHERE other."enrollmentId" = rec."enrollmentId"
        AND other.id <> rec.id
        AND other.verification = 'VERIFIED'
        AND tsrange(other."startedAt", other."endedAt") && tsrange(rec."startedAt", rec."startedAt" + make_interval(secs => rec."durationSeconds" + 2700))
    ) INTO overlap_exists;

    IF overlap_exists THEN
      CONTINUE;
    END IF;

    SELECT * INTO orig_raw FROM public.dat_raw_records WHERE id = rec."rawRecordId";

    base_d := rec."durationSeconds" / 4;
    rem_d := rec."durationSeconds" - base_d * 4;
    d := ARRAY[base_d, base_d, base_d, base_d + rem_d];

    base_m := rec."distanceMeters" / 4;
    rem_m := rec."distanceMeters" - base_m * 4;
    m := ARRAY[base_m, base_m, base_m, base_m + rem_m];

    total_n := coalesce(rec."nightSeconds", 0);
    -- Đặt giờ chạy ban đêm vào phiên cuối (và tràn về phiên 3 nếu vượt thời lượng phiên 4)
    n := ARRAY[0, 0, 0, 0];
    IF total_n > 0 THEN
      n[4] := least(total_n, d[4]);
      IF total_n > d[4] THEN
        n[3] := least(total_n - d[4], d[3]);
      END IF;
    END IF;

    -- Cập nhật bản ghi gốc thành Phiên 1
    t_start := rec."startedAt";
    t_end := t_start + make_interval(secs => d[1]);
    UPDATE public.dat_sessions
    SET "startedAt" = t_start,
        "endedAt" = t_end,
        "distanceMeters" = m[1],
        "durationSeconds" = d[1],
        "nightSeconds" = n[1],
        "updatedAt" = now()
    WHERE id = rec.id;

    -- Tạo Phiên 2, 3, 4 cách nhau 15 phút nghỉ (900 giây)
    FOR i IN 2..4 LOOP
      t_start := t_end + interval '15 minutes';
      t_end := t_start + make_interval(secs => d[i]);

      INSERT INTO public.dat_raw_records ("importJobId", "externalRef", "dedupKey", payload)
      VALUES (
        orig_raw."importJobId",
        coalesce(orig_raw."externalRef", 'split-' || rec.id::text) || '-p' || i::text,
        orig_raw."dedupKey" || ':part-' || i::text,
        coalesce(orig_raw.payload, '{}'::jsonb) || jsonb_build_object('splitPart', i, 'splitOfSessionId', rec.id, 'restMinutesBefore', 15)
      )
      RETURNING id INTO new_raw_id;

      INSERT INTO public.dat_sessions (
        "rawRecordId", source, "enrollmentId", "teacherId", "vehicleId", "deviceId",
        "practiceSessionId", "startedAt", "endedAt", "distanceMeters", "durationSeconds",
        "nightSeconds", verification, "verifiedById", "verifiedAt", "createdAt", "updatedAt"
      )
      VALUES (
        new_raw_id, rec.source, rec."enrollmentId", rec."teacherId", rec."vehicleId", rec."deviceId",
        NULL, t_start, t_end, m[i], d[i],
        n[i], rec.verification, rec."verifiedById", rec."verifiedAt", rec."createdAt", now()
      );
    END LOOP;
  END LOOP;
END $$;

-- 7. Điều kiện dự thi mới: 100% cả 3 tiến độ (Lý thuyết 20/20 đề ĐẠT, DAT 100% km + 2h ban đêm, Sa hình 2 giờ)
CREATE OR REPLACE FUNCTION public.kiem_tra_dieu_kien_enrollment(p_enrollment integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH e AS (
    SELECT en.*, c."licenseClassCode" code, c.transmission
    FROM public.enrollments en
    JOIN public.registrations r ON r.id = en."registrationId"
    JOIN public.courses c ON c.id = r."courseId"
    WHERE en.id = p_enrollment
  ),
  de AS (
    SELECT
      coalesce((
        SELECT count(*)::int
        FROM public.exam_papers ep
        JOIN public.exam_configs ec ON ec.id = ep."examConfigId"
        WHERE ec."licenseClassCode" = e.code AND ep."isActive"
      ), 20) AS total_papers,
      coalesce((
        SELECT count(DISTINCT a."paperId")::int
        FROM public.exam_attempts a
        JOIN public.exam_papers ep ON ep.id = a."paperId"
        JOIN public.exam_configs ec ON ec.id = ep."examConfigId"
        WHERE a."enrollmentId" = e.id
          AND a."submittedAt" IS NOT NULL
          AND a.passed = true
          AND ec."licenseClassCode" = e.code
          AND ep."isActive"
      ), 0) AS passed_papers
    FROM e
  ),
  dat_calc AS (
    SELECT public.dat_tien_do_cua(en) AS dj
    FROM public.enrollments en
    WHERE en.id = p_enrollment
  ),
  sh AS (
    SELECT round((
      coalesce((
        SELECT sum(extract(epoch FROM (ps."endedAt" - ps."startedAt")) / 3600.0)
        FROM public.practice_sessions ps
        JOIN public.practice_schedules sch ON sch.id = ps."scheduleId"
        WHERE sch."enrollmentId" = p_enrollment
          AND ps.attendance = 'PRESENT'
          AND ps."endedAt" > ps."startedAt"
          AND (
            coalesce(ps.content, '') ILIKE '%sa hình%'
            OR coalesce(sch.content, '') ILIKE '%sa hình%'
            OR coalesce(ps.content, '') ILIKE '%sa hinh%'
            OR coalesce(sch.content, '') ILIKE '%sa hinh%'
          )
      ), 0)
      + coalesce((
        SELECT sum(b.hours)
        FROM public.extra_practice_bookings b
        WHERE b."enrollmentId" = p_enrollment
          AND b.status = 'APPROVED'
          AND NOT EXISTS (
            SELECT 1
            FROM public.practice_sessions ps
            WHERE ps."scheduleId" = b."scheduleId"
              AND ps.attendance = 'PRESENT'
              AND ps."endedAt" > ps."startedAt"
          )
      ), 0)
    )::numeric, 1)::float8 AS sa_hinh_hours
  ),
  t AS (SELECT public.thanh_toan_tom_tat(e."registrationId") tt FROM e),
  k AS (
    SELECT
      de.total_papers,
      de.passed_papers,
      CASE WHEN de.total_papers > 0 THEN least(100, round(de.passed_papers * 100.0 / de.total_papers)::int) ELSE 0 END AS theory_pct,
      (de.total_papers > 0 AND de.passed_papers >= de.total_papers) AS theory_ok,
      coalesce((dat_calc.dj->'counted'->>'km')::float8, 0) AS dat_km,
      coalesce((dat_calc.dj->'requirement'->>'minKm')::float8, 0) AS dat_min_km,
      coalesce((dat_calc.dj->'counted'->>'kmPercent')::int, 0) AS dat_km_pct,
      coalesce((dat_calc.dj->'counted'->>'nightHours')::float8, 0) AS dat_night_hours,
      coalesce((dat_calc.dj->'counted'->>'minNightHours')::float8, 2) AS dat_min_night_hours,
      (coalesce((dat_calc.dj->'counted'->>'nightHours')::float8, 0) >= 2) AS dat_night_ok,
      (
        coalesce((dat_calc.dj->'requirement'->>'minKm')::float8, 0) > 0
        AND coalesce((dat_calc.dj->'counted'->>'km')::float8, 0) >= coalesce((dat_calc.dj->'requirement'->>'minKm')::float8, 0)
      ) AS dat_km_ok,
      sh.sa_hinh_hours,
      least(100, round(sh.sa_hinh_hours * 100.0 / 2.0)::int) AS sa_hinh_pct,
      (sh.sa_hinh_hours >= 2) AS sa_hinh_ok,
      coalesce((SELECT (tt->>'debt')::int FROM t), 0) AS debt,
      coalesce((SELECT sum((i->>'amount')::int) FROM t, jsonb_array_elements(t.tt->'items') i), 0) AS tuition
    FROM de, dat_calc, sh
  )
  SELECT jsonb_build_object(
    'theory', jsonb_build_object(
      'ok', k.theory_ok,
      'done', k.passed_papers,
      'total', k.total_papers,
      'percent', k.theory_pct,
      'mockPassed', k.theory_ok
    ),
    'dat', jsonb_build_object(
      'ok', (k.dat_km_ok AND k.dat_night_ok),
      'kmOk', k.dat_km_ok,
      'km', k.dat_km,
      'minKm', k.dat_min_km,
      'kmPercent', k.dat_km_pct,
      'nightOk', k.dat_night_ok,
      'nightHours', k.dat_night_hours,
      'minNightHours', k.dat_min_night_hours
    ),
    'saHinh', jsonb_build_object(
      'ok', k.sa_hinh_ok,
      'hours', k.sa_hinh_hours,
      'minHours', 2,
      'percent', k.sa_hinh_pct
    ),
    'tuition', jsonb_build_object('ok', (k.tuition > 0 AND k.debt = 0), 'debt', k.debt),
    'allMet', (k.theory_ok AND k.dat_km_ok AND k.dat_night_ok AND k.sa_hinh_ok)
  )
  FROM k
$function$;

REVOKE ALL ON FUNCTION public.kiem_tra_dieu_kien_enrollment(integer) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.dieu_kien_du_thi(x exam_registrations)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT public.kiem_tra_dieu_kien_enrollment(x."enrollmentId")
    || jsonb_build_object('teacherReady', x."teacherReadinessConfirmed")
$function$;

-- API cho Học viên đọc trực tiếp điều kiện dự thi của các khóa đang học
CREATE OR REPLACE FUNCTION public.hv_dieu_kien_thi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(
      jsonb_build_object(
        'enrollmentId', e.id,
        'status', e.status,
        'licenseClassCode', c."licenseClassCode",
        'transmission', c.transmission,
        'eligibility', public.kiem_tra_dieu_kien_enrollment(e.id)
      ) ORDER BY e.id DESC
    )
    FROM public.enrollments e
    JOIN public.student_profiles sp ON sp.id = e."studentId"
    JOIN public.registrations r ON r.id = e."registrationId"
    JOIN public.courses c ON c.id = r."courseId"
    WHERE sp."userId" = u
  ), '[]'::jsonb);
END $function$;

REVOKE ALL ON FUNCTION public.hv_dieu_kien_thi() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hv_dieu_kien_thi() TO authenticated;

-- 8. Lịch thi: Thi sát hạch cách Thi tốt nghiệp 2 tuần (14 ngày), chặn chưa đủ 100% 3 tiến độ, GV đề xuất - Admin duyệt & thông báo
-- Điều chỉnh dữ liệu kỳ thi hiện có để Thi sát hạch cách Thi tốt nghiệp đúng 2 tuần (01/01/2027 -> 15/01/2027)
UPDATE public.exam_sessions
SET "examDate" = DATE '2027-01-15',
    "tuitionDueDate" = DATE '2027-01-10',
    "updatedAt" = now()
WHERE id = 1 AND kind = 'LICENSING';

CREATE OR REPLACE FUNCTION public.kt_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  s public.exam_sessions;
  grad_exists boolean;
  has_any_grad boolean;
BEGIN
  IF p_id IS NOT NULL THEN
    SELECT * INTO s FROM public.exam_sessions WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;
  END IF;
  s.kind := coalesce((p->>'kind')::public."ExamKind", s.kind);
  s."licenseClassCode" := coalesce(p->>'licenseClassCode', s."licenseClassCode");
  s."examDate" := coalesce(left(p->>'examDate', 10)::date, s."examDate");
  s."tuitionDueDate" := coalesce(left(p->>'tuitionDueDate', 10)::date, s."tuitionDueDate");
  IF p ? 'location' THEN s.location := p->>'location'; END IF;
  IF p ? 'note' THEN s.note := p->>'note'; END IF;
  IF s.kind IS NULL OR s."examDate" IS NULL OR s."tuitionDueDate" IS NULL THEN
    PERFORM public.loi('Thiếu loại kỳ thi, ngày thi hoặc hạn đóng học phí');
  END IF;
  IF coalesce(s."licenseClassCode", '') NOT IN ('B', 'C1') THEN
    PERFORM public.loi('Chỉ có hạng B và C1');
  END IF;
  IF s."tuitionDueDate" > s."examDate" THEN
    PERFORM public.loi('Hạn đóng học phí phải trước ngày thi');
  END IF;
  IF length(s.location) > 300 OR length(s.note) > 1000 THEN
    PERFORM public.loi('Nội dung quá dài');
  END IF;

  -- Ràng buộc: Thi sát hạch phải cách Thi tốt nghiệp đúng 2 tuần (14 ngày)
  IF s.kind = 'LICENSING' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.exam_sessions g
      WHERE g.kind = 'GRADUATION' AND g."licenseClassCode" = s."licenseClassCode"
    ) INTO has_any_grad;
    IF NOT has_any_grad THEN
      PERFORM public.loi('Cần tạo kỳ Thi tốt nghiệp cho hạng này trước; Thi sát hạch phải cách Thi tốt nghiệp đúng 2 tuần (14 ngày)');
    END IF;
    SELECT EXISTS (
      SELECT 1 FROM public.exam_sessions g
      WHERE g.kind = 'GRADUATION'
        AND g."licenseClassCode" = s."licenseClassCode"
        AND s."examDate" = (g."examDate" + 14)
    ) INTO grad_exists;
    IF NOT grad_exists THEN
      PERFORM public.loi('Ngày Thi sát hạch phải cách ngày Thi tốt nghiệp cùng hạng đúng 2 tuần (14 ngày)');
    END IF;
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.exam_sessions (kind, "licenseClassCode", "examDate", "tuitionDueDate", location, note, "createdById")
    VALUES (s.kind, s."licenseClassCode", s."examDate", s."tuitionDueDate", nullif(btrim(s.location), ''), nullif(btrim(s.note), ''), me)
    RETURNING * INTO s;
    PERFORM public.ghi_nhat_ky('CREATE_EXAM_SESSION', 'ExamSession', s.id::text);
  ELSE
    UPDATE public.exam_sessions
    SET kind = s.kind, "licenseClassCode" = s."licenseClassCode", "examDate" = s."examDate",
        "tuitionDueDate" = s."tuitionDueDate", location = nullif(btrim(s.location), ''),
        note = nullif(btrim(s.note), ''), "updatedAt" = now()
    WHERE id = p_id RETURNING * INTO s;
    PERFORM public.ghi_nhat_ky('UPDATE_EXAM_SESSION', 'ExamSession', s.id::text);
  END IF;

  RETURN jsonb_build_object(
    'id', s.id, 'kind', s.kind, 'licenseClassCode', s."licenseClassCode",
    'examDate', to_char(s."examDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
    'tuitionDueDate', to_char(s."tuitionDueDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
    'location', s.location, 'note', s.note
  );
END $function$;

CREATE OR REPLACE FUNCTION public.kt_them(p_session integer, p_enrollment integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE s public.exam_sessions; h record; x public.exam_registrations; dk jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT * INTO s FROM public.exam_sessions WHERE id = p_session;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;
  SELECT e.status, r.id reg, r."feeSchedule" lich, r."installment2DueDate" han, c."licenseClassCode" code INTO h
    FROM public.enrollments e JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId" WHERE e.id = p_enrollment;
  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code <> s."licenseClassCode" THEN PERFORM public.loi('Học viên không đúng hạng của kỳ thi'); END IF;
  IF h.status::text NOT IN ('STUDYING', 'COMPLETED', 'EXAMINING') THEN PERFORM public.loi('Học viên không ở trạng thái được dự thi'); END IF;

  dk := public.kiem_tra_dieu_kien_enrollment(p_enrollment);
  IF NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên không thể sắp vào lịch thi.');
  END IF;

  IF h.han IS NULL AND cardinality(h.lich) >= 2 THEN UPDATE public.registrations SET "installment2DueDate" = s."tuitionDueDate" WHERE id = h.reg; END IF;
  BEGIN
    INSERT INTO public.exam_registrations ("sessionId", "enrollmentId", "eligibilitySnapshot")
    VALUES (p_session, p_enrollment, dk)
    RETURNING * INTO x;
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Học viên đã có trong kỳ thi này', '23505');
  END;
  PERFORM public.ghi_nhat_ky('ADD_EXAM_REGISTRATION', 'ExamRegistration', x.id::text, jsonb_build_object('sessionId', p_session, 'enrollmentId', p_enrollment));
  RETURN public.json_dang_ky_thi(x);
END $function$;

CREATE OR REPLACE FUNCTION public.kt_duyet(p_id integer, p_approve boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  x public.exam_registrations;
  s public.exam_sessions;
  dk jsonb;
  v_student_user_id int;
  v_kind_label text;
BEGIN
  IF p_approve IS NULL THEN PERFORM public.loi('Thiếu quyết định duyệt'); END IF;
  SELECT * INTO x FROM public.exam_registrations WHERE id = p_id FOR UPDATE;
  IF x.id IS NULL THEN PERFORM public.loi('Không có đăng ký dự thi này', 'P0002'); END IF;
  IF x.status <> 'PENDING' THEN PERFORM public.loi('Đăng ký không còn ở trạng thái chờ duyệt', '23505'); END IF;

  SELECT * INTO s FROM public.exam_sessions WHERE id = x."sessionId";
  dk := public.dieu_kien_du_thi(x);
  IF p_approve AND NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên chưa thể duyệt lịch thi');
  END IF;

  UPDATE public.exam_registrations
  SET status = (CASE WHEN p_approve THEN 'APPROVED' ELSE 'REJECTED' END)::public."ExamRegStatus",
      "eligibilitySnapshot" = dk, "approvedById" = me, "approvedAt" = now(), "updatedAt" = now()
  WHERE id = p_id RETURNING * INTO x;

  PERFORM public.ghi_nhat_ky(CASE WHEN p_approve THEN 'APPROVE_EXAM_REGISTRATION' ELSE 'REJECT_EXAM_REGISTRATION' END, 'ExamRegistration', p_id::text);

  -- Gửi thông báo tự động đến học viên
  SELECT sp."userId" INTO v_student_user_id
  FROM public.enrollments e JOIN public.student_profiles sp ON sp.id = e."studentId"
  WHERE e.id = x."enrollmentId";

  v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
  IF p_approve THEN
    PERFORM public.gui_thong_bao_he_thong(
      me,
      v_student_user_id,
      format('Lịch %s hạng %s đã được duyệt', lower(v_kind_label), s."licenseClassCode"),
      format('Admin đã duyệt lịch %s hạng %s cho bạn vào ngày %s%s. Vui lòng xem chi tiết tại mục Lịch thi.',
        v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'),
        CASE WHEN s.location IS NOT NULL THEN ' tại ' || s.location ELSE '' END)
    );
  ELSE
    PERFORM public.gui_thong_bao_he_thong(
      me,
      v_student_user_id,
      format('Đề xuất %s hạng %s không được duyệt', lower(v_kind_label), s."licenseClassCode"),
      format('Đề xuất lịch %s hạng %s ngày %s chưa được Admin duyệt. Vui lòng liên hệ giáo viên hoặc trung tâm để biết thêm chi tiết.',
        v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'))
    );
  END IF;

  RETURN public.json_dang_ky_thi(x);
END $function$;

-- Giáo viên xem danh sách kỳ thi & tình trạng đủ 3 điều kiện của các học viên mình phụ trách
CREATE OR REPLACE FUNCTION public.gv_ky_thi_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('TEACHER');
  RETURN jsonb_build_object(
    'sessions', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'kind', s.kind,
          'licenseClassCode', s."licenseClassCode",
          'examDate', to_char(s."examDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
          'tuitionDueDate', to_char(s."tuitionDueDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
          'location', s.location,
          'note', s.note
        ) ORDER BY s."examDate" ASC
      )
      FROM public.exam_sessions s
    ), '[]'::jsonb),
    'students', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'enrollmentId', e.id,
          'studentName', u.name,
          'studentEmail', u.email,
          'licenseClassCode', c."licenseClassCode",
          'transmission', c.transmission,
          'className', cl.name,
          'eligibility', public.kiem_tra_dieu_kien_enrollment(e.id),
          'registeredSessionIds', coalesce((
            SELECT jsonb_agg(er."sessionId")
            FROM public.exam_registrations er
            WHERE er."enrollmentId" = e.id AND er.status <> 'REJECTED'
          ), '[]'::jsonb)
        ) ORDER BY u.name ASC
      )
      FROM public.enrollments e
      JOIN public.student_profiles sp ON sp.id = e."studentId"
      JOIN public.users u ON u.id = sp."userId"
      JOIN public.registrations r ON r.id = e."registrationId"
      JOIN public.courses c ON c.id = r."courseId"
      LEFT JOIN public.classes cl ON cl.id = e."classId"
      WHERE public.la_giao_vien_cua(e.id)
        AND public.ho_so_da_kich_hoat(e."registrationId")
        AND e.status::text IN ('STUDYING', 'COMPLETED', 'EXAMINING')
    ), '[]'::jsonb)
  );
END $function$;

REVOKE ALL ON FUNCTION public.gv_ky_thi_danh_sach() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.gv_ky_thi_danh_sach() TO authenticated;

-- Giáo viên đề xuất lịch thi cho học viên ĐỦ 100% cả 3 điều kiện
CREATE OR REPLACE FUNCTION public.gv_de_xuat_lich_thi(p_session integer, p_enrollment integer, p_comment text DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  s public.exam_sessions;
  h record;
  x public.exam_registrations;
  dk jsonb;
  admin_rec record;
  v_kind_label text;
BEGIN
  IF length(coalesce(p_comment, '')) > 1000 THEN PERFORM public.loi('Nhận xét tối đa 1000 ký tự'); END IF;
  IF NOT coalesce(public.la_giao_vien_cua(p_enrollment), false) THEN
    PERFORM public.loi('Bạn chỉ được đề xuất lịch thi cho học viên mình phụ trách', '42501');
  END IF;

  SELECT * INTO s FROM public.exam_sessions WHERE id = p_session;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;

  SELECT e.status, r.id reg, r."feeSchedule" lich, r."installment2DueDate" han, c."licenseClassCode" code, u.name student_name
  INTO h
  FROM public.enrollments e
  JOIN public.student_profiles sp ON sp.id = e."studentId"
  JOIN public.users u ON u.id = sp."userId"
  JOIN public.registrations r ON r.id = e."registrationId"
  JOIN public.courses c ON c.id = r."courseId"
  WHERE e.id = p_enrollment;

  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code <> s."licenseClassCode" THEN PERFORM public.loi('Học viên không đúng hạng của kỳ thi'); END IF;
  IF h.status::text NOT IN ('STUDYING', 'COMPLETED', 'EXAMINING') THEN PERFORM public.loi('Học viên không ở trạng thái được dự thi'); END IF;

  dk := public.kiem_tra_dieu_kien_enrollment(p_enrollment);
  IF NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên không được sắp vào lịch thi. Học viên phải tiếp tục ôn tập.');
  END IF;

  IF h.han IS NULL AND cardinality(h.lich) >= 2 THEN
    UPDATE public.registrations SET "installment2DueDate" = s."tuitionDueDate" WHERE id = h.reg;
  END IF;

  BEGIN
    INSERT INTO public.exam_registrations (
      "sessionId", "enrollmentId", status, "teacherReadinessConfirmed",
      "teacherComment", "teacherConfirmedById", "teacherConfirmedAt", "eligibilitySnapshot"
    )
    VALUES (
      p_session, p_enrollment, 'PENDING'::public."ExamRegStatus", true,
      nullif(btrim(p_comment), ''), me, now(), dk
    )
    RETURNING * INTO x;
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Học viên đã được đề xuất vào kỳ thi này', '23505');
  END;

  PERFORM public.ghi_nhat_ky('PROPOSE_EXAM_REGISTRATION', 'ExamRegistration', x.id::text, jsonb_build_object('sessionId', p_session, 'enrollmentId', p_enrollment));

  v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
  FOR admin_rec IN SELECT id FROM public.users WHERE role = 'ADMIN' AND "isActive" LOOP
    PERFORM public.gui_thong_bao_he_thong(
      me,
      admin_rec.id,
      format('Đề xuất lịch thi mới: %s', h.student_name),
      format('Giáo viên đã đề xuất học viên %s (đủ 100%% 3 điều kiện) vào kỳ %s hạng %s ngày %s. Vui lòng vào Lịch thi & Kỳ thi để duyệt.',
        h.student_name, v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'))
    );
  END LOOP;

  RETURN public.json_dang_ky_thi(x);
END $function$;

REVOKE ALL ON FUNCTION public.gv_de_xuat_lich_thi(integer, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.gv_de_xuat_lich_thi(integer, integer, text) TO authenticated;

-- 9. Luồng Đăng ký chạy thêm giờ sa hình: gửi thông báo tự động khi gửi đơn, khi Admin duyệt (cập nhật Lịch học) và khi Admin không duyệt
CREATE OR REPLACE FUNCTION public.tap_them_dat(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_da_kich_hoat();
  b public.extra_practice_bookings;
  h record;
  gia text;
  admin_rec record;
BEGIN
  b."startsAt" := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
  b.hours := (p->>'hours')::int;
  IF b."startsAt" IS NULL OR b."startsAt" <= (now() AT TIME ZONE 'UTC') THEN PERFORM public.loi('Chỉ đặt được giờ trong tương lai'); END IF;
  IF b.hours IS NULL OR b.hours NOT BETWEEN 1 AND 4 THEN PERFORM public.loi('Số giờ từ 1 đến 4'); END IF;
  IF length(p->>'note') > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;
  SELECT e.id, e.status, c."licenseClassCode" code, c.transmission, u.name student_name
  INTO h
  FROM public.enrollments e
  JOIN public.student_profiles s ON s.id = e."studentId"
  JOIN public.users u ON u.id = s."userId"
  JOIN public.registrations r ON r.id = e."registrationId"
  JOIN public.courses c ON c.id = r."courseId"
  WHERE e.id = (p->>'enrollmentId')::int AND s."userId" = me;

  IF h.id IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  IF h.status <> 'STUDYING' THEN PERFORM public.loi('Chỉ đặt khi đang học'); END IF;

  SELECT value INTO gia
  FROM public.settings
  WHERE key IN ('extra_practice_fee_' || lower(h.code), 'extra_practice_fee')
  ORDER BY CASE WHEN key = 'extra_practice_fee_' || lower(h.code) THEN 0 ELSE 1 END
  LIMIT 1;
  IF gia IS NULL OR gia !~ '^[1-9][0-9]*$' THEN PERFORM public.loi('Trung tâm chưa cấu hình giá giờ tập thêm', '55000'); END IF;

  b."vehicleId" := (p->>'vehicleId')::int;
  IF b."vehicleId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.vehicles v WHERE v.id = b."vehicleId" AND v."isActive" AND v."licenseClassCode" = h.code AND v.transmission = h.transmission) THEN
    PERFORM public.loi('Xe không tồn tại, đã ngừng sử dụng hoặc không đúng hạng, loại số');
  END IF;

  INSERT INTO public.extra_practice_bookings ("enrollmentId", "startsAt", "endsAt", hours, "hourlyRate", amount, "vehicleId", "studentNote")
  VALUES (h.id, b."startsAt", b."startsAt" + make_interval(hours => b.hours), b.hours, gia::int, gia::int * b.hours, b."vehicleId", nullif(btrim(p->>'note'), ''))
  RETURNING * INTO b;

  PERFORM public.ghi_nhat_ky('CREATE_EXTRA_BOOKING', 'ExtraPracticeBooking', b.id::text, jsonb_build_object('hours', b.hours, 'amount', b.amount));

  FOR admin_rec IN SELECT id FROM public.users WHERE role = 'ADMIN' AND "isActive" LOOP
    PERFORM public.gui_thong_bao_he_thong(
      me,
      admin_rec.id,
      format('Đơn đăng ký giờ sa hình thêm: %s', h.student_name),
      format('Học viên %s (Hạng %s) đăng ký tập thêm %s giờ sa hình, tổng tiền %sđ vào lúc %s. Vui lòng duyệt trong mục Lịch thực hành.',
        h.student_name, h.code, b.hours, to_char(b.amount, 'FM999,999,999'),
        to_char(b."startsAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI'))
    );
  END LOOP;

  RETURN public.json_dat_them(b);
END $function$;

CREATE OR REPLACE FUNCTION public.tap_them_duyet(p_id integer, p_status text, p_vehicle integer, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  b public.extra_practice_bookings;
  e public.enrollments;
  l public.practice_schedules;
  fee int;
  v_student_user_id int;
  v_time_label text;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('APPROVED', 'REJECTED') THEN PERFORM public.loi('Chỉ duyệt hoặc từ chối'); END IF;
  SELECT * INTO b FROM public.extra_practice_bookings WHERE id = p_id FOR UPDATE;
  IF b.id IS NULL THEN PERFORM public.loi('Không có đơn này', 'P0002'); END IF;
  IF b.status <> 'PENDING' THEN PERFORM public.loi('Đơn không còn ở trạng thái chờ duyệt', '23505'); END IF;

  SELECT * INTO e FROM public.enrollments WHERE id = b."enrollmentId";
  SELECT sp."userId" INTO v_student_user_id FROM public.student_profiles sp WHERE sp.id = e."studentId";
  v_time_label := to_char(b."startsAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI');

  IF p_status = 'REJECTED' THEN
    UPDATE public.extra_practice_bookings
    SET status = 'REJECTED', "reviewedById" = me, "reviewedAt" = now(),
        "reviewNote" = nullif(btrim(p_note), ''), "updatedAt" = now()
    WHERE id = p_id;
    PERFORM public.ghi_nhat_ky('REJECT_EXTRA_BOOKING', 'ExtraPracticeBooking', p_id::text);

    PERFORM public.gui_thong_bao_he_thong(
      me,
      v_student_user_id,
      'Đăng ký chạy thêm giờ sa hình không được duyệt',
      format('Yêu cầu đăng ký tập thêm %s giờ sa hình (%sđ) lúc %s không được Admin duyệt%s.',
        b.hours, to_char(b.amount, 'FM999,999,999'), v_time_label,
        CASE WHEN nullif(btrim(p_note), '') IS NOT NULL THEN '. Lý do: ' || btrim(p_note) ELSE '' END)
    );
    RETURN jsonb_build_object('id', p_id, 'status', p_status, 'teacherBusyWarnings', '[]'::jsonb);
  END IF;

  IF e.status <> 'STUDYING' THEN PERFORM public.loi('Học viên không còn ở trạng thái đang học'); END IF;
  l."enrollmentId" := e.id;
  SELECT "teacherId" INTO l."teacherId" FROM public.teacher_assignments WHERE "enrollmentId" = e.id AND "endedAt" IS NULL;
  IF l."teacherId" IS NULL THEN PERFORM public.loi('Học viên chưa có giáo viên phụ trách'); END IF;
  l."vehicleId" := coalesce(p_vehicle, b."vehicleId");
  l."startsAt" := b."startsAt";
  l."endsAt" := b."endsAt";
  PERFORM public.kiem_lich_thuc_hanh(l);

  INSERT INTO public.practice_schedules ("enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, "createdById")
  VALUES (e.id, l."teacherId", l."vehicleId", l."startsAt", l."endsAt", format('Tập sa hình thêm (%s giờ)', b.hours), me)
  RETURNING id INTO l.id;

  INSERT INTO public.incidental_fees ("registrationId", type, amount, description, "createdById")
  VALUES (e."registrationId", 'EXTRA_PRACTICE', b.amount, format('Tập sa hình thêm %s giờ', b.hours), me)
  RETURNING id INTO fee;

  UPDATE public.extra_practice_bookings
  SET status = 'APPROVED', "teacherId" = l."teacherId", "vehicleId" = l."vehicleId",
      "scheduleId" = l.id, "feeId" = fee, "reviewedById" = me, "reviewedAt" = now(),
      "reviewNote" = nullif(btrim(p_note), ''), "updatedAt" = now()
  WHERE id = p_id;

  PERFORM public.ghi_nhat_ky('APPROVE_EXTRA_BOOKING', 'ExtraPracticeBooking', p_id::text, jsonb_build_object('scheduleId', l.id, 'feeId', fee));

  PERFORM public.gui_thong_bao_he_thong(
    me,
    v_student_user_id,
    'Đăng ký chạy thêm giờ sa hình đã được duyệt',
    format('Yêu cầu tập thêm %s giờ sa hình (%sđ) vào lúc %s đã được Admin duyệt và tự động cập nhật vào Lịch học của bạn.',
      b.hours, to_char(b.amount, 'FM999,999,999'), v_time_label)
  );

  RETURN jsonb_build_object(
    'id', p_id, 'status', 'APPROVED', 'scheduleId', l.id, 'feeId', fee,
    'teacherBusyWarnings', public.giao_vien_ban(l."teacherId", b."startsAt", b."endsAt")
  );
END $function$;

-- 10. Cập nhật gv_tom_tat_hoc_vien để phản ánh tiến độ lý thuyết theo 20 bộ đề ĐẠT (làm trượt không tính)
CREATE OR REPLACE FUNCTION public.gv_tom_tat_hoc_vien(e enrollments)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH code_cte AS (
    SELECT c."licenseClassCode" AS code
    FROM public.registrations r JOIN public.courses c ON c.id = r."courseId"
    WHERE r.id = e."registrationId"
  ),
  mo AS (
    SELECT m.id, m.title, m."order", count(l.id) AS total, count(p."lessonId") AS done
    FROM public.lessons l JOIN public.learning_modules m ON m.id = l."moduleId"
    LEFT JOIN public.student_lesson_progress p ON p."lessonId" = l.id AND p."enrollmentId" = e.id AND p."completedAt" IS NOT NULL
    WHERE l."isPublished" AND m."isPublished"
      AND (m."licenseClassCode" IS NULL OR m."licenseClassCode" = (SELECT code FROM code_cte))
    GROUP BY m.id, m.title, m."order"
  ),
  de AS (
    SELECT
      coalesce((
        SELECT count(*)::int FROM public.exam_papers ep JOIN public.exam_configs ec ON ec.id = ep."examConfigId"
        WHERE ec."licenseClassCode" = (SELECT code FROM code_cte) AND ep."isActive"
      ), 20) AS total,
      coalesce((
        SELECT count(DISTINCT a."paperId")::int
        FROM public.exam_attempts a
        JOIN public.exam_papers ep ON ep.id = a."paperId"
        JOIN public.exam_configs ec ON ec.id = ep."examConfigId"
        WHERE a."enrollmentId" = e.id AND a."submittedAt" IS NOT NULL AND a.passed = true
          AND ec."licenseClassCode" = (SELECT code FROM code_cte) AND ep."isActive"
      ), 0) AS passed_papers
  ),
  luot AS (SELECT a AS a, a.passed, a."submittedAt" FROM public.exam_attempts a WHERE a."enrollmentId" = e.id AND a."submittedAt" IS NOT NULL)
  SELECT jsonb_build_object(
    'id', e.id, 'status', e.status, 'enrolledAt', public.iso(e."enrolledAt"),
    'student', (SELECT jsonb_build_object('user', jsonb_build_object('name', u.name, 'email', u.email)) FROM public.student_profiles s JOIN public.users u ON u.id = s."userId" WHERE s.id = e."studentId"),
    'class', (SELECT jsonb_build_object('code', c.code, 'name', c.name, 'licenseClassCode', c."licenseClassCode") FROM public.classes c WHERE c.id = e."classId"),
    'registration', public.json_khoa_cua_ho_so(e."registrationId"),
    'assignedSince', (SELECT public.iso(a."startedAt") FROM public.teacher_assignments a WHERE a."enrollmentId" = e.id AND a."endedAt" IS NULL),
    'theory', (SELECT jsonb_build_object('done', de.passed_papers, 'total', de.total) FROM de),
    'modules', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'title', title, 'done', done, 'total', total) ORDER BY "order", id) FROM mo), '[]'),
    'exams', jsonb_build_object(
      'count', (SELECT count(*) FROM luot),
      'passed', (SELECT count(*) FROM luot WHERE passed),
      'last', (SELECT public.thi_dong_luot(a) FROM luot ORDER BY "submittedAt" DESC LIMIT 1)
    ),
    'attempts', coalesce((SELECT jsonb_agg(public.thi_dong_luot(a) ORDER BY "submittedAt" DESC) FROM luot), '[]')
  )
$function$;
