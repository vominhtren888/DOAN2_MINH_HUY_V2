-- Security Advisor 0010 (security_definer_view): 9 view cong_khai_* chạy theo quyền người gọi và đóng quyền đọc trực tiếp.
-- Web chỉ đọc qua RPC cong_khai_* (security definer, chạy bằng quyền chủ) nên anon/authenticated không cần quyền trên view
-- hay bảng gốc.
DO $$
DECLARE v text;
BEGIN
  FOREACH v IN ARRAY ARRAY['license_classes', 'courses', 'fee_installments', 'dat_requirements', 'intakes', 'categories', 'posts', 'faqs', 'settings'] LOOP
    EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', 'cong_khai_' || v);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', 'cong_khai_' || v);
  END LOOP;
END $$;

-- 10 hàm security definer anon gọi được: GIỮ NGUYÊN, đều phục vụ khách hoặc đăng nhập:
-- cong_khai_{site_info,khoa_hoc,khai_giang,bai_viet,faqs_json,tra_cuu} (trang công khai), thi_tong_quan,
-- bat_dau_thi_thu, nop_thi_thu (thi thử của khách), auth_me (trang công khai gọi để biết khách hay đã đăng nhập).
