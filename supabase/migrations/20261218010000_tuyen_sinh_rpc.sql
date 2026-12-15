-- Mốc B: RPC tuyển sinh. security definer + search_path = '' + tự kiểm vai trò đầu hàm; không tin user id từ client.

-- Ghi nhật ký kiểm toán (audit_logs không cho authenticated INSERT trực tiếp)
CREATE FUNCTION public.ghi_nhat_ky(p_action text, p_entity text, p_entity_id text, p_after jsonb DEFAULT NULL) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.audit_logs ("actorId", action, entity, "entityId", after) VALUES (public.auth_user_id(), p_action, p_entity, p_entity_id, p_after)
$$;
REVOKE EXECUTE ON FUNCTION public.ghi_nhat_ky(text, text, text, jsonb) FROM PUBLIC, anon, authenticated;

-- docs/DATABASE.md 11.2: trạng thái tiếp theo; cột 2 = chỉ ADMIN được chuyển. APPROVED -> ASSIGNED chỉ qua ghi danh.
CREATE FUNCTION public.ho_so_trang_thai_tiep(p_status public."RegistrationStatus", p_role text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(array_agg(t.den ORDER BY t.ord), '{}') FROM (VALUES
    ('NEW','CONSULTED',false,1), ('NEW','CANCELLED',false,2),
    ('CONSULTED','DOCUMENTS_PENDING',false,1), ('CONSULTED','DOCUMENTS_RECEIVED',false,2), ('CONSULTED','CANCELLED',false,3),
    ('DOCUMENTS_PENDING','DOCUMENTS_RECEIVED',false,1), ('DOCUMENTS_PENDING','REJECTED',true,2), ('DOCUMENTS_PENDING','CANCELLED',false,3),
    ('DOCUMENTS_RECEIVED','DOCUMENTS_PENDING',false,1), ('DOCUMENTS_RECEIVED','APPROVED',true,2), ('DOCUMENTS_RECEIVED','REJECTED',true,3), ('DOCUMENTS_RECEIVED','CANCELLED',false,4),
    ('APPROVED','CANCELLED',true,1)) AS t(tu, den, chi_admin, ord)
  WHERE t.tu = p_status::text AND CASE WHEN t.chi_admin THEN p_role = 'ADMIN' ELSE p_role IN ('ADMIN', 'CONSULTANT') END
$$;

-- Đổi trạng thái + ghi registration_logs trong cùng giao dịch (dùng cho cả ghi chú: cũ = mới)
CREATE FUNCTION public.ho_so_chuyen(p_id int, p_cu public."RegistrationStatus", p_moi public."RegistrationStatus", p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_cu <> p_moi THEN UPDATE public.registrations SET status = p_moi, "updatedAt" = now() WHERE id = p_id; END IF;
  INSERT INTO public.registration_logs ("registrationId", "oldStatus", "newStatus", "changedById", note) VALUES (p_id, p_cu, p_moi, public.auth_user_id(), nullif(btrim(p_note), ''));
END $$;
REVOKE EXECUTE ON FUNCTION public.ho_so_chuyen(int, public."RegistrationStatus", public."RegistrationStatus", text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.ho_so_chuyen_trang_thai(p_id int, p_status public."RegistrationStatus", p_note text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_role text := public.auth_role(); v_cu public."RegistrationStatus";
BEGIN
  IF v_role NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT status INTO v_cu FROM public.registrations WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  IF NOT (p_status::text = ANY (public.ho_so_trang_thai_tiep(v_cu, v_role))) THEN RAISE EXCEPTION 'Không được chuyển sang trạng thái này'; END IF;
  PERFORM public.ho_so_chuyen(p_id, v_cu, p_status, p_note);
END $$;

CREATE FUNCTION public.ho_so_them_ghi_chu(p_id int, p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_cu public."RegistrationStatus";
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF nullif(btrim(p_note), '') IS NULL OR length(p_note) > 500 THEN RAISE EXCEPTION 'Ghi chú từ 1 đến 500 ký tự'; END IF;
  SELECT status INTO v_cu FROM public.registrations WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  PERFORM public.ho_so_chuyen(p_id, v_cu, v_cu, p_note);
END $$;

-- BR: xếp lớp = APPROVED -> ASSIGNED và tạo enrollments trong cùng giao dịch
CREATE FUNCTION public.ho_so_ghi_danh(p_id int, p_class_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r record; v_student int;
BEGIN
  IF public.auth_role() <> 'ADMIN' THEN RAISE EXCEPTION 'Chỉ ADMIN được xếp lớp' USING ERRCODE = '42501'; END IF;
  SELECT g.status, g.email, c."licenseClassCode" INTO r FROM public.registrations g JOIN public.courses c ON c.id = g."courseId" WHERE g.id = p_id FOR UPDATE OF g;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  IF r.status <> 'APPROVED' THEN RAISE EXCEPTION 'Hồ sơ phải được duyệt trước khi xếp lớp'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.classes WHERE id = p_class_id AND "licenseClassCode" = r."licenseClassCode") THEN RAISE EXCEPTION 'Lớp không đúng hạng của hồ sơ'; END IF;
  SELECT s.id INTO v_student FROM public.student_profiles s JOIN public.users u ON u.id = s."userId" WHERE u.email = r.email AND u.role = 'STUDENT' LIMIT 1;
  IF v_student IS NULL THEN RAISE EXCEPTION 'Tạo tài khoản học viên trước đã'; END IF;
  PERFORM public.ho_so_chuyen(p_id, 'APPROVED', 'ASSIGNED', NULL);
  INSERT INTO public.enrollments ("studentId", "registrationId", "classId") VALUES (v_student, p_id, p_class_id);
END $$;

-- Nguồn khách và lịch gọi lại: chỉ sửa khóa có mặt trong p_patch (null = xóa)
CREATE FUNCTION public.ho_so_nguon_khach(p_id int, p_patch jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  UPDATE public.registrations SET
    "leadSource" = CASE WHEN p_patch ? 'leadSource' THEN (p_patch ->> 'leadSource')::public."LeadSource" ELSE "leadSource" END,
    "nextCallbackAt" = CASE WHEN p_patch ? 'nextCallbackAt' THEN ((p_patch ->> 'nextCallbackAt')::timestamptz AT TIME ZONE 'UTC') ELSE "nextCallbackAt" END,
    "updatedAt" = now()
   WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  PERFORM public.ghi_nhat_ky('UPDATE_REGISTRATION_LEAD', 'Registration', p_id::text, p_patch);
END $$;

CREATE FUNCTION public.ho_so_danh_sach(p_status text DEFAULT NULL, p_lead text DEFAULT NULL, p_callback_due boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_het timestamp := ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 1)::timestamp - interval '7 hours' - interval '1 millisecond';
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'items', coalesce((SELECT jsonb_agg(x.j ORDER BY x.k) FROM (
        SELECT jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName", 'phone', r.phone, 'status', r.status, 'leadSource', r."leadSource",
                 'nextCallbackAt', public.iso(r."nextCallbackAt"), 'createdAt', public.iso(r."createdAt"),
                 'course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission)) AS j,
               CASE WHEN p_callback_due THEN extract(epoch FROM r."nextCallbackAt") ELSE -extract(epoch FROM r."createdAt") END AS k
          FROM public.registrations r JOIN public.courses c ON c.id = r."courseId"
         WHERE (p_status IS NULL OR r.status::text = p_status) AND (p_lead IS NULL OR r."leadSource"::text = p_lead)
           AND (NOT p_callback_due OR r."nextCallbackAt" <= v_het)
         ORDER BY k LIMIT 200) x), '[]'::jsonb),
    'counts', coalesce((SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*) n FROM public.registrations GROUP BY status) s), '{}'::jsonb));
END $$;

-- Chi tiết hồ sơ: KHÔNG có CCCD (qua Edge Function xem-cccd), có cảnh báo trùng bằng hash nhưng không lộ số
CREATE FUNCTION public.ho_so_chi_tiet(p_id int) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.registrations; v_role text := public.auth_role(); v_lc text; j jsonb;
BEGIN
  IF v_role NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT * INTO r FROM public.registrations WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  SELECT "licenseClassCode" INTO v_lc FROM public.courses WHERE id = r."courseId";
  j := jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName", 'birthDate', to_char(r."birthDate", 'YYYY-MM-DD"T00:00:00.000Z"'), 'phone', r.phone, 'email', r.email,
        'address', r.address, 'currentLicense', r."currentLicense", 'consentAt', public.iso(r."consentAt"), 'courseId', r."courseId", 'intakeId', r."intakeId", 'status', r.status,
        'note', r.note, 'createdAt', public.iso(r."createdAt"), 'feeSchedule', to_jsonb(r."feeSchedule"), 'updatedAt', public.iso(r."updatedAt"),
        'installment2DueDate', to_char(r."installment2DueDate", 'YYYY-MM-DD"T00:00:00.000Z"'), 'leadSource', r."leadSource", 'nextCallbackAt', public.iso(r."nextCallbackAt"),
        'course', (SELECT jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission) FROM public.courses c WHERE c.id = r."courseId"),
        'intake', (SELECT jsonb_build_object('startDate', to_char(i."startDate", 'YYYY-MM-DD"T00:00:00.000Z"')) FROM public.intakes i WHERE i.id = r."intakeId"),
        'enrollment', (SELECT jsonb_build_object('class', (SELECT jsonb_build_object('code', k.code, 'name', k.name) FROM public.classes k WHERE k.id = e."classId")) FROM public.enrollments e WHERE e."registrationId" = r.id),
        'logs', coalesce((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'registrationId', l."registrationId", 'oldStatus', l."oldStatus", 'newStatus', l."newStatus", 'changedById', l."changedById",
                  'createdAt', public.iso(l."createdAt"), 'note', l.note, 'changedBy', (SELECT jsonb_build_object('name', u.name) FROM public.users u WHERE u.id = l."changedById")) ORDER BY l."createdAt" DESC, l.id DESC)
                  FROM public.registration_logs l WHERE l."registrationId" = r.id), '[]'::jsonb),
        'duplicates', coalesce((SELECT jsonb_agg(jsonb_build_object('code', d.code, 'status', d.status) ORDER BY d."createdAt" DESC) FROM public.registrations d WHERE d."nationalIdHash" = r."nationalIdHash" AND d.id <> r.id), '[]'::jsonb),
        'account', (SELECT jsonb_build_object('name', u.name, 'email', u.email) FROM public.users u WHERE r.email IS NOT NULL AND u.email = r.email AND u.role = 'STUDENT' LIMIT 1),
        'classes', coalesce((SELECT jsonb_agg(jsonb_build_object('id', k.id, 'code', k.code, 'name', k.name) ORDER BY k."startDate" DESC) FROM public.classes k WHERE k."licenseClassCode" = v_lc), '[]'::jsonb),
        'next', to_jsonb(public.ho_so_trang_thai_tiep(r.status, v_role)));
  PERFORM public.ghi_nhat_ky('VIEW_REGISTRATION', 'Registration', p_id::text);
  RETURN j;
END $$;

-- Tra cứu công khai bằng mã + SĐT: không lộ dữ liệu nhạy cảm; không tìm thấy -> null
CREATE FUNCTION public.cong_khai_tra_cuu(p_code text, p_phone text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('code', r.code, 'status', r.status, 'createdAt', public.iso(r."createdAt"),
           'course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission))
    FROM public.registrations r JOIN public.courses c ON c.id = r."courseId" WHERE r.code = upper(btrim(p_code)) AND r.phone = btrim(p_phone)
$$;

REVOKE EXECUTE ON FUNCTION public.ho_so_trang_thai_tiep(public."RegistrationStatus", text), public.ho_so_chuyen_trang_thai(int, public."RegistrationStatus", text), public.ho_so_them_ghi_chu(int, text),
  public.ho_so_ghi_danh(int, int), public.ho_so_nguon_khach(int, jsonb), public.ho_so_danh_sach(text, text, boolean), public.ho_so_chi_tiet(int), public.cong_khai_tra_cuu(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ho_so_chuyen_trang_thai(int, public."RegistrationStatus", text), public.ho_so_them_ghi_chu(int, text), public.ho_so_ghi_danh(int, int),
  public.ho_so_nguon_khach(int, jsonb), public.ho_so_danh_sach(text, text, boolean), public.ho_so_chi_tiet(int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cong_khai_tra_cuu(text, text) TO anon, authenticated;
