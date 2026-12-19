-- Đồng nhất làm tròn % tiến độ lý thuyết giữa /student/dashboard (Math.round) và /admin/exam-sessions/[id] (BR17)
CREATE OR REPLACE FUNCTION public.dieu_kien_du_thi(x public.exam_registrations) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH e AS (SELECT en.*, c."licenseClassCode" code FROM public.enrollments en JOIN public.registrations r ON r.id = en."registrationId" JOIN public.courses c ON c.id = r."courseId" WHERE en.id = x."enrollmentId"),
  bai AS (
    SELECT count(l.id)::int total, count(p."lessonId")::int done
    FROM e JOIN public.lessons l ON l."isPublished"
    JOIN public.learning_modules m ON m.id = l."moduleId" AND m."isPublished" AND (m."licenseClassCode" IS NULL OR m."licenseClassCode" = e.code)
    LEFT JOIN public.student_lesson_progress p ON p."lessonId" = l.id AND p."enrollmentId" = e.id AND p."completedAt" IS NOT NULL),
  t AS (SELECT public.thanh_toan_tom_tat(e."registrationId") tt FROM e),
  k AS (
    SELECT bai.total, bai.done, CASE WHEN bai.total > 0 THEN round(bai.done * 100.0 / bai.total)::int ELSE 0 END pct,
      EXISTS (SELECT 1 FROM public.exam_attempts a WHERE a."enrollmentId" = x."enrollmentId" AND a.passed) mock,
      (SELECT coalesce((public.dat_tien_do_cua(en)->'counted'->>'done')::boolean, false) FROM public.enrollments en WHERE en.id = x."enrollmentId") dat,
      coalesce(x."simulationScore" >= 5, false) sim,
      coalesce((SELECT (tt->>'debt')::int FROM t), 0) debt,
      coalesce((SELECT sum((i->>'amount')::int) FROM t, jsonb_array_elements(t.tt->'items') i), 0) tuition
    FROM bai),
  c AS (SELECT k.*, (total > 0 AND pct >= 70 AND mock) theory_ok, (tuition > 0 AND debt = 0) fee_ok FROM k)
  SELECT jsonb_build_object(
    'theory', jsonb_build_object('ok', theory_ok, 'done', done, 'total', total, 'percent', pct, 'mockPassed', mock),
    'dat', jsonb_build_object('ok', dat),
    'simulation', jsonb_build_object('ok', sim, 'score', x."simulationScore"::float8),
    'tuition', jsonb_build_object('ok', fee_ok, 'debt', debt),
    'teacherReady', x."teacherReadinessConfirmed",
    'allMet', theory_ok AND dat AND sim AND fee_ok AND x."teacherReadinessConfirmed")
  FROM c
$$;
