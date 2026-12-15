-- Vá bảo mật: auth_role() trả NULL khi tài khoản bị khóa hoặc không có dòng users, khiến mọi kiểm tra dạng
-- `IF auth_role() NOT IN (...)` / `<> 'ADMIN'` cho kết quả NULL và KHÔNG chặn (JWT còn hạn vẫn đọc hồ sơ, sửa học phí).
-- Trả '' thì mọi phép so sánh vai trò đều fail-closed, kể cả hàm viết sau này.
CREATE OR REPLACE FUNCTION public.auth_role() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce((SELECT role::text FROM public.users WHERE "authId" = auth.uid() AND "isActive"), '')
$$;
