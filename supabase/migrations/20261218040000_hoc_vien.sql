-- Mốc B: cổng học viên (tổng quan, lý thuyết, bài học). BR04: mở bài không tính; BR14: học viên tự bấm "Đã học xong"; BR27: chưa đủ Đợt 1 thì khóa.

-- Bài đã công bố của hạng (chương dùng chung licenseClassCode null hoặc đúng hạng)
CREATE FUNCTION public.hv_danh_muc(p_code text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title,
    'lessons', (SELECT jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title) ORDER BY l."order", l.id) FROM public.lessons l WHERE l."moduleId" = m.id AND l."isPublished")) ORDER BY m."order", m.id), '[]'::jsonb)
  FROM public.learning_modules m WHERE m."isPublished" AND (m."licenseClassCode" IS NULL OR m."licenseClassCode" = p_code) AND EXISTS (SELECT 1 FROM public.lessons l WHERE l."moduleId" = m.id AND l."isPublished")
$$;
REVOKE EXECUTE ON FUNCTION public.hv_danh_muc(text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.hv_tong_quan() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'status', e.status, 'enrolledAt', public.iso(e."enrolledAt"),
      'class', (SELECT jsonb_build_object('code', k.code, 'name', k.name, 'startDate', to_char(k."startDate", 'YYYY-MM-DD"T00:00:00.000Z"'), 'endDate', to_char(k."endDate", 'YYYY-MM-DD"T00:00:00.000Z"')) FROM public.classes k WHERE k.id = e."classId"),
      'registration', jsonb_build_object('course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission)),
      'teacher', (SELECT gv.name FROM public.teacher_assignments a JOIN public.teacher_profiles tp ON tp.id = a."teacherId" JOIN public.users gv ON gv.id = tp."userId" WHERE a."enrollmentId" = e.id AND a."endedAt" IS NULL LIMIT 1),
      'nextSchedule', (SELECT jsonb_build_object('id', s.id, 'startsAt', public.iso(s."startsAt"), 'endsAt', public.iso(s."endsAt"), 'content', s.content, 'status', s.status,
            'teacher', jsonb_build_object('user', jsonb_build_object('name', (SELECT gv.name FROM public.teacher_profiles tp JOIN public.users gv ON gv.id = tp."userId" WHERE tp.id = s."teacherId"))),
            'vehicle', (SELECT jsonb_build_object('plate', v.plate) FROM public.vehicles v WHERE v.id = s."vehicleId"))
          FROM public.practice_schedules s WHERE s."enrollmentId" = e.id AND s.status <> 'CANCELLED' AND s."endsAt" >= (now() AT TIME ZONE 'UTC') ORDER BY s."startsAt" LIMIT 1),
      'theory', jsonb_build_object(
        'done', (SELECT count(*) FROM public.student_lesson_progress p JOIN public.lessons l ON l.id = p."lessonId" JOIN public.learning_modules m ON m.id = l."moduleId" WHERE p."enrollmentId" = e.id AND p."completedAt" IS NOT NULL AND l."isPublished" AND m."isPublished"),
        'total', (SELECT coalesce(sum(jsonb_array_length(x -> 'lessons')), 0) FROM jsonb_array_elements(public.hv_danh_muc(c."licenseClassCode")) x)),
      'practice', jsonb_build_object(
        'sessions', (SELECT count(*) FROM public.practice_sessions ps JOIN public.practice_schedules s ON s.id = ps."scheduleId" WHERE s."enrollmentId" = e.id AND ps.attendance = 'PRESENT'),
        'minutes', (SELECT coalesce(sum(round(extract(epoch FROM ps."endedAt" - ps."startedAt") / 60)), 0) FROM public.practice_sessions ps JOIN public.practice_schedules s ON s.id = ps."scheduleId" WHERE s."enrollmentId" = e.id AND ps.attendance = 'PRESENT' AND ps."startedAt" IS NOT NULL AND ps."endedAt" IS NOT NULL))
    ) ORDER BY e.id DESC)
    FROM public.enrollments e JOIN public.student_profiles sp ON sp.id = e."studentId" JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId" WHERE sp."userId" = u), '[]'::jsonb);
END $$;

CREATE FUNCTION public.hv_ly_thuyet() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('enrollmentId', e.id, 'licenseClassCode', c."licenseClassCode",
      'modules', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', m ->> 'id', 'title', m ->> 'title') || jsonb_build_object('id', (m ->> 'id')::int,
          'lessons', (SELECT coalesce(jsonb_agg(l || jsonb_build_object('done', EXISTS (SELECT 1 FROM public.student_lesson_progress p WHERE p."enrollmentId" = e.id AND p."lessonId" = (l ->> 'id')::int AND p."completedAt" IS NOT NULL))), '[]'::jsonb) FROM jsonb_array_elements(m -> 'lessons') l))), '[]'::jsonb)
          FROM jsonb_array_elements(public.hv_danh_muc(c."licenseClassCode")) m)) ORDER BY e.id DESC)
    FROM public.enrollments e JOIN public.student_profiles sp ON sp.id = e."studentId" JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId" WHERE sp."userId" = u), '[]'::jsonb);
END $$;

-- Ghi danh của chính học viên và đúng hạng của chương; sai thì 403, không lộ ID
CREATE FUNCTION public.hv_ghi_danh_cua(u int, p_class text, p_enrollment int) RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT e.id FROM public.enrollments e JOIN public.student_profiles sp ON sp.id = e."studentId" JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId"
   WHERE sp."userId" = u AND (p_enrollment IS NULL OR e.id = p_enrollment) AND (p_class IS NULL OR c."licenseClassCode" = p_class) ORDER BY e.id DESC LIMIT 1
$$;
REVOKE EXECUTE ON FUNCTION public.hv_ghi_danh_cua(int, text, int) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.hv_bai_hoc(p_id int, p_enrollment int DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat(); l record; v_enr int;
BEGIN
  SELECT l2.id, l2.title, l2.content, m.id mid, m.title mtitle, m."licenseClassCode" mcode INTO l FROM public.lessons l2 JOIN public.learning_modules m ON m.id = l2."moduleId" WHERE l2.id = p_id AND l2."isPublished" AND m."isPublished";
  IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy' USING ERRCODE = 'P0002'; END IF;
  v_enr := public.hv_ghi_danh_cua(u, l.mcode, p_enrollment);
  IF v_enr IS NULL THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object('id', l.id, 'title', l.title, 'content', l.content,
    'module', jsonb_build_object('id', l.mid, 'title', l.mtitle, 'licenseClassCode', l.mcode),
    'resources', coalesce((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'type', r.type, 'url', r.url) ORDER BY r."order", r.id) FROM public.learning_resources r WHERE r."lessonId" = l.id), '[]'::jsonb),
    'enrollmentId', v_enr, 'completedAt', public.iso((SELECT p."completedAt" FROM public.student_lesson_progress p WHERE p."enrollmentId" = v_enr AND p."lessonId" = p_id)));
END $$;

CREATE FUNCTION public.hv_hoan_thanh_bai(p_id int, p_enrollment int) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat(); v_code text; v_found boolean; v_enr int; v_at timestamp;
BEGIN
  SELECT true, m."licenseClassCode" INTO v_found, v_code FROM public.lessons l JOIN public.learning_modules m ON m.id = l."moduleId" WHERE l.id = p_id AND l."isPublished" AND m."isPublished";
  IF v_found IS NOT TRUE THEN RAISE EXCEPTION 'Không tìm thấy' USING ERRCODE = 'P0002'; END IF;
  v_enr := public.hv_ghi_danh_cua(u, v_code, p_enrollment);
  IF v_enr IS NULL THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT "completedAt" INTO v_at FROM public.student_lesson_progress WHERE "enrollmentId" = v_enr AND "lessonId" = p_id;
  IF v_at IS NULL THEN
    v_at := now() AT TIME ZONE 'UTC';
    INSERT INTO public.student_lesson_progress ("enrollmentId", "lessonId", "completedAt") VALUES (v_enr, p_id, v_at)
      ON CONFLICT ("enrollmentId", "lessonId") DO UPDATE SET "completedAt" = excluded."completedAt", "updatedAt" = now();
  END IF;
  RETURN jsonb_build_object('completedAt', public.iso(v_at));
END $$;

-- Câu hay sai của học viên: câu đã trả lời sai nhiều nhất trong các bài thi thử ĐÃ NỘP của chính học viên
CREATE FUNCTION public.hv_cau_sai() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(j ORDER BY n DESC, qid) FROM (
    SELECT q.id qid, count(*) n, jsonb_build_object('id', q.id, 'content', q.content, 'imageUrl', q."imageUrl", 'isCritical', q."isCritical", 'explanation', q.explanation, 'wrongCount', count(*),
        'answers', (SELECT jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content, 'isCorrect', a."isCorrect") ORDER BY a."order") FROM public.answers a WHERE a."questionId" = q.id)) j
      FROM public.exam_attempt_answers x JOIN public.exam_attempts t ON t.id = x."attemptId" JOIN public.enrollments e ON e.id = t."enrollmentId" JOIN public.student_profiles sp ON sp.id = e."studentId"
      JOIN public.questions q ON q.id = x."questionId"
     WHERE sp."userId" = u AND t."submittedAt" IS NOT NULL AND x."isCorrect" = false GROUP BY q.id ORDER BY n DESC, q.id LIMIT 50) s), '[]'::jsonb);
END $$;

REVOKE EXECUTE ON FUNCTION public.hv_tong_quan(), public.hv_ly_thuyet(), public.hv_bai_hoc(int, int), public.hv_hoan_thanh_bai(int, int), public.hv_cau_sai() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hv_tong_quan(), public.hv_ly_thuyet(), public.hv_bai_hoc(int, int), public.hv_hoan_thanh_bai(int, int), public.hv_cau_sai() TO authenticated;
