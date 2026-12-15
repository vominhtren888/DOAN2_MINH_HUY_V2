-- Lệnh 2 (giai đoạn 2): Supabase Auth 5 vai trò.
-- Nguồn thật của tài khoản là auth.users; public.users giữ id số nguyên để mọi khóa ngoại cũ không đổi.
-- public.profiles là VIEW trên users (không lưu trùng vai trò nên không thể lệch nhau).

ALTER TABLE public.users ADD COLUMN "authId" uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;
-- Mật khẩu nằm ở auth.users; cột cũ chỉ còn để nạp bcrypt sang Auth rồi bỏ ở giai đoạn chuyển dữ liệu
ALTER TABLE public.users ALTER COLUMN "passwordHash" DROP NOT NULL;

-- BR09: học viên chỉ dùng @gmail.com chữ thường
ALTER TABLE public.users ADD CONSTRAINT users_student_gmail
  CHECK (role <> 'STUDENT' OR email ~ '^[a-z0-9._%+-]+@gmail\.com$');

CREATE FUNCTION public.users_chuan_hoa_email() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.role = 'STUDENT' AND NEW.email IS DISTINCT FROM lower(btrim(NEW.email)) THEN
    RAISE EXCEPTION 'Học viên phải dùng Gmail chữ thường (BR09)' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER users_chuan_hoa_email BEFORE INSERT OR UPDATE OF email, role ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.users_chuan_hoa_email();

CREATE VIEW public.profiles WITH (security_invoker = true) AS
  SELECT "authId" AS user_id, role, "isActive" AS is_active, id AS legacy_user_id FROM public.users WHERE "authId" IS NOT NULL;

-- auth.users -> public.users. GoTrue ghi app_metadata SAU lúc INSERT nên trigger không đọc được vai trò ở đó:
-- chỉ GẮN authId vào dòng users đã có cùng email (seed [TEST], dữ liệu chuyển sang). Tài khoản mới do
-- tao_ho_so_nguoi_dung() tạo (Edge Function gọi). Auth user không có dòng users thì JWT user_role = null, không có quyền gì.
CREATE FUNCTION public.auth_dong_bo_nguoi_dung() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.users SET "authId" = NEW.id, "isActive" = (NEW.banned_until IS NULL OR NEW.banned_until <= now())
   WHERE lower(email) = lower(NEW.email) AND "authId" IS NULL;
  RETURN NEW;
END $$;
-- Tạo dòng users (+ hồ sơ học viên/giáo viên như NestJS cũ) cho một auth user vừa tạo. Chỉ service_role.
CREATE FUNCTION public.tao_ho_so_nguoi_dung(auth_id uuid, p_email text, p_name text, p_role public."Role") RETURNS public.users LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE u public.users;
BEGIN
  INSERT INTO public.users (email, name, role, "authId") VALUES (p_email, p_name, p_role, auth_id) RETURNING * INTO u;
  IF p_role = 'STUDENT' THEN INSERT INTO public.student_profiles ("userId") VALUES (u.id); END IF;
  IF p_role = 'TEACHER' THEN INSERT INTO public.teacher_profiles ("userId") VALUES (u.id); END IF;
  RETURN u;
END $$;
REVOKE EXECUTE ON FUNCTION public.tao_ho_so_nguoi_dung(uuid, text, text, public."Role") FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tao_ho_so_nguoi_dung(uuid, text, text, public."Role") TO service_role;
CREATE TRIGGER auth_dong_bo_nguoi_dung AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.auth_dong_bo_nguoi_dung();

-- Khóa/mở khóa = ban trên auth.users (Edge Function) -> isActive đổi theo
CREATE FUNCTION public.auth_dong_bo_khoa() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.users SET "isActive" = (NEW.banned_until IS NULL OR NEW.banned_until <= now()), "updatedAt" = now() WHERE "authId" = NEW.id;
  IF NEW.banned_until IS NOT NULL AND NEW.banned_until > now() THEN DELETE FROM auth.sessions WHERE user_id = NEW.id; END IF; -- thu hồi phiên (refresh token xóa theo)
  RETURN NEW;
END $$;

-- Thu hồi mọi phiên của một tài khoản (Edge Function gọi sau khi đặt lại mật khẩu). Chỉ service_role.
CREATE FUNCTION public.thu_hoi_phien(auth_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM auth.sessions WHERE user_id = auth_id
$$;
REVOKE EXECUTE ON FUNCTION public.thu_hoi_phien(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.thu_hoi_phien(uuid) TO service_role;
CREATE TRIGGER auth_dong_bo_khoa AFTER UPDATE OF banned_until ON auth.users FOR EACH ROW
  WHEN (OLD.banned_until IS DISTINCT FROM NEW.banned_until) EXECUTE FUNCTION public.auth_dong_bo_khoa();

-- Custom Access Token Hook: chèn user_role, is_active, app_user_id vào JWT (lấy từ users, không tin client)
CREATE FUNCTION public.custom_access_token_hook(event jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE claims jsonb := event -> 'claims'; u record;
BEGIN
  SELECT id, role, "isActive" INTO u FROM public.users WHERE "authId" = (event ->> 'user_id')::uuid;
  IF FOUND THEN
    claims := claims || jsonb_build_object('user_role', u.role, 'is_active', u."isActive", 'app_user_id', u.id);
  ELSE
    claims := claims || jsonb_build_object('user_role', NULL, 'is_active', false);
  END IF;
  RETURN jsonb_set(event, '{claims}', claims);
END $$;
GRANT EXECUTE ON FUNCTION public.custom_access_token_hook(jsonb) TO supabase_auth_admin;
REVOKE EXECUTE ON FUNCTION public.custom_access_token_hook(jsonb) FROM PUBLIC, anon, authenticated;

-- Chọn cổng đăng nhập: STUDENT, TEACHER, STAFF (ADMIN/CONSULTANT/ACCOUNTANT). Sai cổng thì lỗi, web đăng xuất phiên vừa tạo.
CREATE FUNCTION public.kiem_tra_cong_dang_nhap(cong text) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public."Role"; cong_that text;
BEGIN
  SELECT role INTO r FROM public.users WHERE "authId" = auth.uid() AND "isActive";
  IF r IS NULL THEN RAISE EXCEPTION 'Tài khoản không hoạt động' USING ERRCODE = '28000'; END IF;
  cong_that := CASE WHEN r IN ('STUDENT', 'TEACHER') THEN r::text ELSE 'STAFF' END;
  IF cong IS NOT NULL AND cong <> cong_that THEN
    RAISE EXCEPTION 'Tài khoản này không thuộc vai trò đã chọn. Hãy chọn lại đúng vai trò.' USING ERRCODE = '42501';
  END IF;
  RETURN r::text;
END $$;
REVOKE EXECUTE ON FUNCTION public.kiem_tra_cong_dang_nhap(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kiem_tra_cong_dang_nhap(text) TO authenticated;
