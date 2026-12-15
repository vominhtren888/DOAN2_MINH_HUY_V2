-- Mốc C: ngân hàng câu hỏi, chương/bài học/tài liệu, cấu hình đề, bộ đề, kết quả thi (ADMIN).
CREATE FUNCTION public.json_cau_hoi_qt(q public.questions) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', q.id, 'content', q.content, 'imageUrl', q."imageUrl", 'explanation', q.explanation, 'isCritical', q."isCritical", 'isActive', q."isActive", 'moduleId', q."moduleId",
    'module', (SELECT jsonb_build_object('title', m.title) FROM public.learning_modules m WHERE m.id = q."moduleId"),
    'licenseClasses', coalesce((SELECT jsonb_agg(jsonb_build_object('licenseClassCode', l."licenseClassCode")) FROM public.question_license_classes l WHERE l."questionId" = q.id), '[]'),
    'answers', coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content, 'isCorrect', a."isCorrect") ORDER BY a."order") FROM public.answers a WHERE a."questionId" = q.id), '[]'),
    '_count', jsonb_build_object('attemptAnswers', (SELECT count(*) FROM public.exam_attempt_answers x WHERE x."questionId" = q.id), 'papers', (SELECT count(*) FROM public.exam_paper_questions x WHERE x."questionId" = q.id)))
$$;

CREATE FUNCTION public.qt_cau_hoi(p_code text DEFAULT NULL, p_module int DEFAULT NULL, p_q text DEFAULT NULL, p_critical boolean DEFAULT false, p_page int DEFAULT 1) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE ids int[]; trang int := greatest(coalesce(p_page, 1), 1);
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT coalesce(array_agg(q.id ORDER BY q.id DESC), '{}') INTO ids FROM public.questions q
    WHERE (p_code IS NULL OR EXISTS (SELECT 1 FROM public.question_license_classes l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_code))
      AND (p_module IS NULL OR q."moduleId" = p_module) AND (NOT coalesce(p_critical, false) OR q."isCritical")
      AND (p_q IS NULL OR position(lower(p_q) IN lower(q.content)) > 0);
  RETURN jsonb_build_object('total', cardinality(ids), 'page', trang, 'pageSize', 50,
    'items', coalesce((SELECT jsonb_agg(public.json_cau_hoi_qt(q) ORDER BY q.id DESC) FROM public.questions q WHERE q.id = ANY (ids[(trang - 1) * 50 + 1 : trang * 50])), '[]'));
END $$;

CREATE FUNCTION public.qt_cau_hoi_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE q public.questions; ds jsonb := coalesce(p->'answers', '[]'); hang jsonb := coalesce(p->'licenseClassCodes', '[]'); a jsonb; o bigint;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF length(coalesce(btrim(p->>'content'), '')) NOT BETWEEN 1 AND 4000 THEN PERFORM public.loi('Chưa nhập nội dung câu hỏi'); END IF;
  IF p->>'imageUrl' !~ '^https://' OR length(p->>'imageUrl') > 500 THEN PERFORM public.loi('Ảnh phải là đường dẫn https'); END IF;
  IF length(p->>'explanation') > 4000 THEN PERFORM public.loi('Giải thích tối đa 4000 ký tự'); END IF;
  IF jsonb_array_length(hang) = 0 THEN PERFORM public.loi('Chọn ít nhất một hạng'); END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements_text(hang) h WHERE h NOT IN ('B', 'C1')) THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  IF jsonb_array_length(ds) NOT BETWEEN 2 AND 6 THEN PERFORM public.loi('Cần từ 2 đến 6 đáp án'); END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(ds) x WHERE length(coalesce(btrim(x->>'content'), '')) NOT BETWEEN 1 AND 1000) THEN PERFORM public.loi('Đáp án không được trống'); END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(ds) x WHERE (x->>'isCorrect')::boolean) <> 1 THEN PERFORM public.loi('Mỗi câu phải có đúng một đáp án đúng'); END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.questions (content, "imageUrl", explanation, "isCritical", "moduleId")
      VALUES (p->>'content', p->>'imageUrl', p->>'explanation', coalesce((p->>'isCritical')::boolean, false), (p->>'moduleId')::int) RETURNING * INTO q;
  ELSE
    UPDATE public.questions SET content = p->>'content', "imageUrl" = CASE WHEN p ? 'imageUrl' THEN p->>'imageUrl' ELSE "imageUrl" END,
      explanation = CASE WHEN p ? 'explanation' THEN p->>'explanation' ELSE explanation END, "isCritical" = coalesce((p->>'isCritical')::boolean, "isCritical"),
      "moduleId" = CASE WHEN p ? 'moduleId' THEN (p->>'moduleId')::int ELSE "moduleId" END, "updatedAt" = now() WHERE id = p_id RETURNING * INTO q;
    IF q.id IS NULL THEN PERFORM public.loi('Không có câu hỏi này', 'P0002'); END IF;
    DELETE FROM public.question_license_classes WHERE "questionId" = p_id;
    BEGIN
      IF EXISTS (SELECT 1 FROM public.answers x JOIN public.exam_attempt_answers e ON e."selectedAnswerId" = x.id
        WHERE x."questionId" = p_id AND x.id NOT IN (SELECT (y->>'id')::int FROM jsonb_array_elements(ds) y WHERE y->>'id' IS NOT NULL)) THEN RAISE foreign_key_violation; END IF;
      DELETE FROM public.answers WHERE "questionId" = p_id AND id NOT IN (SELECT (y->>'id')::int FROM jsonb_array_elements(ds) y WHERE y->>'id' IS NOT NULL);
    EXCEPTION WHEN foreign_key_violation THEN
      PERFORM public.loi('Đáp án đã có trong bài thi của học viên nên không xóa được. Hãy ngừng dùng câu này và tạo câu mới.', '23505');
    END;
  END IF;
  INSERT INTO public.question_license_classes ("questionId", "licenseClassCode") SELECT DISTINCT q.id, h FROM jsonb_array_elements_text(hang) h;
  FOR a, o IN SELECT x, n FROM jsonb_array_elements(ds) WITH ORDINALITY t(x, n) LOOP
    IF p_id IS NOT NULL AND a->>'id' IS NOT NULL THEN
      UPDATE public.answers SET content = a->>'content', "isCorrect" = (a->>'isCorrect')::boolean, "order" = o - 1, "updatedAt" = now() WHERE id = (a->>'id')::int AND "questionId" = q.id;
      IF NOT FOUND THEN PERFORM public.loi('Đáp án không thuộc câu hỏi này'); END IF;
    ELSE
      INSERT INTO public.answers ("questionId", content, "isCorrect", "order") VALUES (q.id, a->>'content', (a->>'isCorrect')::boolean, o - 1);
    END IF;
  END LOOP;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_QUESTION' ELSE 'UPDATE_QUESTION' END, 'Question', q.id::text);
  RETURN public.json_cau_hoi_qt(q);
END $$;

CREATE FUNCTION public.qt_cau_hoi_bat_tat(p_id int, p_active boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF p_active IS NULL THEN PERFORM public.loi('Thiếu isActive'); END IF;
  UPDATE public.questions SET "isActive" = p_active, "updatedAt" = now() WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có câu hỏi này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_active THEN 'ENABLE_QUESTION' ELSE 'DISABLE_QUESTION' END, 'Question', p_id::text);
END $$;

-- p_rows = kết quả docNhap() đã kiểm ở web; cả lô trong một giao dịch, dòng sai là hủy hết
CREATE FUNCTION public.qt_nhap_cau_hoi(p_rows jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r jsonb; mid int; qid int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF jsonb_array_length(p_rows) NOT BETWEEN 1 AND 2000 THEN PERFORM public.loi('Mỗi lần nhập từ 1 đến 2000 câu'); END IF;
  FOR r IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
    IF coalesce(btrim(r->>'content'), '') = '' OR coalesce(btrim(r->>'chapter'), '') = '' OR jsonb_array_length(r->'answers') < 2
      OR coalesce((r->>'correct')::int NOT BETWEEN 0 AND jsonb_array_length(r->'answers') - 1, true)
      OR jsonb_array_length(r->'classes') = 0 OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(r->'classes') h WHERE h NOT IN ('B', 'C1')) THEN
      PERFORM public.loi('File có dòng không hợp lệ'); END IF;
    SELECT id INTO mid FROM public.learning_modules WHERE lower(title) = lower(r->>'chapter') LIMIT 1;
    IF mid IS NULL THEN INSERT INTO public.learning_modules (title) VALUES (r->>'chapter') RETURNING id INTO mid; END IF;
    INSERT INTO public.questions (content, explanation, "imageUrl", "isCritical", "moduleId")
      VALUES (r->>'content', r->>'explanation', r->>'imageUrl', (r->>'isCritical')::boolean, mid) RETURNING id INTO qid;
    INSERT INTO public.question_license_classes SELECT qid, h FROM jsonb_array_elements_text(r->'classes') h;
    INSERT INTO public.answers ("questionId", content, "order", "isCorrect") SELECT qid, t.x, t.n - 1, t.n - 1 = (r->>'correct')::int FROM jsonb_array_elements_text(r->'answers') WITH ORDINALITY t(x, n);
  END LOOP;
  PERFORM public.ghi_nhat_ky('IMPORT_QUESTIONS', 'Question', 'csv', jsonb_build_object('count', jsonb_array_length(p_rows)));
  RETURN jsonb_build_object('created', jsonb_array_length(p_rows));
END $$;

CREATE FUNCTION public.qt_chuong(p_id int DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE kq jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF p_id IS NULL THEN
    RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'title', title, 'licenseClassCode', "licenseClassCode", 'isPublished', "isPublished") ORDER BY "order", id) FROM public.learning_modules), '[]');
  END IF;
  SELECT jsonb_build_object('id', m.id, 'title', m.title, 'isPublished', m."isPublished",
    'lessons', coalesce((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'content', l.content, 'order', l."order", 'isPublished', l."isPublished",
      'resources', coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'type', x.type, 'url', x.url, 'order', x."order") ORDER BY x."order", x.id) FROM public.learning_resources x WHERE x."lessonId" = l.id), '[]')) ORDER BY l."order", l.id)
      FROM public.lessons l WHERE l."moduleId" = m.id), '[]'))
    INTO kq FROM public.learning_modules m WHERE m.id = p_id;
  IF kq IS NULL THEN PERFORM public.loi('Không có chương này', 'P0002'); END IF;
  RETURN kq;
END $$;

-- p_loai: modules | lessons | resources. p_id NULL = thêm mới dưới p_cha.
CREATE FUNCTION public.qt_hoc_lieu_luu(p_loai text, p_id int, p_cha int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE rid int; t text := btrim(p->>'title'); tt int := (p->>'order')::int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF length(coalesce(t, '')) NOT BETWEEN 1 AND 200 THEN PERFORM public.loi('Chưa nhập tên (tối đa 200 ký tự)'); END IF;
  IF p_loai <> 'modules' AND coalesce(tt NOT BETWEEN 0 AND 10000, true) THEN PERFORM public.loi('Thứ tự từ 0 đến 10000'); END IF;
  BEGIN
    CASE p_loai
    WHEN 'modules' THEN
      IF p_id IS NULL THEN INSERT INTO public.learning_modules (title) VALUES (t) RETURNING id INTO rid;
      ELSE UPDATE public.learning_modules SET title = t, "isPublished" = coalesce((p->>'isPublished')::boolean, "isPublished"), "updatedAt" = now() WHERE id = p_id RETURNING id INTO rid; END IF;
    WHEN 'lessons' THEN
      IF length(p->>'content') > 20000 OR p->>'isPublished' IS NULL THEN PERFORM public.loi('Nội dung bài học không hợp lệ'); END IF;
      IF p_id IS NULL THEN INSERT INTO public.lessons ("moduleId", title, content, "order", "isPublished") VALUES (p_cha, t, p->>'content', tt, (p->>'isPublished')::boolean) RETURNING id INTO rid;
      ELSE UPDATE public.lessons SET title = t, content = CASE WHEN p ? 'content' THEN p->>'content' ELSE content END, "order" = tt, "isPublished" = (p->>'isPublished')::boolean, "updatedAt" = now() WHERE id = p_id RETURNING id INTO rid; END IF;
    WHEN 'resources' THEN
      IF coalesce(p->>'url', '') !~ '^https://' OR length(p->>'url') > 500 THEN PERFORM public.loi('Tài liệu phải là đường dẫn https'); END IF;
      IF p_id IS NULL THEN INSERT INTO public.learning_resources ("lessonId", title, type, url, "order") VALUES (p_cha, t, (p->>'type')::public."ResourceType", p->>'url', tt) RETURNING id INTO rid;
      ELSE UPDATE public.learning_resources SET title = t, type = (p->>'type')::public."ResourceType", url = p->>'url', "order" = tt, "updatedAt" = now() WHERE id = p_id RETURNING id INTO rid; END IF;
    END CASE;
  EXCEPTION
    WHEN foreign_key_violation THEN PERFORM public.loi(CASE WHEN p_loai = 'lessons' THEN 'Không có chương này' ELSE 'Không có bài học này' END, 'P0002');
    WHEN invalid_text_representation THEN PERFORM public.loi('Loại tài liệu không hợp lệ');
  END;
  IF rid IS NULL THEN PERFORM public.loi(CASE p_loai WHEN 'modules' THEN 'Không có chương này' WHEN 'lessons' THEN 'Không có bài học này' ELSE 'Không có tài liệu này' END, 'P0002'); END IF;
  RETURN CASE WHEN p_loai = 'modules' THEN jsonb_build_object('id', rid, 'title', t, 'licenseClassCode', (SELECT "licenseClassCode" FROM public.learning_modules WHERE id = rid)) ELSE jsonb_build_object('id', rid) END;
END $$;

CREATE FUNCTION public.qt_tai_lieu_xoa(p_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  DELETE FROM public.learning_resources WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có tài liệu này', 'P0002'); END IF;
END $$;

CREATE FUNCTION public.json_cau_hinh_thi(c public.exam_configs) RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object('id', c.id, 'licenseClassCode', c."licenseClassCode", 'effectiveFrom', public.iso(c."effectiveFrom"::timestamp), 'questionCount', c."questionCount", 'criticalCount', c."criticalCount", 'durationMinutes', c."durationMinutes", 'passScore', c."passScore")
$$;

CREATE FUNCTION public.qt_cau_hinh_thi() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(public.json_cau_hinh_thi(c) || jsonb_build_object(
      'papers', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'number', p.number, 'isActive', p."isActive", '_count', jsonb_build_object('attempts', (SELECT count(*) FROM public.exam_attempts a WHERE a."paperId" = p.id))) ORDER BY p.number) FROM public.exam_papers p WHERE p."examConfigId" = c.id), '[]'),
      '_count', jsonb_build_object('attempts', (SELECT count(*) FROM public.exam_attempts a WHERE a."examConfigId" = c.id))) ORDER BY c."licenseClassCode", c."effectiveFrom" DESC)
    FROM public.exam_configs c), '[]');
END $$;

CREATE FUNCTION public.qt_cau_hinh_thi_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE c public.exam_configs; d date; qc int := (p->>'questionCount')::int; cc int := (p->>'criticalCount')::int; dm int := (p->>'durationMinutes')::int; ps int := (p->>'passScore')::int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF coalesce(p->>'licenseClassCode', '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  BEGIN d := left(p->>'effectiveFrom', 10)::date; EXCEPTION WHEN others THEN d := NULL; END;
  IF d IS NULL THEN PERFORM public.loi('Ngày hiệu lực không hợp lệ'); END IF;
  IF coalesce(qc NOT BETWEEN 1 AND 200, true) OR coalesce(cc NOT BETWEEN 0 AND 200, true) OR coalesce(dm NOT BETWEEN 1 AND 240, true) OR coalesce(ps NOT BETWEEN 1 AND 200, true) THEN PERFORM public.loi('Số câu, thời gian hoặc điểm đạt không hợp lệ'); END IF;
  IF cc > qc OR ps > qc THEN PERFORM public.loi('Số câu điểm liệt và số câu đạt không được lớn hơn số câu của đề'); END IF;
  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.exam_configs ("licenseClassCode", "effectiveFrom", "questionCount", "criticalCount", "durationMinutes", "passScore") VALUES (p->>'licenseClassCode', d, qc, cc, dm, ps) RETURNING * INTO c;
    ELSE
      UPDATE public.exam_configs x SET "licenseClassCode" = p->>'licenseClassCode', "effectiveFrom" = d, "questionCount" = qc, "criticalCount" = cc, "durationMinutes" = dm, "passScore" = ps, "updatedAt" = now()
        WHERE x.id = p_id AND NOT EXISTS (SELECT 1 FROM public.exam_papers e WHERE e."examConfigId" = x.id) AND NOT EXISTS (SELECT 1 FROM public.exam_attempts a WHERE a."examConfigId" = x.id) RETURNING * INTO c;
    END IF;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Hạng này đã có cấu hình cùng ngày hiệu lực', '23505');
  END;
  IF c.id IS NULL THEN PERFORM public.loi('Cấu hình không tồn tại hoặc đã được dùng; hãy thêm cấu hình mới', '23505'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_EXAM_CONFIG' ELSE 'UPDATE_EXAM_CONFIG' END, 'ExamConfig', c.id::text, p);
  RETURN public.json_cau_hinh_thi(c);
END $$;

CREATE FUNCTION public.qt_bo_de_them(p_config int) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE c public.exam_configs; ids int[]; pid int; so int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT * INTO c FROM public.exam_configs WHERE id = p_config FOR UPDATE;
  IF c.id IS NULL THEN PERFORM public.loi('Không có cấu hình này', 'P0002'); END IF;
  ids := public.thi_rut_cau_hoi(public.json_cau_hinh_thi(c), NULL);
  SELECT coalesce(max(number), 0) + 1 INTO so FROM public.exam_papers WHERE "examConfigId" = p_config;
  INSERT INTO public.exam_papers ("examConfigId", number) VALUES (p_config, so) RETURNING id INTO pid;
  INSERT INTO public.exam_paper_questions ("paperId", "questionId", "order") SELECT pid, t.q, t.n - 1 FROM unnest(ids) WITH ORDINALITY t(q, n);
  PERFORM public.ghi_nhat_ky('CREATE_EXAM_PAPER', 'ExamPaper', pid::text);
  RETURN jsonb_build_object('id', pid, 'number', so);
END $$;

CREATE FUNCTION public.qt_bo_de_bat_tat(p_id int, p_active boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF p_active IS NULL THEN PERFORM public.loi('Thiếu isActive'); END IF;
  UPDATE public.exam_papers SET "isActive" = p_active, "updatedAt" = now() WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có bộ đề này', 'P0002'); END IF;
END $$;

CREATE FUNCTION public.qt_ket_qua_thi(p_code text DEFAULT NULL, p_passed boolean DEFAULT NULL, p_page int DEFAULT 1) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE ids int[]; trang int := greatest(coalesce(p_page, 1), 1);
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT coalesce(array_agg(a.id ORDER BY a."startedAt" DESC, a.id DESC), '{}') INTO ids FROM public.exam_attempts a JOIN public.exam_configs c ON c.id = a."examConfigId"
    WHERE (p_code IS NULL OR c."licenseClassCode" = p_code) AND (p_passed IS NULL OR a.passed = p_passed);
  RETURN jsonb_build_object('total', cardinality(ids), 'page', trang, 'pageSize', 50,
    'items', coalesce((SELECT jsonb_agg(public.thi_dong_luot(a) || jsonb_build_object('enrollment',
        (SELECT jsonb_build_object('id', e.id, 'student', jsonb_build_object('user', public.ten_nguoi_dung(s."userId"))) FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId" WHERE e.id = a."enrollmentId")) ORDER BY a."startedAt" DESC, a.id DESC)
      FROM public.exam_attempts a WHERE a.id = ANY (ids[(trang - 1) * 50 + 1 : trang * 50])), '[]'));
END $$;

CREATE FUNCTION public.qt_ket_qua_thi_chi_tiet(p_id int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE a public.exam_attempts; dur int; pass int; ans jsonb; base jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT * INTO a FROM public.exam_attempts WHERE id = p_id;
  IF a.id IS NULL THEN PERFORM public.loi('Không có bài thi này', 'P0002'); END IF;
  SELECT "durationMinutes", "passScore" INTO dur, pass FROM public.exam_configs WHERE id = a."examConfigId";
  SELECT jsonb_agg(jsonb_build_object('questionId', "questionId", 'selectedAnswerId', "selectedAnswerId", 'isCorrect', "isCorrect") ORDER BY "order") INTO ans FROM public.exam_attempt_answers WHERE "attemptId" = p_id;
  base := public.thi_dong_luot(a) || jsonb_build_object('deadline', public.iso(a."startedAt" + make_interval(mins => dur)));
  IF a."submittedAt" IS NULL THEN
    RETURN base || jsonb_build_object('questions', public.thi_cau_hoi_lam_bai(ARRAY(SELECT (e->>'questionId')::int FROM jsonb_array_elements(ans) e)));
  END IF;
  RETURN base || jsonb_build_object('questions', (SELECT jsonb_agg(q || jsonb_build_object('isCorrect', coalesce((SELECT (e->>'isCorrect')::boolean FROM jsonb_array_elements(ans) e WHERE (e->>'questionId')::int = (q->>'id')::int), (q->>'isCorrect')::boolean))) FROM jsonb_array_elements(public.thi_xem_lai(ans, pass)->'questions') q));
END $$;

DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig, p.proname FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND (p.proname LIKE 'qt\_%' OR p.proname IN ('json_cau_hoi_qt', 'json_cau_hinh_thi'))
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    IF f.proname LIKE 'qt\_%' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig); END IF;
  END LOOP;
END $$;
