-- Tự động ghi nhật ký khởi tạo vào nhat_ky_ho_so mỗi khi tiếp nhận hồ sơ đăng ký mới
CREATE OR REPLACE FUNCTION public.ghi_nhat_ky_ho_so_moi()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  INSERT INTO public.nhat_ky_ho_so ("registrationId", "oldStatus", "newStatus", note)
  VALUES (NEW.id, NEW.status, NEW.status, 'Tiếp nhận hồ sơ đăng ký mới');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ho_so_dang_ky_nhat_ky_moi ON public.ho_so_dang_ky;
CREATE TRIGGER trg_ho_so_dang_ky_nhat_ky_moi
AFTER INSERT ON public.ho_so_dang_ky
FOR EACH ROW
EXECUTE FUNCTION public.ghi_nhat_ky_ho_so_moi();
