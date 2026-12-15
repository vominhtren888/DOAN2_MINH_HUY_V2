-- Mốc B: checklist giấy tờ hồ sơ. Học viên chỉ báo đã nộp/chưa nộp (không đổi được giấy đã xác minh); Admin/Tư vấn xác minh.
CREATE FUNCTION public.hv_giay_to() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'documents', (
      SELECT jsonb_agg(jsonb_build_object('type', t.v, 'status', coalesce(d.status::text, 'MISSING'), 'note', d.note, 'verifiedAt', public.iso(d."verifiedAt")) ORDER BY t.o)
        FROM unnest(enum_range(NULL::public."DocumentType")) WITH ORDINALITY t(v, o) LEFT JOIN public.student_documents d ON d."registrationId" = r.id AND d.type = t.v)) ORDER BY r.id)
    FROM public.registrations r WHERE public.la_hoc_vien_cua(r.id)), '[]'::jsonb);
END $$;

CREATE FUNCTION public.hv_danh_dau_giay_to(p_reg int, p_type public."DocumentType", p_submitted boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE cu public."DocumentStatus";
BEGIN
  PERFORM public.yeu_cau_da_kich_hoat();
  IF NOT public.la_hoc_vien_cua(p_reg) THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT status INTO cu FROM public.student_documents WHERE "registrationId" = p_reg AND type = p_type;
  IF cu = 'VERIFIED' THEN RAISE EXCEPTION 'Giấy tờ đã được xác minh' USING ERRCODE = '23505'; END IF;
  INSERT INTO public.student_documents ("registrationId", type, status) VALUES (p_reg, p_type, CASE WHEN p_submitted THEN 'SUBMITTED' ELSE 'MISSING' END)
    ON CONFLICT ("registrationId", type) DO UPDATE SET status = excluded.status, "updatedAt" = now();
END $$;

CREATE FUNCTION public.ho_so_giay_to(p_reg int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.registrations WHERE id = p_reg) THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  RETURN (SELECT jsonb_agg(jsonb_build_object('type', t.v, 'status', coalesce(d.status::text, 'MISSING'), 'note', d.note, 'verifiedAt', public.iso(d."verifiedAt"),
      'verifiedBy', (SELECT jsonb_build_object('name', u.name) FROM public.users u WHERE u.id = d."verifiedById")) ORDER BY t.o)
    FROM unnest(enum_range(NULL::public."DocumentType")) WITH ORDINALITY t(v, o) LEFT JOIN public.student_documents d ON d."registrationId" = p_reg AND d.type = t.v);
END $$;

CREATE FUNCTION public.ho_so_duyet_giay_to(p_reg int, p_type public."DocumentType", p_status public."DocumentStatus", p_note text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v boolean := p_status = 'VERIFIED';
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.registrations WHERE id = p_reg) THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.student_documents ("registrationId", type, status, note, "verifiedById", "verifiedAt")
    VALUES (p_reg, p_type, p_status, nullif(btrim(p_note), ''), CASE WHEN v THEN public.auth_user_id() END, CASE WHEN v THEN now() AT TIME ZONE 'UTC' END)
    ON CONFLICT ("registrationId", type) DO UPDATE SET status = excluded.status, note = excluded.note, "verifiedById" = excluded."verifiedById", "verifiedAt" = excluded."verifiedAt", "updatedAt" = now();
  PERFORM public.ghi_nhat_ky('REVIEW_DOCUMENT', 'Registration', p_reg::text, jsonb_build_object('type', p_type, 'status', p_status));
END $$;

REVOKE EXECUTE ON FUNCTION public.hv_giay_to(), public.hv_danh_dau_giay_to(int, public."DocumentType", boolean), public.ho_so_giay_to(int), public.ho_so_duyet_giay_to(int, public."DocumentType", public."DocumentStatus", text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hv_giay_to(), public.hv_danh_dau_giay_to(int, public."DocumentType", boolean), public.ho_so_giay_to(int), public.ho_so_duyet_giay_to(int, public."DocumentType", public."DocumentStatus", text) TO authenticated;
