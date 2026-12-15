-- Mốc C: CMS, báo cáo, nhật ký, nhắc nhở (BR18) chạy bằng pg_cron.

-- ===== CMS (ADMIN) =====
CREATE FUNCTION public.json_bai_viet_qt(p public.posts) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', p.id, 'slug', p.slug, 'title', p.title, 'summary', p.summary, 'imageUrl', p."imageUrl", 'publishedAt', public.iso(p."publishedAt"), 'updatedAt', public.iso(p."updatedAt"),
    'category', (SELECT jsonb_build_object('id', c.id, 'name', c.name) FROM public.categories c WHERE c.id = p."categoryId"))
$$;

CREATE FUNCTION public.cms_doc(p_loai text, p_id int DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE p public.posts;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  CASE p_loai
  WHEN 'categories' THEN
    RETURN coalesce((SELECT jsonb_agg(to_jsonb(c) || jsonb_build_object('createdAt', public.iso(c."createdAt"), 'updatedAt', public.iso(c."updatedAt"), '_count', jsonb_build_object('posts', (SELECT count(*) FROM public.posts x WHERE x."categoryId" = c.id))) ORDER BY c.name) FROM public.categories c), '[]');
  WHEN 'posts' THEN
    IF p_id IS NULL THEN RETURN coalesce((SELECT jsonb_agg(public.json_bai_viet_qt(x) ORDER BY x."updatedAt" DESC) FROM public.posts x), '[]'); END IF;
    SELECT * INTO p FROM public.posts WHERE id = p_id;
    IF p.id IS NULL THEN PERFORM public.loi('Không có bài này', 'P0002'); END IF;
    RETURN public.json_bai_viet_qt(p) || jsonb_build_object('content', p.content);
  WHEN 'faqs' THEN
    RETURN coalesce((SELECT jsonb_agg(to_jsonb(f) || jsonb_build_object('createdAt', public.iso(f."createdAt"), 'updatedAt', public.iso(f."updatedAt")) ORDER BY f."group", f."order") FROM public.faqs f), '[]');
  WHEN 'settings' THEN
    RETURN (SELECT jsonb_object_agg(k, coalesce((SELECT value FROM public.settings WHERE key = k), '')) FROM unnest(array['hotline', 'address', 'zalo', 'email', 'facebook', 'logo_url']) k);
  WHEN 'dat-requirements' THEN
    RETURN coalesce((SELECT jsonb_agg(to_jsonb(q) || jsonb_build_object('createdAt', public.iso(q."createdAt"), 'updatedAt', public.iso(q."updatedAt")) ORDER BY q."licenseClassCode", q.transmission) FROM public.dat_requirements q), '[]');
  END CASE;
END $$;

CREATE FUNCTION public.cms_luu(p_loai text, p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE c public.categories; b public.posts; f public.faqs; kq jsonb; rid int; slug_re text := '^[a-z0-9]+(-[a-z0-9]+)*$';
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  BEGIN
    CASE p_loai
    WHEN 'categories' THEN
      IF coalesce(p->>'slug', '') !~ slug_re OR length(p->>'slug') > 100 THEN PERFORM public.loi('Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang'); END IF;
      IF length(coalesce(p->>'name', '')) NOT BETWEEN 2 AND 100 THEN PERFORM public.loi('Tên danh mục từ 2 đến 100 ký tự'); END IF;
      IF p_id IS NULL THEN INSERT INTO public.categories (slug, name) VALUES (p->>'slug', p->>'name') RETURNING * INTO c;
      ELSE UPDATE public.categories SET slug = p->>'slug', name = p->>'name', "updatedAt" = now() WHERE id = p_id RETURNING * INTO c; END IF;
      rid := c.id; kq := to_jsonb(c) || jsonb_build_object('createdAt', public.iso(c."createdAt"), 'updatedAt', public.iso(c."updatedAt"));
    WHEN 'posts' THEN
      IF p_id IS NOT NULL THEN
        SELECT * INTO b FROM public.posts WHERE id = p_id FOR UPDATE;
        IF b.id IS NULL THEN PERFORM public.loi('Không có bài này', 'P0002'); END IF;
      END IF;
      b.slug := coalesce(p->>'slug', b.slug); b.title := coalesce(p->>'title', b.title); b.summary := coalesce(p->>'summary', b.summary); b.content := coalesce(p->>'content', b.content);
      IF p ? 'imageUrl' THEN b."imageUrl" := p->>'imageUrl'; END IF;
      b."categoryId" := coalesce((p->>'categoryId')::int, b."categoryId");
      IF coalesce(b.slug, '') !~ slug_re OR length(b.slug) > 150 THEN PERFORM public.loi('Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang'); END IF;
      IF length(coalesce(b.title, '')) NOT BETWEEN 5 AND 120 THEN PERFORM public.loi('Tiêu đề từ 5 đến 120 ký tự'); END IF;
      IF length(coalesce(b.summary, '')) NOT BETWEEN 20 AND 300 THEN PERFORM public.loi('Tóm tắt từ 20 đến 300 ký tự'); END IF;
      IF length(coalesce(b.content, '')) NOT BETWEEN 20 AND 50000 THEN PERFORM public.loi('Nội dung từ 20 đến 50.000 ký tự'); END IF;
      IF b."imageUrl" !~ '^https://[^ ]+$' THEN PERFORM public.loi('Ảnh phải là đường dẫn https'); END IF;
      IF p ? 'published' THEN
        -- đăng lại bài đã đăng thì giữ ngày đăng cũ
        b."publishedAt" := CASE WHEN (p->>'published')::boolean THEN coalesce(b."publishedAt", now()) END;
      END IF;
      IF p_id IS NULL THEN
        INSERT INTO public.posts (slug, title, summary, content, "imageUrl", "categoryId", "publishedAt", "updatedAt") VALUES (b.slug, b.title, b.summary, b.content, b."imageUrl", b."categoryId", b."publishedAt", now()) RETURNING * INTO b;
      ELSE
        UPDATE public.posts SET slug = b.slug, title = b.title, summary = b.summary, content = b.content, "imageUrl" = b."imageUrl", "categoryId" = b."categoryId", "publishedAt" = b."publishedAt", "updatedAt" = now() WHERE id = p_id RETURNING * INTO b;
      END IF;
      rid := b.id; kq := public.json_bai_viet_qt(b);
    WHEN 'faqs' THEN
      IF p_id IS NOT NULL THEN SELECT * INTO f FROM public.faqs WHERE id = p_id FOR UPDATE; END IF;
      IF p_id IS NOT NULL AND f.id IS NULL THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
      f."group" := coalesce(p->>'group', f."group"); f.question := coalesce(p->>'question', f.question); f.answer := coalesce(p->>'answer', f.answer); f."order" := coalesce((p->>'order')::int, f."order", 0);
      IF length(coalesce(f."group", '')) NOT BETWEEN 2 AND 100 OR length(coalesce(f.question, '')) NOT BETWEEN 5 AND 300 OR length(coalesce(f.answer, '')) NOT BETWEEN 5 AND 5000 OR f."order" NOT BETWEEN 0 AND 1000 THEN
        PERFORM public.loi('Nhóm 2-100 ký tự, câu hỏi 5-300 ký tự, trả lời 5-5000 ký tự, thứ tự 0-1000'); END IF;
      IF p_id IS NULL THEN INSERT INTO public.faqs ("group", question, answer, "order") VALUES (f."group", f.question, f.answer, f."order") RETURNING * INTO f;
      ELSE UPDATE public.faqs SET "group" = f."group", question = f.question, answer = f.answer, "order" = f."order", "updatedAt" = now() WHERE id = p_id RETURNING * INTO f; END IF;
      rid := f.id; kq := to_jsonb(f) || jsonb_build_object('createdAt', public.iso(f."createdAt"), 'updatedAt', public.iso(f."updatedAt"));
    END CASE;
  EXCEPTION
    WHEN unique_violation THEN IF SQLERRM LIKE '%_key%' THEN PERFORM public.loi('Đường dẫn (slug) đã được dùng', '23505'); ELSE RAISE; END IF;
    WHEN foreign_key_violation THEN PERFORM public.loi('Danh mục đang có bài viết hoặc không tồn tại', '23505');
  END;
  IF rid IS NULL THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky((CASE WHEN p_id IS NULL THEN 'CREATE_' ELSE 'UPDATE_' END) || CASE p_loai WHEN 'categories' THEN 'CATEGORY' WHEN 'posts' THEN 'POST' ELSE 'FAQ' END,
    CASE p_loai WHEN 'categories' THEN 'Category' WHEN 'posts' THEN 'Post' ELSE 'Faq' END, rid::text);
  RETURN kq;
END $$;

CREATE FUNCTION public.cms_xoa(p_loai text, p_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  BEGIN
    CASE p_loai
      WHEN 'categories' THEN DELETE FROM public.categories WHERE id = p_id;
      WHEN 'posts' THEN DELETE FROM public.posts WHERE id = p_id;
      WHEN 'faqs' THEN DELETE FROM public.faqs WHERE id = p_id;
    END CASE;
    IF NOT FOUND THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  EXCEPTION WHEN foreign_key_violation THEN PERFORM public.loi('Danh mục đang có bài viết hoặc không tồn tại', '23505');
  END;
  PERFORM public.ghi_nhat_ky('DELETE_' || CASE p_loai WHEN 'categories' THEN 'CATEGORY' WHEN 'posts' THEN 'POST' ELSE 'FAQ' END,
    CASE p_loai WHEN 'categories' THEN 'Category' WHEN 'posts' THEN 'Post' ELSE 'Faq' END, p_id::text);
END $$;

CREATE FUNCTION public.cms_luu_cai_dat(p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE k text; v text; mau jsonb := jsonb_build_object(
  'hotline', '^(0|\+84)[0-9 .]{8,13}$', 'address', '^.{10,300}$', 'zalo', '^((0|\+84)[0-9 .]{8,13}|https://zalo\.me/\S+)$',
  'email', '^[^@\s]+@[^@\s]+\.[^@\s]+$', 'facebook', '^https://\S+$', 'logo_url', '^https://\S+$');
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  FOR k, v IN SELECT key, btrim(value) FROM jsonb_each_text(p) WHERE mau ? key LOOP
    IF coalesce(v, '') !~ (mau->>k) THEN PERFORM public.loi(format('Giá trị của "%s" không hợp lệ', k)); END IF;
    INSERT INTO public.settings (key, value) VALUES (k, v) ON CONFLICT (key) DO UPDATE SET value = excluded.value, "updatedAt" = now();
  END LOOP;
  PERFORM public.ghi_nhat_ky('UPDATE_SETTINGS', 'Setting', 'settings', p);
  RETURN public.cms_doc('settings');
END $$;

CREATE FUNCTION public.cms_luu_moc_dat(p_code text, p_transmission text, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE q public.dat_requirements; cu jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF coalesce((p->>'minKm')::int NOT BETWEEN 1 AND 5000, true) OR coalesce((p->>'minHours')::int NOT BETWEEN 1 AND 500, true) OR p->>'requiresNight' IS NULL THEN
    PERFORM public.loi('Mốc km từ 1 đến 5000, mốc giờ từ 1 đến 500'); END IF;
  SELECT to_jsonb(x) - 'createdAt' - 'updatedAt' INTO cu FROM public.dat_requirements x WHERE x."licenseClassCode" = p_code AND x.transmission::text = p_transmission FOR UPDATE;
  IF cu IS NULL THEN PERFORM public.loi('Không có mốc DAT cho hạng và loại số này', 'P0002'); END IF;
  UPDATE public.dat_requirements SET "minKm" = (p->>'minKm')::int, "minHours" = (p->>'minHours')::int, "requiresNight" = (p->>'requiresNight')::boolean, "updatedAt" = now()
    WHERE "licenseClassCode" = p_code AND transmission::text = p_transmission RETURNING * INTO q;
  PERFORM public.ghi_nhat_ky('UPDATE_DAT_REQUIREMENT', 'DatRequirement', p_code || ':' || p_transmission, jsonb_build_object('before', cu, 'after', p));
  RETURN to_jsonb(q) || jsonb_build_object('createdAt', public.iso(q."createdAt"), 'updatedAt', public.iso(q."updatedAt"));
END $$;

-- ===== Báo cáo, nhật ký =====
CREATE FUNCTION public.gio_vn(t timestamp) RETURNS timestamp LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT t AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh'
$$;

CREATE FUNCTION public.dau_thang(p_back int) RETURNS timestamp LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT ((date_trunc('month', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') - make_interval(months => p_back - 1)) AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'UTC'
$$;

CREATE FUNCTION public.bc_tong_quan() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE vai text := public.auth_role(); dau timestamp := public.dau_thang(1); ts jsonb; tc jsonb; dt jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'CONSULTANT', 'ACCOUNTANT');
  IF vai <> 'ACCOUNTANT' THEN
    ts := jsonb_build_object(
      'byStatus', coalesce((SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*) n FROM public.registrations GROUP BY 1) x), '{}'),
      'newThisMonth', (SELECT count(*) FROM public.registrations WHERE "createdAt" >= dau),
      'openConsultations', (SELECT count(*) FROM public.consultations WHERE NOT handled));
  END IF;
  IF vai <> 'CONSULTANT' THEN
    SELECT jsonb_build_object(
      'revenueThisMonth', coalesce((SELECT jsonb_object_agg(channel, s) FROM (SELECT channel, sum(amount) s FROM public.payments WHERE status = 'PAID' AND "paidAt" >= dau GROUP BY 1) x), '{}'),
      'pendingPayos', (SELECT count(*) FROM public.payments WHERE status = 'PENDING' AND channel = 'PAYOS'),
      'debt', coalesce(sum(d), 0), 'debtors', count(*) FILTER (WHERE d > 0))
      INTO tc FROM (SELECT (public.thanh_toan_tom_tat(id)->>'debt')::int d FROM public.registrations WHERE status NOT IN ('CANCELLED', 'REJECTED')) z;
  END IF;
  IF vai = 'ADMIN' THEN
    dt := jsonb_build_object(
      'students', (SELECT count(*) FROM public.enrollments WHERE status = 'STUDYING'),
      'teachers', (SELECT count(*) FROM public.users WHERE role = 'TEACHER' AND "isActive"),
      'practiceThisMonth', (SELECT count(*) FROM public.practice_sessions WHERE "createdAt" >= dau),
      'datUnverified', (SELECT count(*) FROM public.dat_sessions WHERE verification = 'UNVERIFIED'));
  END IF;
  RETURN jsonb_build_object('admissions', ts, 'finance', tc, 'training', dt);
END $$;

CREATE FUNCTION public.bc_quan_tri(p_months int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE f timestamp;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  p_months := coalesce(p_months, 12);
  IF p_months NOT IN (6, 12, 24) THEN PERFORM public.loi('Chỉ xem 6, 12 hoặc 24 tháng'); END IF;
  f := public.dau_thang(p_months);
  RETURN jsonb_build_object('from', public.iso(f),
    'admissions', jsonb_build_object(
      'registrations', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("createdAt"), 'YYYY-MM') thang, NULL::text "key", count(*) value FROM public.registrations WHERE "createdAt" >= f GROUP BY 1) x),
      'consultations', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("createdAt"), 'YYYY-MM') thang, NULL::text "key", count(*) value FROM public.consultations WHERE "createdAt" >= f GROUP BY 1) x),
      'byStatus', (SELECT coalesce(jsonb_agg(x), '[]') FROM (SELECT status "key", count(*) value FROM public.registrations GROUP BY 1) x)),
    'learning', jsonb_build_object(
      'lessons', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("completedAt"), 'YYYY-MM') thang, NULL::text "key", count(*) value FROM public.student_lesson_progress WHERE "completedAt" >= f GROUP BY 1) x),
      'exams', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("submittedAt"), 'YYYY-MM') thang, CASE WHEN passed THEN 'PASSED' ELSE 'FAILED' END "key", count(*) value FROM public.exam_attempts WHERE "submittedAt" >= f GROUP BY 1, 2) x),
      'enrollments', (SELECT coalesce(jsonb_agg(x), '[]') FROM (SELECT status "key", count(*) value FROM public.enrollments GROUP BY 1) x)),
    'practice', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("createdAt"), 'YYYY-MM') thang, attendance::text "key", count(*) value FROM public.practice_sessions WHERE "createdAt" >= f GROUP BY 1, 2) x),
    'dat', jsonb_build_object(
      'km', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("startedAt"), 'YYYY-MM') thang, CASE WHEN source = 'MANUAL' THEN 'MANUAL' WHEN verification = 'VERIFIED' THEN 'VERIFIED' ELSE 'UNVERIFIED' END "key", (sum("distanceMeters") / 1000.0)::float8 value FROM public.dat_sessions WHERE verification <> 'REJECTED' AND "startedAt" >= f GROUP BY 1, 2) x),
      'sessions', (SELECT coalesce(jsonb_agg(x), '[]') FROM (SELECT source, verification, count(*) value FROM public.dat_sessions GROUP BY 1, 2) x)),
    'revenue', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("paidAt"), 'YYYY-MM') thang, channel::text "key", sum(amount)::float8 value FROM public.payments WHERE status = 'PAID' AND "paidAt" >= f GROUP BY 1, 2) x));
END $$;

CREATE FUNCTION public.nhat_ky_danh_sach(p_actor int DEFAULT NULL, p_action text DEFAULT NULL, p_from date DEFAULT NULL, p_to date DEFAULT NULL, p_page int DEFAULT 1) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE kq jsonb; tong int; trang int := greatest(coalesce(p_page, 1), 1);
  tu timestamp := (p_from::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'UTC';
  den timestamp := ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'UTC';
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT count(*) INTO tong FROM public.audit_logs a WHERE (p_actor IS NULL OR a."actorId" = p_actor) AND (p_action IS NULL OR a.action = p_action) AND (tu IS NULL OR a."createdAt" >= tu) AND (den IS NULL OR a."createdAt" < den);
  SELECT coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('createdAt', public.iso(x."createdAt"),
      'actor', (SELECT jsonb_build_object('name', u.name, 'email', u.email, 'role', u.role) FROM public.users u WHERE u.id = x."actorId")) ORDER BY x.id DESC), '[]') INTO kq
    FROM (SELECT * FROM public.audit_logs a WHERE (p_actor IS NULL OR a."actorId" = p_actor) AND (p_action IS NULL OR a.action = p_action) AND (tu IS NULL OR a."createdAt" >= tu) AND (den IS NULL OR a."createdAt" < den)
      ORDER BY a.id DESC OFFSET (trang - 1) * 50 LIMIT 50) x;
  RETURN jsonb_build_object('rows', kq, 'total', tong, 'page', trang, 'pageSize', 50);
END $$;

CREATE FUNCTION public.nhat_ky_bo_loc() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN jsonb_build_object(
    'actions', coalesce((SELECT jsonb_agg(action ORDER BY action) FROM (SELECT DISTINCT action FROM public.audit_logs) x), '[]'),
    'users', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'role', role) ORDER BY name) FROM public.users WHERE id IN (SELECT "actorId" FROM public.audit_logs)), '[]'));
END $$;

-- ===== Nhắc nhở (BR18). reminder_logs unique (type, targetId, userId) chống gửi trùng =====
CREATE FUNCTION public.hom_nay_vn() RETURNS date LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
$$;

CREATE FUNCTION public.nhac_mot(p_type public."ReminderType", p_target int, p_user int, p_title text, p_body text) RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE log_id int; n int;
BEGIN
  INSERT INTO public.reminder_logs (type, "targetId", "userId") VALUES (p_type, p_target, p_user) ON CONFLICT DO NOTHING RETURNING id INTO log_id;
  IF log_id IS NULL THEN RETURN 0; END IF;
  INSERT INTO public.notifications (title, body) VALUES (p_title, p_body) RETURNING id INTO n;
  INSERT INTO public.notification_recipients ("notificationId", "userId", "emailStatus") VALUES (n, p_user, 'PENDING');
  UPDATE public.reminder_logs SET "notificationId" = n WHERE id = log_id;
  RETURN 1;
END $$;

CREATE FUNCTION public.chay_nhac_nho() RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r record; gui int := 0; hn date := public.hom_nay_vn(); now_utc timestamp := now() AT TIME ZONE 'UTC'; dot2 jsonb;
BEGIN
  FOR r IN
    SELECT l.id, l."startsAt", u.uid FROM public.practice_schedules l
      JOIN public.enrollments e ON e.id = l."enrollmentId" JOIN public.student_profiles s ON s.id = e."studentId" JOIN public.teacher_profiles t ON t.id = l."teacherId",
      LATERAL (VALUES (s."userId"), (t."userId")) u(uid)
    WHERE l.status <> 'CANCELLED' AND l."startsAt" > now_utc AND l."startsAt" <= now_utc + interval '1 day'
  LOOP
    gui := gui + public.nhac_mot('SCHEDULE_UPCOMING', r.id, r.uid, 'Sắp đến giờ thực hành', 'Buổi thực hành lúc ' || to_char(public.gio_vn(r."startsAt"), 'HH24:MI "ngày" DD/MM/YYYY') || '.');
  END LOOP;
  FOR r IN
    SELECT g.id, g."installment2DueDate" han, s."userId" uid FROM public.registrations g
      JOIN public.enrollments e ON e."registrationId" = g.id JOIN public.student_profiles s ON s.id = e."studentId"
    WHERE g."installment2DueDate" BETWEEN hn AND hn + 10 AND e.status IN ('STUDYING', 'EXAMINING', 'COMPLETED') AND g.status <> 'CANCELLED'
  LOOP
    dot2 := public.thanh_toan_tom_tat(r.id)->'items'->1;
    CONTINUE WHEN dot2 IS NULL OR (dot2->>'paid')::boolean;
    gui := gui + public.nhac_mot((CASE WHEN r.han - hn <= 3 THEN 'TUITION_50_DUE_3D' ELSE 'TUITION_50_DUE_10D' END)::public."ReminderType", r.id, r.uid, 'Nhắc đóng học phí đợt 2',
      format('Học phí đợt 2 (%sđ) đến hạn ngày %s.', replace(to_char((dot2->>'amount')::int, 'FM999,999,999'), ',', '.'), to_char(r.han, 'DD/MM/YYYY')));
  END LOOP;
  RETURN gui;
END $$;

CREATE FUNCTION public.nhac_nho_chay_ngay() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'ACCOUNTANT');
  RETURN jsonb_build_object('sent', public.chay_nhac_nho());
END $$;

CREATE FUNCTION public.nhac_nho_canh_bao() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE hn date := public.hom_nay_vn();
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'ACCOUNTANT');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'fullName', x."fullName", 'phone', x.phone,
      'dueDate', public.iso(x.han::timestamp), 'amount', (x.dot2->>'amount')::int, 'daysLeft', x.han - hn) ORDER BY x.han)
    FROM (SELECT g.id, g.code, g."fullName", g.phone, g."installment2DueDate" han, public.thanh_toan_tom_tat(g.id)->'items'->1 dot2
      FROM public.registrations g JOIN public.enrollments e ON e."registrationId" = g.id
      WHERE g."installment2DueDate" <= hn + 10 AND e.status IN ('STUDYING', 'EXAMINING', 'COMPLETED') AND g.status <> 'CANCELLED'
      ORDER BY g."installment2DueDate" LIMIT 500) x
    WHERE x.dot2 IS NOT NULL AND NOT (x.dot2->>'paid')::boolean), '[]');
END $$;

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Thông báo trong web luôn được tạo bằng SQL; phần email chỉ gọi Edge Function khi Vault đã có
-- reminders_cron_url và cron_secret (đặt tay lúc triển khai, không nằm trong Git).
CREATE FUNCTION public.reminders_cron() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE url text; bi_mat text;
BEGIN
  PERFORM public.chay_nhac_nho();
  SELECT decrypted_secret INTO url FROM vault.decrypted_secrets WHERE name = 'reminders_cron_url';
  SELECT decrypted_secret INTO bi_mat FROM vault.decrypted_secrets WHERE name = 'cron_secret';
  IF url IS NOT NULL AND bi_mat IS NOT NULL THEN
    PERFORM net.http_post(url := url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', bi_mat), body := '{}'::jsonb);
  END IF;
END $$;

SELECT cron.schedule('reminders-cron', '0 * * * *', 'SELECT public.reminders_cron()');

DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig, p.proname FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = ANY (array[
    'json_bai_viet_qt','cms_doc','cms_luu','cms_xoa','cms_luu_cai_dat','cms_luu_moc_dat','gio_vn','dau_thang',
    'bc_tong_quan','bc_quan_tri','nhat_ky_danh_sach','nhat_ky_bo_loc',
    'hom_nay_vn','nhac_mot','chay_nhac_nho','nhac_nho_chay_ngay','nhac_nho_canh_bao','reminders_cron'])
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    IF f.proname ~ '^(cms_|bc_|nhat_ky_|nhac_nho_)' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig); END IF;
    IF f.proname = 'chay_nhac_nho' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig); END IF;
  END LOOP;
END $$;
