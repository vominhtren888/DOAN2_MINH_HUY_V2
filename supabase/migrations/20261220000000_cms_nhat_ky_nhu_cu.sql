-- Đối chiếu bản NestJS (Lệnh 4C): nhật ký CMS ghi lại nội dung thay đổi (`after`) như API cũ; trước đây trang Nhật ký hiện trống.
-- Chỉ đổi lời gọi ghi_nhat_ky, phần còn lại chép nguyên từ 20261219030000.

CREATE OR REPLACE FUNCTION public.cms_luu(p_loai text, p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
    CASE p_loai WHEN 'categories' THEN 'Category' WHEN 'posts' THEN 'Post' ELSE 'Faq' END, rid::text,
    CASE WHEN p_loai = 'categories' THEN p
         WHEN p_loai = 'posts' AND p_id IS NULL THEN jsonb_build_object('slug', p->>'slug', 'title', p->>'title', 'published', coalesce((p->>'published')::boolean, false))
         WHEN p_loai = 'posts' THEN jsonb_build_object('fields', coalesce((SELECT jsonb_agg(x) FROM jsonb_object_keys(p - 'published') x), '[]')) || CASE WHEN p ? 'published' THEN jsonb_build_object('published', p->'published') ELSE '{}' END
         WHEN p_id IS NULL THEN jsonb_build_object('group', p->>'group', 'question', p->>'question')
         ELSE jsonb_build_object('fields', coalesce((SELECT jsonb_agg(x) FROM jsonb_object_keys(p) x), '[]')) END);
  RETURN kq;
END $$;

CREATE OR REPLACE FUNCTION public.cms_xoa(p_loai text, p_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
    CASE p_loai WHEN 'categories' THEN 'Category' WHEN 'posts' THEN 'Post' ELSE 'Faq' END, p_id::text, '{}');
END $$;

CREATE OR REPLACE FUNCTION public.cms_luu_cai_dat(p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE k text; v text; cu jsonb; moi jsonb; mau jsonb := jsonb_build_object(
  'hotline', '^(0|\+84)[0-9 .]{8,13}$', 'address', '^.{10,300}$', 'zalo', '^((0|\+84)[0-9 .]{8,13}|https://zalo\.me/\S+)$',
  'email', '^[^@\s]+@[^@\s]+\.[^@\s]+$', 'facebook', '^https://\S+$', 'logo_url', '^https://\S+$');
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT coalesce(jsonb_object_agg(key, value), '{}') INTO cu FROM public.settings WHERE mau ? key AND p ? key;
  SELECT coalesce(jsonb_object_agg(key, btrim(value)), '{}') INTO moi FROM jsonb_each_text(p) WHERE mau ? key;
  FOR k, v IN SELECT key, btrim(value) FROM jsonb_each_text(p) WHERE mau ? key LOOP
    IF coalesce(v, '') !~ (mau->>k) THEN PERFORM public.loi(format('Giá trị của "%s" không hợp lệ', k)); END IF;
    INSERT INTO public.settings (key, value) VALUES (k, v) ON CONFLICT (key) DO UPDATE SET value = excluded.value, "updatedAt" = now();
  END LOOP;
  PERFORM public.ghi_nhat_ky('UPDATE_SETTINGS', 'Setting', (SELECT coalesce(string_agg(x, ','), '') FROM jsonb_object_keys(moi) x), jsonb_build_object('before', cu, 'after', moi));
  RETURN public.cms_doc('settings');
END $$;
