-- Cấu hình giao diện ngày lễ tự động (Tết Dương lịch, Tết Nguyên Đán, Valentine, 8/3, Giỗ Tổ,
-- 30/4-1/5, Trung thu, 2/9, 20/10, 20/11, Noel) và tùy chỉnh từ Admin.
-- Tái sử dụng bảng public.cau_hinh_he_thong sẵn có (không tạo bảng mới).

INSERT INTO public.cau_hinh_he_thong (key, value) VALUES
  ('holiday_mode', 'auto'),
  ('holiday_theme', 'default'),
  ('holiday_effects', 'on'),
  ('holiday_sound', 'on'),
  ('holiday_greeting', '')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE VIEW public.cong_khai_settings
  WITH (security_invoker = true) AS
SELECT key, value
FROM public.cau_hinh_he_thong
WHERE key = ANY (ARRAY[
  'center_name'::text,
  'address'::text,
  'hotline'::text,
  'working_hours'::text,
  'teacher'::text,
  'intake_schedule'::text,
  'duration'::text,
  'extra_practice_fee'::text,
  'extra_practice_fee_b'::text,
  'extra_practice_fee_c1'::text,
  'legal_updated_at'::text,
  'email'::text,
  'zalo'::text,
  'facebook'::text,
  'logo_url'::text,
  'holiday_mode'::text,
  'holiday_theme'::text,
  'holiday_effects'::text,
  'holiday_sound'::text,
  'holiday_greeting'::text
]);

CREATE OR REPLACE FUNCTION public.cms_doc(p_loai text, p_id integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p public.bai_viet;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  CASE p_loai
  WHEN 'categories' THEN
    RETURN coalesce((SELECT jsonb_agg(to_jsonb(c) || jsonb_build_object('createdAt', public.iso(c."createdAt"), 'updatedAt', public.iso(c."updatedAt"), '_count', jsonb_build_object('posts', (SELECT count(*) FROM public.bai_viet x WHERE x."categoryId" = c.id))) ORDER BY c.name) FROM public.danh_muc_bai_viet c), '[]');
  WHEN 'posts' THEN
    IF p_id IS NULL THEN RETURN coalesce((SELECT jsonb_agg(public.json_bai_viet_qt(x) ORDER BY x."updatedAt" DESC) FROM public.bai_viet x), '[]'); END IF;
    SELECT * INTO p FROM public.bai_viet WHERE id = p_id;
    IF p.id IS NULL THEN PERFORM public.loi('Không có bài này', 'P0002'); END IF;
    RETURN public.json_bai_viet_qt(p) || jsonb_build_object('content', p.content);
  WHEN 'faqs' THEN
    RETURN coalesce((SELECT jsonb_agg(to_jsonb(f) || jsonb_build_object('createdAt', public.iso(f."createdAt"), 'updatedAt', public.iso(f."updatedAt")) ORDER BY f."group", f."order") FROM public.cau_hoi_thuong_gap f), '[]');
  WHEN 'settings' THEN
    RETURN (SELECT jsonb_object_agg(k, coalesce((SELECT value FROM public.cau_hinh_he_thong WHERE key = k), '')) FROM unnest(array['hotline', 'address', 'zalo', 'email', 'facebook', 'logo_url', 'holiday_mode', 'holiday_theme', 'holiday_effects', 'holiday_sound', 'holiday_greeting']) k);
  WHEN 'dat-requirements' THEN
    RETURN coalesce((SELECT jsonb_agg(to_jsonb(q) || jsonb_build_object('createdAt', public.iso(q."createdAt"), 'updatedAt', public.iso(q."updatedAt")) ORDER BY q."licenseClassCode", q.transmission) FROM public.dinh_muc_dat q), '[]');
  END CASE;
END $function$;

CREATE OR REPLACE FUNCTION public.cms_luu_cai_dat(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE k text; v text; cu jsonb; moi jsonb; mau jsonb := jsonb_build_object(
  'hotline', '^(0|\+84)[0-9 .]{8,13}$',
  'address', '^.{10,300}$',
  'zalo', '^((0|\+84)[0-9 .]{8,13}|https://zalo\.me/\S+)$',
  'email', '^[^@\s]+@[^@\s]+\.[^@\s]+$',
  'facebook', '^https://\S+$',
  'logo_url', '^https://\S+$',
  'extra_practice_fee_b', '^[1-9][0-9]{4,7}$',
  'extra_practice_fee_c1', '^[1-9][0-9]{4,7}$',
  'holiday_mode', '^(auto|manual)$',
  'holiday_theme', '^(default|tet_duong_lich|tet_nguyen_dan|valentine|phu_nu_8_3|gio_to|dai_le_30_4|trung_thu|quoc_khanh|phu_nu_20_10|nha_giao|noel)$',
  'holiday_effects', '^(on|off)$',
  'holiday_sound', '^(on|off)$',
  'holiday_greeting', '^.{0,140}$');
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT coalesce(jsonb_object_agg(key, value), '{}') INTO cu FROM public.cau_hinh_he_thong WHERE mau ? key AND p ? key;
  SELECT coalesce(jsonb_object_agg(key, btrim(value)), '{}') INTO moi FROM jsonb_each_text(p) WHERE mau ? key;
  FOR k, v IN SELECT key, btrim(value) FROM jsonb_each_text(p) WHERE mau ? key LOOP
    IF coalesce(v, '') !~ (mau->>k) THEN PERFORM public.loi(format('Giá trị của "%s" không hợp lệ', k)); END IF;
    INSERT INTO public.cau_hinh_he_thong (key, value) VALUES (k, v) ON CONFLICT (key) DO UPDATE SET value = excluded.value, "updatedAt" = now();
  END LOOP;
  PERFORM public.ghi_nhat_ky('UPDATE_SETTINGS', 'Setting', (SELECT coalesce(string_agg(x, ','), '') FROM jsonb_object_keys(moi) x), jsonb_build_object('before', cu, 'after', moi));
  RETURN public.cms_doc('settings');
END $function$;
