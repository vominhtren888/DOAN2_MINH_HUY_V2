-- Mốc B: học tập, ôn tập, thi thử (BR13, BR20, BR21, BR22, BR27). Chấm ở server; KHÔNG trả isCorrect/explanation/isCritical trước khi nộp.

-- Khóa ký token thi thử của khách (không lưu lịch sử). Bảng bật RLS, không policy, không GRANT: chỉ hàm security definer đọc.
CREATE TABLE public.he_thong_khoa (ten text PRIMARY KEY, gia_tri bytea NOT NULL);
ALTER TABLE public.he_thong_khoa ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.he_thong_khoa FROM PUBLIC, anon, authenticated;
INSERT INTO public.he_thong_khoa VALUES ('thi_thu', extensions.gen_random_bytes(32));

CREATE FUNCTION public.b64url(b bytea) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT translate(replace(encode(b, 'base64'), E'\n', ''), '+/=', '-_')
$$;
CREATE FUNCTION public.ky_thi_thu(p_payload text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.b64url(extensions.hmac(p_payload::bytea, (SELECT gia_tri FROM public.he_thong_khoa WHERE ten = 'thi_thu'), 'sha256'))
$$;
REVOKE EXECUTE ON FUNCTION public.ky_thi_thu(text) FROM PUBLIC, anon, authenticated;

-- ===== Hàm dùng chung =====
CREATE FUNCTION public.thi_cau_hinh_hien_hanh(p_code text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE j jsonb;
BEGIN
  SELECT jsonb_build_object('id', id, 'licenseClassCode', "licenseClassCode", 'effectiveFrom', to_char("effectiveFrom", 'YYYY-MM-DD"T00:00:00.000Z"'),
           'questionCount', "questionCount", 'criticalCount', "criticalCount", 'durationMinutes', "durationMinutes", 'passScore', "passScore") INTO j
    FROM public.exam_configs WHERE "licenseClassCode" = p_code AND "effectiveFrom" <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date ORDER BY "effectiveFrom" DESC LIMIT 1;
  IF j IS NULL THEN RAISE EXCEPTION 'Hạng % chưa có cấu hình đề thi đang hiệu lực', p_code USING ERRCODE = '23505'; END IF;
  RETURN j;
END $$;

-- BR13: đề cố định của bộ đề, hoặc ngẫu nhiên đủ số câu điểm liệt
CREATE FUNCTION public.thi_rut_cau_hoi(p_config jsonb, p_paper int) RETURNS int[] LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_ids int[]; v_crit int[]; v_norm int[]; n_crit int := (p_config ->> 'criticalCount')::int; n_norm int := (p_config ->> 'questionCount')::int - (p_config ->> 'criticalCount')::int;
BEGIN
  IF p_paper IS NOT NULL THEN
    SELECT array_agg(pq."questionId" ORDER BY pq."order") INTO v_ids FROM public.exam_papers p JOIN public.exam_paper_questions pq ON pq."paperId" = p.id
     WHERE p.id = p_paper AND p."examConfigId" = (p_config ->> 'id')::int AND p."isActive";
    IF v_ids IS NULL THEN RAISE EXCEPTION 'Bộ đề này không còn dùng cho hạng đã chọn' USING ERRCODE = '23505'; END IF;
    RETURN v_ids;
  END IF;
  SELECT coalesce(array_agg(id), '{}') INTO v_crit FROM (SELECT q.id FROM public.questions q WHERE q."isActive" AND q."isCritical"
     AND EXISTS (SELECT 1 FROM public.question_license_classes l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_config ->> 'licenseClassCode') ORDER BY random() LIMIT n_crit) a;
  SELECT coalesce(array_agg(id), '{}') INTO v_norm FROM (SELECT q.id FROM public.questions q WHERE q."isActive" AND NOT q."isCritical"
     AND EXISTS (SELECT 1 FROM public.question_license_classes l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_config ->> 'licenseClassCode') ORDER BY random() LIMIT n_norm) a;
  IF cardinality(v_crit) < n_crit OR cardinality(v_norm) < n_norm THEN RAISE EXCEPTION 'Kho câu hỏi chưa đủ câu (hoặc câu điểm liệt) để tạo đề' USING ERRCODE = '23505'; END IF;
  SELECT array_agg(x ORDER BY random()) INTO v_ids FROM unnest(v_crit || v_norm) x;
  RETURN v_ids;
END $$;

-- Câu hỏi khi làm bài: chỉ id, nội dung, ảnh, đáp án (id, nội dung). Giữ thứ tự của p_ids.
CREATE FUNCTION public.thi_cau_hoi_lam_bai(p_ids int[]) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'content', q.content, 'imageUrl', q."imageUrl",
           'answers', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content) ORDER BY a."order"), '[]'::jsonb) FROM public.answers a WHERE a."questionId" = q.id)) ORDER BY t.o), '[]'::jsonb)
  FROM unnest(p_ids) WITH ORDINALITY t(id, o) JOIN public.questions q ON q.id = t.id
$$;

-- Chấm và dựng bản xem lại. p_picked = [{questionId, selectedAnswerId}] theo thứ tự câu của bài.
CREATE FUNCTION public.thi_xem_lai(p_picked jsonb, p_pass int) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH c AS (
    SELECT p.o, q.id, q.content, q."imageUrl", q."isCritical", q.explanation,
           (SELECT jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content, 'isCorrect', a."isCorrect") ORDER BY a."order") FROM public.answers a WHERE a."questionId" = q.id) AS answers,
           CASE WHEN EXISTS (SELECT 1 FROM public.answers a WHERE a."questionId" = q.id AND a.id = (p.e ->> 'selectedAnswerId')::int) THEN (p.e ->> 'selectedAnswerId')::int END AS sel,
           (SELECT a.id FROM public.answers a WHERE a."questionId" = q.id AND a."isCorrect" LIMIT 1) AS dung
      FROM jsonb_array_elements(p_picked) WITH ORDINALITY p(e, o) JOIN public.questions q ON q.id = (p.e ->> 'questionId')::int),
  d AS (SELECT *, (sel IS NOT NULL AND sel = dung) AS ok FROM c)
  SELECT jsonb_build_object(
    'correctCount', count(*) FILTER (WHERE ok),
    'failedCritical', coalesce(bool_or("isCritical" AND NOT ok), false),
    'passed', count(*) FILTER (WHERE ok) >= p_pass AND NOT coalesce(bool_or("isCritical" AND NOT ok), false),
    'questions', coalesce(jsonb_agg(jsonb_build_object('id', id, 'content', content, 'imageUrl', "imageUrl", 'isCritical', "isCritical", 'explanation', explanation, 'answers', answers,
        'selectedAnswerId', sel, 'correctAnswerId', dung, 'isCorrect', ok) ORDER BY o), '[]'::jsonb))
  FROM d
$$;
REVOKE EXECUTE ON FUNCTION public.thi_cau_hinh_hien_hanh(text), public.thi_rut_cau_hoi(jsonb, int), public.thi_cau_hoi_lam_bai(int[]), public.thi_xem_lai(jsonb, int) FROM PUBLIC, anon, authenticated;

-- ===== Công khai =====
CREATE FUNCTION public.thi_tong_quan() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE r jsonb := '[]'; h text; cfg jsonb;
BEGIN
  FOREACH h IN ARRAY ARRAY['B', 'C1'] LOOP
    BEGIN cfg := public.thi_cau_hinh_hien_hanh(h); EXCEPTION WHEN unique_violation THEN cfg := NULL; END;
    r := r || jsonb_build_array(jsonb_build_object('licenseClassCode', h, 'config', cfg,
      'papers', CASE WHEN cfg IS NULL THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'number', p.number) ORDER BY p.number)
                  FROM public.exam_papers p WHERE p."examConfigId" = (cfg ->> 'id')::int AND p."isActive"), '[]'::jsonb) END,
      'chapters', coalesce((SELECT jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'questionCount', m.n) ORDER BY m."order", m.id) FROM (
                  SELECT lm.id, lm.title, lm."order", count(*) n FROM public.learning_modules lm JOIN public.questions q ON q."moduleId" = lm.id AND q."isActive"
                   WHERE EXISTS (SELECT 1 FROM public.question_license_classes l WHERE l."questionId" = q.id AND l."licenseClassCode" = h) GROUP BY lm.id) m), '[]'::jsonb),
      'questionCount', (SELECT count(*) FROM public.questions q WHERE q."isActive" AND EXISTS (SELECT 1 FROM public.question_license_classes l WHERE l."questionId" = q.id AND l."licenseClassCode" = h)),
      'criticalCount', (SELECT count(*) FROM public.questions q WHERE q."isActive" AND q."isCritical" AND EXISTS (SELECT 1 FROM public.question_license_classes l WHERE l."questionId" = q.id AND l."licenseClassCode" = h))));
  END LOOP;
  RETURN r;
END $$;

-- Thi thử của khách: không lưu. Danh sách câu nằm trong token có chữ ký HMAC (hạn = thời gian làm bài + 2 phút).
CREATE FUNCTION public.bat_dau_thi_thu(p_code text, p_paper int DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE cfg jsonb; ids int[]; han timestamptz; pl text;
BEGIN
  IF p_code NOT IN ('B', 'C1') THEN RAISE EXCEPTION 'Chỉ có hạng B và C1'; END IF;
  cfg := public.thi_cau_hinh_hien_hanh(p_code);
  ids := public.thi_rut_cau_hoi(cfg, p_paper);
  han := now() + make_interval(mins => (cfg ->> 'durationMinutes')::int);
  pl := public.b64url(convert_to(jsonb_build_object('c', (cfg ->> 'id')::int, 'q', to_jsonb(ids), 'd', (extract(epoch FROM han) * 1000)::bigint)::text, 'utf8'));
  RETURN jsonb_build_object('token', pl || '.' || public.ky_thi_thu(pl), 'deadline', to_char(han AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'config', cfg, 'questions', public.thi_cau_hoi_lam_bai(ids));
END $$;

CREATE FUNCTION public.nop_thi_thu(p_token text, p_answers jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE pl text := split_part(p_token, '.', 1); data jsonb; cfg record;
BEGIN
  IF split_part(p_token, '.', 2) IS DISTINCT FROM public.ky_thi_thu(pl) THEN RAISE EXCEPTION 'Bài thi đã quá giờ nộp hoặc không hợp lệ'; END IF;
  data := convert_from(decode(translate(pl, '-_', '+/') || repeat('=', (4 - length(pl) % 4) % 4), 'base64'), 'utf8')::jsonb;
  IF now() > to_timestamp(((data ->> 'd')::bigint + 120000) / 1000.0) THEN RAISE EXCEPTION 'Bài thi đã quá giờ nộp hoặc không hợp lệ'; END IF;
  SELECT "passScore", "questionCount", "durationMinutes" INTO cfg FROM public.exam_configs WHERE id = (data ->> 'c')::int;
  RETURN jsonb_build_object('config', jsonb_build_object('passScore', cfg."passScore", 'questionCount', cfg."questionCount", 'durationMinutes', cfg."durationMinutes"))
    || public.thi_xem_lai((SELECT jsonb_agg(jsonb_build_object('questionId', q::int, 'selectedAnswerId', (SELECT (a ->> 'answerId')::int FROM jsonb_array_elements(coalesce(p_answers, '[]')) a WHERE (a ->> 'questionId')::int = q::int LIMIT 1)) ORDER BY o)
                           FROM jsonb_array_elements_text(data -> 'q') WITH ORDINALITY t(q, o)), cfg."passScore");
END $$;

-- ===== Học viên: thi thử có lưu (BR20, BR21, BR22, BR27) =====
CREATE FUNCTION public.thi_dong_luot(a public.exam_attempts) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', a.id, 'startedAt', public.iso(a."startedAt"), 'submittedAt', public.iso(a."submittedAt"), 'correctCount', a."correctCount", 'failedCritical', a."failedCritical", 'passed', a.passed,
    'paper', (SELECT jsonb_build_object('number', p.number) FROM public.exam_papers p WHERE p.id = a."paperId"),
    'examConfig', (SELECT jsonb_build_object('licenseClassCode', c."licenseClassCode", 'questionCount', c."questionCount", 'passScore', c."passScore", 'durationMinutes', c."durationMinutes") FROM public.exam_configs c WHERE c.id = a."examConfigId"))
$$;
REVOKE EXECUTE ON FUNCTION public.thi_dong_luot(public.exam_attempts) FROM PUBLIC, anon, authenticated;

-- Học viên chưa đóng đủ Đợt 1 (BR27): web bắt thông báo này để đưa về /student/payments
CREATE FUNCTION public.yeu_cau_da_kich_hoat() RETURNS int LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.auth_user_id();
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'STUDENT' THEN RAISE EXCEPTION 'Chỉ học viên' USING ERRCODE = '42501'; END IF;
  IF NOT public.da_kich_hoat(u) THEN RAISE EXCEPTION 'ACCOUNT_PENDING_ACTIVATION' USING ERRCODE = '42501'; END IF;
  RETURN u;
END $$;
REVOKE EXECUTE ON FUNCTION public.yeu_cau_da_kich_hoat() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.yeu_cau_da_kich_hoat() TO authenticated;

-- BR27: gọi ở layout học viên. true = đã kích hoạt; false = web đưa về /student/payments. Không cache.
CREATE OR REPLACE FUNCTION public.trang_thai_kich_hoat() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.da_kich_hoat(public.auth_user_id())
$$;

CREATE FUNCTION public.thi_lich_su() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN jsonb_build_object(
    'enrollments', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'licenseClassCode', c."licenseClassCode") ORDER BY e.id DESC)
        FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId" JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId"
       WHERE s."userId" = u AND c."licenseClassCode" IN ('B', 'C1')), '[]'::jsonb),
    'attempts', coalesce((SELECT jsonb_agg(public.thi_dong_luot(a) ORDER BY a."startedAt" DESC) FROM public.exam_attempts a JOIN public.enrollments e ON e.id = a."enrollmentId" JOIN public.student_profiles s ON s.id = e."studentId" WHERE s."userId" = u), '[]'::jsonb));
END $$;

CREATE FUNCTION public.bat_dau_thi(p_enrollment int, p_paper int DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat(); v_code text; cfg jsonb; ids int[]; v_id int;
BEGIN
  SELECT c."licenseClassCode" INTO v_code FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId" JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId"
   WHERE e.id = p_enrollment AND s."userId" = u;
  IF v_code IS NULL THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF v_code NOT IN ('B', 'C1') THEN RAISE EXCEPTION 'Chỉ có thi thử hạng B và C1'; END IF;
  cfg := public.thi_cau_hinh_hien_hanh(v_code);
  ids := public.thi_rut_cau_hoi(cfg, p_paper);
  INSERT INTO public.exam_attempts ("enrollmentId", "examConfigId", "paperId") VALUES (p_enrollment, (cfg ->> 'id')::int, p_paper) RETURNING id INTO v_id;
  INSERT INTO public.exam_attempt_answers ("attemptId", "questionId", "order", "isCritical")
    SELECT v_id, t.q, t.o - 1, (SELECT q."isCritical" FROM public.questions q WHERE q.id = t.q) FROM unnest(ids) WITH ORDINALITY t(q, o);
  RETURN jsonb_build_object('id', v_id);
END $$;

-- Chưa nộp: chỉ câu hỏi + đồng hồ. Đã nộp: điểm đã lưu lúc chấm, đáp án đúng, giải thích.
CREATE FUNCTION public.thi_xem_luot(p_id int) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat(); a public.exam_attempts; dur int; pass int; han timestamp; ans jsonb; xl jsonb;
BEGIN
  SELECT x.* INTO a FROM public.exam_attempts x JOIN public.enrollments e ON e.id = x."enrollmentId" JOIN public.student_profiles s ON s.id = e."studentId" WHERE x.id = p_id AND s."userId" = u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT "durationMinutes", "passScore" INTO dur, pass FROM public.exam_configs WHERE id = a."examConfigId";
  han := a."startedAt" + make_interval(mins => dur);
  SELECT jsonb_agg(jsonb_build_object('questionId', "questionId", 'selectedAnswerId', "selectedAnswerId", 'isCorrect', "isCorrect") ORDER BY "order") INTO ans FROM public.exam_attempt_answers WHERE "attemptId" = p_id;
  IF a."submittedAt" IS NULL THEN
    RETURN public.thi_dong_luot(a) || jsonb_build_object('deadline', public.iso(han), 'questions', public.thi_cau_hoi_lam_bai(ARRAY(SELECT (e ->> 'questionId')::int FROM jsonb_array_elements(ans) e)));
  END IF;
  xl := public.thi_xem_lai(ans, pass);
  RETURN public.thi_dong_luot(a) || jsonb_build_object('deadline', public.iso(han),
    'questions', (SELECT jsonb_agg(q || jsonb_build_object('isCorrect', coalesce((SELECT (e ->> 'isCorrect')::boolean FROM jsonb_array_elements(ans) e WHERE (e ->> 'questionId')::int = (q ->> 'id')::int), (q ->> 'isCorrect')::boolean))) FROM jsonb_array_elements(xl -> 'questions') q));
END $$;

-- Nộp bài: chấm ở server; quá hạn + 2 phút thì bỏ mọi đáp án gửi lên; chặn nộp hai lần bằng khóa dòng
CREATE FUNCTION public.nop_bai(p_id int, p_answers jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat(); a public.exam_attempts; dur int; pass int; muon boolean; picked jsonb; kq jsonb;
BEGIN
  SELECT x.* INTO a FROM public.exam_attempts x JOIN public.enrollments e ON e.id = x."enrollmentId" JOIN public.student_profiles s ON s.id = e."studentId" WHERE x.id = p_id AND s."userId" = u FOR UPDATE OF x;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF a."submittedAt" IS NOT NULL THEN RAISE EXCEPTION 'Bài này đã nộp' USING ERRCODE = '23505'; END IF;
  SELECT "durationMinutes", "passScore" INTO dur, pass FROM public.exam_configs WHERE id = a."examConfigId";
  muon := now() > a."startedAt" + make_interval(mins => dur) + interval '2 minutes';
  SELECT jsonb_agg(jsonb_build_object('questionId', x."questionId", 'selectedAnswerId', CASE WHEN muon THEN NULL ELSE
           (SELECT (e ->> 'answerId')::int FROM jsonb_array_elements(coalesce(p_answers, '[]')) e WHERE (e ->> 'questionId')::int = x."questionId" LIMIT 1) END) ORDER BY x."order") INTO picked
    FROM public.exam_attempt_answers x WHERE x."attemptId" = p_id;
  kq := public.thi_xem_lai(picked, pass);
  UPDATE public.exam_attempts SET "submittedAt" = now(), "correctCount" = (kq ->> 'correctCount')::int, "failedCritical" = (kq ->> 'failedCritical')::boolean, passed = (kq ->> 'passed')::boolean, "updatedAt" = now() WHERE id = p_id;
  UPDATE public.exam_attempt_answers x SET "selectedAnswerId" = (q ->> 'selectedAnswerId')::int, "isCorrect" = (q ->> 'isCorrect')::boolean
    FROM jsonb_array_elements(kq -> 'questions') q WHERE x."attemptId" = p_id AND x."questionId" = (q ->> 'id')::int;
  RETURN public.thi_xem_luot(p_id);
END $$;

-- ===== Ôn tập =====
CREATE FUNCTION public.on_tap_cau_hoi(p_code text, p_module int DEFAULT NULL, p_critical boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_da_kich_hoat();
  IF p_code NOT IN ('B', 'C1') THEN RAISE EXCEPTION 'Chỉ có hạng B và C1'; END IF;
  RETURN public.thi_cau_hoi_lam_bai(ARRAY(SELECT q.id FROM public.questions q WHERE q."isActive" AND (p_module IS NULL OR q."moduleId" = p_module) AND (NOT coalesce(p_critical, false) OR q."isCritical")
     AND EXISTS (SELECT 1 FROM public.question_license_classes l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_code) ORDER BY q.id LIMIT 600));
END $$;

CREATE FUNCTION public.on_tap_tim(p_q text DEFAULT NULL, p_code text DEFAULT NULL, p_sort text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE kw text := nullif(btrim(left(coalesce(p_q, ''), 100)), '');
BEGIN
  PERFORM public.yeu_cau_da_kich_hoat();
  RETURN coalesce((SELECT jsonb_agg(j ORDER BY ord) FROM (
    SELECT jsonb_build_object('id', q.id, 'content', q.content, 'imageUrl', q."imageUrl", 'isCritical', q."isCritical", 'explanation', q.explanation,
             'answers', (SELECT jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content, 'isCorrect', a."isCorrect") ORDER BY a."order") FROM public.answers a WHERE a."questionId" = q.id))
           || CASE WHEN p_sort = 'wrong' THEN jsonb_build_object('wrongCount', w.n) ELSE '{}'::jsonb END AS j,
           CASE WHEN p_sort = 'wrong' THEN -w.n ELSE q.id END AS ord
      FROM public.questions q
      LEFT JOIN LATERAL (SELECT count(*) n FROM public.exam_attempt_answers x JOIN public.exam_attempts t ON t.id = x."attemptId" WHERE x."questionId" = q.id AND x."isCorrect" = false AND t."submittedAt" IS NOT NULL) w ON true
     WHERE q."isActive" AND (p_code IS NULL OR EXISTS (SELECT 1 FROM public.question_license_classes l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_code))
       AND (kw IS NULL OR q.content ILIKE '%' || kw || '%' OR EXISTS (SELECT 1 FROM public.answers a WHERE a."questionId" = q.id AND a.content ILIKE '%' || kw || '%'))
       AND (p_sort IS DISTINCT FROM 'wrong' OR w.n > 0)
     ORDER BY ord LIMIT CASE WHEN p_sort = 'wrong' THEN 50 ELSE 50 END) s), '[]'::jsonb);
END $$;

CREATE FUNCTION public.on_tap_kiem_tra(p_question int, p_answer int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE q record; dung int;
BEGIN
  PERFORM public.yeu_cau_da_kich_hoat();
  SELECT "isCritical", explanation INTO q FROM public.questions WHERE id = p_question AND "isActive";
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.answers WHERE id = p_answer AND "questionId" = p_question) THEN RAISE EXCEPTION 'Câu hỏi hoặc đáp án không hợp lệ'; END IF;
  SELECT id INTO dung FROM public.answers WHERE "questionId" = p_question AND "isCorrect" LIMIT 1;
  RETURN jsonb_build_object('correctAnswerId', dung, 'isCorrect', p_answer = dung, 'isCritical', q."isCritical", 'explanation', q.explanation);
END $$;

REVOKE EXECUTE ON FUNCTION public.thi_lich_su(), public.bat_dau_thi(int, int), public.thi_xem_luot(int), public.nop_bai(int, jsonb), public.on_tap_cau_hoi(text, int, boolean), public.on_tap_tim(text, text, text), public.on_tap_kiem_tra(int, int), public.trang_thai_kich_hoat() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.thi_lich_su(), public.bat_dau_thi(int, int), public.thi_xem_luot(int), public.nop_bai(int, jsonb), public.on_tap_cau_hoi(text, int, boolean), public.on_tap_tim(text, text, text), public.on_tap_kiem_tra(int, int), public.trang_thai_kich_hoat() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.thi_tong_quan(), public.bat_dau_thi_thu(text, int), public.nop_thi_thu(text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.thi_tong_quan(), public.bat_dau_thi_thu(text, int), public.nop_thi_thu(text, jsonb) TO anon, authenticated;
