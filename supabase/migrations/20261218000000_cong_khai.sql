-- Mốc B: dữ liệu công khai cho khách (anon), đúng dạng JSON của /api/public/* cũ. Chỉ đọc view cong_khai_*.
-- Timestamp trong DB là "without time zone" (UTC); Prisma cũ trả ISO có Z nên giữ nguyên bằng iso().
CREATE FUNCTION public.iso(t timestamp) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT to_char(t, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;
GRANT EXECUTE ON FUNCTION public.iso(timestamp) TO anon, authenticated;

CREATE FUNCTION public.cong_khai_site_info() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb) FROM public.cong_khai_settings
$$;

-- p_code null: mảng mọi hạng; có p_code: một đối tượng (null nếu không có)
CREATE FUNCTION public.cong_khai_khoa_hoc(p_code text DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH k AS (
    SELECT l.code, jsonb_build_object('code', l.code, 'name', l.name, 'vehicles', l.vehicles, 'minAge', l."minAge", 'validityYears', l."validityYears",
      'trainingHoursManual', l."trainingHoursManual", 'trainingHoursAuto', l."trainingHoursAuto", 'trainingKm', l."trainingKm",
      'courses', coalesce((SELECT jsonb_agg(jsonb_build_object('transmission', c.transmission, 'tuition', c.tuition, 'description', c.description,
          'installments', coalesce((SELECT jsonb_agg(jsonb_build_object('order', f."order", 'amount', f.amount, 'dueNote', f."dueNote") ORDER BY f."order")
                                      FROM public.cong_khai_fee_installments f WHERE f."courseId" = c.id), '[]'::jsonb)) ORDER BY c.transmission)
                    FROM public.cong_khai_courses c WHERE c."licenseClassCode" = l.code), '[]'::jsonb),
      'datRequirements', coalesce((SELECT jsonb_agg(jsonb_build_object('transmission', d.transmission, 'minKm', d."minKm", 'minHours', d."minHours", 'requiresNight', d."requiresNight") ORDER BY d.transmission)
                    FROM public.cong_khai_dat_requirements d WHERE d."licenseClassCode" = l.code), '[]'::jsonb)) AS j
      FROM public.cong_khai_license_classes l WHERE p_code IS NULL OR l.code = upper(p_code))
  SELECT CASE WHEN p_code IS NULL THEN coalesce((SELECT jsonb_agg(j ORDER BY code) FROM k), '[]'::jsonb) ELSE (SELECT j FROM k) END
$$;

CREATE FUNCTION public.cong_khai_khai_giang() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'licenseClassCode', "licenseClassCode", 'startDate', to_char("startDate", 'YYYY-MM-DD"T00:00:00.000Z"')) ORDER BY "startDate"), '[]'::jsonb)
  FROM public.intakes WHERE status = 'OPEN' AND "startDate" >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
$$;

-- Bài viết: p_slug có giá trị = chi tiết (null nếu không có); p_q = tìm không dấu (unaccent) trong tiêu đề, tóm tắt, nội dung; tối đa 50 bài
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;
CREATE FUNCTION public.cong_khai_bai_viet(p_slug text DEFAULT NULL, p_q text DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH b AS (
    SELECT p."publishedAt", jsonb_build_object('slug', p.slug, 'title', p.title, 'summary', p.summary, 'imageUrl', p."imageUrl", 'publishedAt', public.iso(p."publishedAt"),
             'category', (SELECT jsonb_build_object('slug', c.slug, 'name', c.name) FROM public.cong_khai_categories c WHERE c.id = p."categoryId")) AS j, p.content, p.slug, p.title, p.summary
      FROM public.cong_khai_posts p
     WHERE (p_slug IS NULL OR p.slug = p_slug)
       AND (nullif(btrim(p_q), '') IS NULL OR lower(extensions.unaccent(replace(replace(p.title || ' ' || coalesce(p.summary, '') || ' ' || p.content, 'đ', 'd'), 'Đ', 'D')))
              LIKE '%' || lower(extensions.unaccent(replace(replace(left(btrim(p_q), 100), 'đ', 'd'), 'Đ', 'D'))) || '%'))
  SELECT CASE WHEN p_slug IS NOT NULL THEN (SELECT j || jsonb_build_object('content', content) FROM b LIMIT 1)
              ELSE coalesce((SELECT jsonb_agg(j ORDER BY "publishedAt" DESC) FROM (SELECT * FROM b ORDER BY "publishedAt" DESC LIMIT 50) x), '[]'::jsonb) END
$$;

CREATE FUNCTION public.cong_khai_faqs_json() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'group', "group", 'question', question, 'answer', answer) ORDER BY "group", "order"), '[]'::jsonb) FROM public.cong_khai_faqs
$$;

REVOKE EXECUTE ON FUNCTION public.cong_khai_site_info(), public.cong_khai_khoa_hoc(text), public.cong_khai_khai_giang(), public.cong_khai_bai_viet(text, text), public.cong_khai_faqs_json() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cong_khai_site_info(), public.cong_khai_khoa_hoc(text), public.cong_khai_khai_giang(), public.cong_khai_bai_viet(text, text), public.cong_khai_faqs_json() TO anon, authenticated;
