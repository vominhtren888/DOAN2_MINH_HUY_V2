-- Cập nhật giá thuê sân tập sa hình thêm theo từng hạng (BR16):
-- Hạng B: 400.000đ/giờ | Hạng C1: 500.000đ/giờ

INSERT INTO public.settings (key, value, "updatedAt") VALUES
  ('extra_practice_fee', '400000', now()),
  ('extra_practice_fee_b', '400000', now()),
  ('extra_practice_fee_c1', '500000', now())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now();

-- Giữ security_invoker = true và thu hồi quyền đọc trực tiếp (Security Advisor 0010)
CREATE OR REPLACE VIEW public.cong_khai_settings WITH (security_invoker = true) AS
SELECT key, value
FROM public.settings
WHERE key = ANY (ARRAY[
  'center_name','address','hotline','working_hours','teacher',
  'intake_schedule','duration','extra_practice_fee',
  'extra_practice_fee_b','extra_practice_fee_c1',
  'legal_updated_at','email','zalo','facebook','logo_url'
]);
REVOKE ALL ON public.cong_khai_settings FROM anon, authenticated;

-- Học viên đặt tập sa hình thêm: tính đơn giá theo hạng của khóa học (B: 400.000đ, C1: 500.000đ)
CREATE OR REPLACE FUNCTION public.tap_them_dat(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_da_kich_hoat(); b public.extra_practice_bookings; h record; gia text;
BEGIN
  b."startsAt" := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
  b.hours := (p->>'hours')::int;
  IF b."startsAt" IS NULL OR b."startsAt" <= (now() AT TIME ZONE 'UTC') THEN PERFORM public.loi('Chỉ đặt được giờ trong tương lai'); END IF;
  IF b.hours IS NULL OR b.hours NOT BETWEEN 1 AND 4 THEN PERFORM public.loi('Số giờ từ 1 đến 4'); END IF;
  IF length(p->>'note') > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;
  SELECT e.id, e.status, c."licenseClassCode" code, c.transmission INTO h FROM public.enrollments e
    JOIN public.student_profiles s ON s.id = e."studentId" JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId"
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
    PERFORM public.loi('Xe không tồn tại, đã ngừng sử dụng hoặc không đúng hạng, loại số'); END IF;
  -- số tiền do server tính từ giá theo hạng trong settings
  INSERT INTO public.extra_practice_bookings ("enrollmentId", "startsAt", "endsAt", hours, "hourlyRate", amount, "vehicleId", "studentNote")
    VALUES (h.id, b."startsAt", b."startsAt" + make_interval(hours => b.hours), b.hours, gia::int, gia::int * b.hours, b."vehicleId", nullif(btrim(p->>'note'), '')) RETURNING * INTO b;
  PERFORM public.ghi_nhat_ky('CREATE_EXTRA_BOOKING', 'ExtraPracticeBooking', b.id::text, jsonb_build_object('hours', b.hours, 'amount', b.amount));
  RETURN public.json_dat_them(b);
END $function$;

-- Cho phép Admin cập nhật giá thuê sân tập sa hình theo hạng B/C1
CREATE OR REPLACE FUNCTION public.cms_luu_cai_dat(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE k text; v text; cu jsonb; moi jsonb; mau jsonb := jsonb_build_object(
  'hotline', '^(0|\+84)[0-9 .]{8,13}$', 'address', '^.{10,300}$', 'zalo', '^((0|\+84)[0-9 .]{8,13}|https://zalo\.me/\S+)$',
  'email', '^[^@\s]+@[^@\s]+\.[^@\s]+$', 'facebook', '^https://\S+$', 'logo_url', '^https://\S+$',
  'extra_practice_fee_b', '^[1-9][0-9]{4,7}$', 'extra_practice_fee_c1', '^[1-9][0-9]{4,7}$');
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
END $function$;

-- Đồng bộ nội dung FAQ, bài viết tin tức và đơn tập thêm PENDING của học viên hạng B
UPDATE public.faqs
SET answer = 'Giờ tập sa hình thêm ngoài gói tính 400.000đ/giờ đối với hạng B và 500.000đ/giờ đối với hạng C1.',
    "updatedAt" = now()
WHERE id = 5 AND answer ILIKE '%500.000%';

UPDATE public.posts
SET content = replace(content, 'Mỗi giờ tập sa hình thêm ngoài gói là 500.000đ.', 'Giá thuê sân tập sa hình thêm ngoài gói: hạng B 400.000đ/giờ, hạng C1 500.000đ/giờ.'),
    "updatedAt" = now()
WHERE id = 1 AND content ILIKE '%500.000%';

UPDATE public.extra_practice_bookings
SET "hourlyRate" = 400000,
    amount = 400000 * hours,
    "updatedAt" = now()
WHERE id = 1 AND status = 'PENDING';
