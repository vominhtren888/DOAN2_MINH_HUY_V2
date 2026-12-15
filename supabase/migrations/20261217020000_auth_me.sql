-- Mốc A: thông tin người đang đăng nhập, đúng dạng JSON của GET /api/auth/me cũ.
-- daKichHoat chỉ có ở học viên (BR27, tính trực tiếp, không cache). Khách hoặc tài khoản bị khóa: null.
CREATE FUNCTION public.auth_me() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_strip_nulls(jsonb_build_object('id', u.id, 'email', u.email, 'name', u.name, 'role', u.role,
           'daKichHoat', CASE WHEN u.role = 'STUDENT' THEN public.da_kich_hoat(u.id) END))
  FROM public.users u WHERE u."authId" = auth.uid() AND u."isActive"
$$;
REVOKE EXECUTE ON FUNCTION public.auth_me() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_me() TO anon, authenticated; -- khách nhận null
