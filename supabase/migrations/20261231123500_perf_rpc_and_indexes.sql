-- ============================================================================
-- Tối ưu tốc độ các RPC chậm nhất & xóa index trùng lặp (S-PERF)
-- KHÔNG thay đổi chữ ký hàm hay cấu trúc JSON trả về.
-- Lưu ý: Theo CLAUDE.md, file này chỉ được tạo cục bộ; hỏi người dùng trước
-- khi chạy migration lên Supabase cloud.
-- ============================================================================

-- 1. dat_tien_do_cua: gom 1 lượt quét phien_chay_dat bằng FILTER thay vì 4-row VALUES LEFT JOIN
CREATE OR REPLACE FUNCTION public.dat_tien_do_cua(e public.ghi_danh)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH req AS (
    SELECT q.*
    FROM public.dinh_muc_dat q
    JOIN public.khoa_hoc c ON c."licenseClassCode" = q."licenseClassCode" AND c.transmission = q.transmission
    JOIN public.ho_so_dang_ky r ON r."courseId" = c.id
    WHERE r.id = e."registrationId"
  ),
  agg AS (
    SELECT
      count(*) FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'VERIFIED') AS sv_cnt,
      coalesce(sum(s."distanceMeters") FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'VERIFIED'), 0) AS sv_dist,
      coalesce(sum(s."durationSeconds") FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'VERIFIED'), 0) AS sv_dur,
      coalesce(sum(s."nightSeconds") FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'VERIFIED'), 0) AS sv_night,
      count(*) FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'VERIFIED' AND s."nightSeconds" IS NULL) AS sv_nu,

      count(*) FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'UNVERIFIED') AS su_cnt,
      coalesce(sum(s."distanceMeters") FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'UNVERIFIED'), 0) AS su_dist,
      coalesce(sum(s."durationSeconds") FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'UNVERIFIED'), 0) AS su_dur,
      coalesce(sum(s."nightSeconds") FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'UNVERIFIED'), 0) AS su_night,
      count(*) FILTER (WHERE s.source <> 'MANUAL' AND s.verification = 'UNVERIFIED' AND s."nightSeconds" IS NULL) AS su_nu,

      count(*) FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'VERIFIED') AS mv_cnt,
      coalesce(sum(s."distanceMeters") FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'VERIFIED'), 0) AS mv_dist,
      coalesce(sum(s."durationSeconds") FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'VERIFIED'), 0) AS mv_dur,
      coalesce(sum(s."nightSeconds") FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'VERIFIED'), 0) AS mv_night,
      count(*) FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'VERIFIED' AND s."nightSeconds" IS NULL) AS mv_nu,

      count(*) FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'UNVERIFIED') AS mu_cnt,
      coalesce(sum(s."distanceMeters") FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'UNVERIFIED'), 0) AS mu_dist,
      coalesce(sum(s."durationSeconds") FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'UNVERIFIED'), 0) AS mu_dur,
      coalesce(sum(s."nightSeconds") FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'UNVERIFIED'), 0) AS mu_night,
      count(*) FILTER (WHERE s.source = 'MANUAL' AND s.verification = 'UNVERIFIED' AND s."nightSeconds" IS NULL) AS mu_nu
    FROM public.phien_chay_dat s
    WHERE s."enrollmentId" = e.id
  ),
  c AS (
    SELECT
      (sv_dist + mv_dist)::numeric / 1000 AS km,
      (sv_dur + mv_dur)::numeric / 3600 AS hours,
      round(((sv_night + mv_night)::numeric / 3600.0), 1)::float8 AS night_hours,
      CASE
        WHEN NOT coalesce((SELECT "requiresNight" FROM req), false) THEN NULL
        WHEN (sv_night + mv_night) >= 7200 THEN 'DONE'
        WHEN (sv_cnt + mv_cnt) = 0 THEN 'NO_DATA'
        ELSE 'MISSING'
      END AS night,
      agg.*
    FROM agg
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
    'totals', jsonb_build_object(
      'syncedVerified', jsonb_build_object('sessions', c.sv_cnt, 'distanceMeters', c.sv_dist, 'durationSeconds', c.sv_dur, 'nightSeconds', c.sv_night, 'nightUnknown', c.sv_nu),
      'syncedUnverified', jsonb_build_object('sessions', c.su_cnt, 'distanceMeters', c.su_dist, 'durationSeconds', c.su_dur, 'nightSeconds', c.su_night, 'nightUnknown', c.su_nu),
      'manualVerified', jsonb_build_object('sessions', c.mv_cnt, 'distanceMeters', c.mv_dist, 'durationSeconds', c.mv_dur, 'nightSeconds', c.mv_night, 'nightUnknown', c.mv_nu),
      'manualUnverified', jsonb_build_object('sessions', c.mu_cnt, 'distanceMeters', c.mu_dist, 'durationSeconds', c.mu_dur, 'nightSeconds', c.mu_night, 'nightUnknown', c.mu_nu)
    )
  )
  FROM c
$function$;

-- 2. kiem_tra_dieu_kien_enrollment: bỏ gọi thanh_toan_tom_tat() (vốn dựng cả mảng payments JSON),
--    tính thẳng total/paid/debt bằng SQL tập hợp.
CREATE OR REPLACE FUNCTION public.kiem_tra_dieu_kien_enrollment(p_enrollment integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH e AS (
    SELECT en.*, c."licenseClassCode" AS code, c.transmission, r."feeSchedule", r."courseId"
    FROM public.ghi_danh en
    JOIN public.ho_so_dang_ky r ON r.id = en."registrationId"
    JOIN public.khoa_hoc c ON c.id = r."courseId"
    WHERE en.id = p_enrollment
  ),
  de AS (
    SELECT
      coalesce((
        SELECT count(*)::int
        FROM public.bo_de_thi ep
        JOIN public.cau_hinh_de_thi ec ON ec.id = ep."examConfigId"
        WHERE ec."licenseClassCode" = e.code AND ep."isActive"
      ), 20) AS total_papers,
      coalesce((
        SELECT count(DISTINCT a."paperId")::int
        FROM public.luot_thi_thu a
        JOIN public.bo_de_thi ep ON ep.id = a."paperId"
        JOIN public.cau_hinh_de_thi ec ON ec.id = ep."examConfigId"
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
    FROM public.ghi_danh en
    WHERE en.id = p_enrollment
  ),
  sh AS (
    SELECT round((
      coalesce((
        SELECT sum(extract(epoch FROM (ps."endedAt" - ps."startedAt")) / 3600.0)
        FROM public.buoi_thuc_hanh ps
        JOIN public.lich_thuc_hanh sch ON sch.id = ps."scheduleId"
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
        FROM public.dang_ky_tap_them b
        WHERE b."enrollmentId" = p_enrollment
          AND b.status = 'APPROVED'
          AND NOT EXISTS (
            SELECT 1
            FROM public.buoi_thuc_hanh ps
            WHERE ps."scheduleId" = b."scheduleId"
              AND ps.attendance = 'PRESENT'
              AND ps."endedAt" > ps."startedAt"
          )
      ), 0)
    )::numeric, 1)::float8 AS sa_hinh_hours
  ),
  t AS (
    SELECT
      coalesce(
        CASE WHEN cardinality(e."feeSchedule") > 0
          THEN (SELECT sum(x)::int FROM unnest(e."feeSchedule") x)
          ELSE (SELECT sum(f.amount)::int FROM public.dot_dong_hoc_phi f WHERE f."courseId" = e."courseId")
        END, 0
      ) AS tuition,
      coalesce((
        SELECT sum(p.amount)::int
        FROM public.giao_dich_thanh_toan p
        WHERE p."registrationId" = e."registrationId" AND p.status = 'PAID'
      ), 0) AS paid
    FROM e
  ),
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
      greatest(0, t.tuition - t.paid) AS debt,
      t.tuition
    FROM de, dat_calc, sh, t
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

-- 3. json_dk_lich_day: chỉ tính phần dat hoặc saHinh cần thiết thay vì gọi cả kiem_tra_dieu_kien_enrollment
CREATE OR REPLACE FUNCTION public.json_dk_lich_day(r public.teaching_schedule_requests)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
          SELECT jsonb_build_object(
            'ok', (
              coalesce((dj->'requirement'->>'minKm')::float8, 0) > 0
              AND coalesce((dj->'counted'->>'km')::float8, 0) >= coalesce((dj->'requirement'->>'minKm')::float8, 0)
              AND coalesce((dj->'counted'->>'nightHours')::float8, 0) >= 2
            ),
            'kmOk', (
              coalesce((dj->'requirement'->>'minKm')::float8, 0) > 0
              AND coalesce((dj->'counted'->>'km')::float8, 0) >= coalesce((dj->'requirement'->>'minKm')::float8, 0)
            ),
            'km', coalesce((dj->'counted'->>'km')::float8, 0),
            'minKm', coalesce((dj->'requirement'->>'minKm')::float8, 0),
            'kmPercent', coalesce((dj->'counted'->>'kmPercent')::int, 0),
            'nightOk', (coalesce((dj->'counted'->>'nightHours')::float8, 0) >= 2),
            'nightHours', coalesce((dj->'counted'->>'nightHours')::float8, 0),
            'minNightHours', coalesce((dj->'counted'->>'minNightHours')::float8, 2)
          )
          FROM (SELECT public.dat_tien_do_cua(e) AS dj) d
        ) ELSE NULL END,
        'saHinhSummary', CASE WHEN r."sessionType" = 'SA_HINH' THEN (
          SELECT jsonb_build_object(
            'ok', (hrs >= 2),
            'hours', hrs,
            'minHours', 2,
            'percent', least(100, round(hrs * 100.0 / 2.0)::int)
          )
          FROM (
            SELECT round((
              coalesce((
                SELECT sum(extract(epoch FROM (ps."endedAt" - ps."startedAt")) / 3600.0)
                FROM public.buoi_thuc_hanh ps
                JOIN public.lich_thuc_hanh sch ON sch.id = ps."scheduleId"
                WHERE sch."enrollmentId" = e.id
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
                FROM public.dang_ky_tap_them b
                WHERE b."enrollmentId" = e.id
                  AND b.status = 'APPROVED'
                  AND NOT EXISTS (
                    SELECT 1
                    FROM public.buoi_thuc_hanh ps
                    WHERE ps."scheduleId" = b."scheduleId"
                      AND ps.attendance = 'PRESENT'
                      AND ps."endedAt" > ps."startedAt"
                  )
              ), 0)
            )::numeric, 1)::float8 AS hrs
          ) sh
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
$function$;

-- 4. bc_tong_quan: thay vòng lặp 179 lần gọi thanh_toan_tom_tat(id) bằng 1 truy vấn tập hợp duy nhất
CREATE OR REPLACE FUNCTION public.bc_tong_quan()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  vai text := public.auth_role();
  dau timestamp := public.dau_thang(1);
  ts jsonb;
  tc jsonb;
  dt jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'CONSULTANT', 'ACCOUNTANT');
  IF vai <> 'ACCOUNTANT' THEN
    ts := jsonb_build_object(
      'byStatus', coalesce((SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*) n FROM public.ho_so_dang_ky GROUP BY 1) x), '{}'),
      'newThisMonth', (SELECT count(*) FROM public.ho_so_dang_ky WHERE "createdAt" >= dau),
      'openConsultations', (SELECT count(*) FROM public.yeu_cau_tu_van WHERE NOT handled)
    );
  END IF;
  IF vai <> 'CONSULTANT' THEN
    WITH course_totals AS (
      SELECT "courseId", sum(amount)::int AS total
      FROM public.dot_dong_hoc_phi
      GROUP BY "courseId"
    ),
    paid_totals AS (
      SELECT "registrationId", sum(amount)::int AS paid
      FROM public.giao_dich_thanh_toan
      WHERE status = 'PAID'
      GROUP BY "registrationId"
    ),
    debts AS (
      SELECT greatest(0, coalesce(
        CASE WHEN cardinality(r."feeSchedule") > 0
          THEN (SELECT sum(x)::int FROM unnest(r."feeSchedule") x)
          ELSE ct.total
        END, 0
      ) - coalesce(pt.paid, 0)) AS d
      FROM public.ho_so_dang_ky r
      LEFT JOIN course_totals ct ON ct."courseId" = r."courseId"
      LEFT JOIN paid_totals pt ON pt."registrationId" = r.id
      WHERE r.status NOT IN ('CANCELLED', 'REJECTED')
    )
    SELECT jsonb_build_object(
      'revenueThisMonth', coalesce((SELECT jsonb_object_agg(channel, s) FROM (SELECT channel, sum(amount) s FROM public.giao_dich_thanh_toan WHERE status = 'PAID' AND "paidAt" >= dau GROUP BY 1) x), '{}'),
      'pendingPayos', (SELECT count(*) FROM public.giao_dich_thanh_toan WHERE status = 'PENDING' AND channel = 'PAYOS'),
      'debt', coalesce(sum(d), 0),
      'debtors', count(*) FILTER (WHERE d > 0)
    )
    INTO tc
    FROM debts;
  END IF;
  IF vai = 'ADMIN' THEN
    dt := jsonb_build_object(
      'students', (SELECT count(*) FROM public.ghi_danh WHERE status = 'STUDYING'),
      'teachers', (SELECT count(*) FROM public.nguoi_dung WHERE role = 'TEACHER' AND "isActive"),
      'practiceThisMonth', (SELECT count(*) FROM public.buoi_thuc_hanh WHERE "createdAt" >= dau),
      'datUnverified', (SELECT count(*) FROM public.phien_chay_dat WHERE verification = 'UNVERIFIED')
    );
  END IF;
  RETURN jsonb_build_object('admissions', ts, 'finance', tc, 'training', dt);
END $function$;

-- 5. Xóa 3 index trùng lặp / dư thừa được Supabase Performance Advisor phát hiện
DROP INDEX IF EXISTS public.teaching_schedule_requests_class_idx;
DROP INDEX IF EXISTS public.exam_registrations_enrollmentId_idx;
DROP INDEX IF EXISTS public.phien_chay_dat_enrollment_idx;
