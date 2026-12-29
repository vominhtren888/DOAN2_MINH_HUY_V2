-- Đổi tên vật lý toàn bộ 53 bảng tiếng Anh sang tên tiếng Việt (tổng 54 bảng gồm he_thong_khoa)
-- Và cập nhật đồng bộ toàn bộ hàm SQL/RPC trong schema public.

-- 1. Đổi tên bảng
ALTER TABLE public."answers" RENAME TO "dap_an";
ALTER TABLE public."audit_logs" RENAME TO "nhat_ky_thao_tac";
ALTER TABLE public."categories" RENAME TO "danh_muc_bai_viet";
ALTER TABLE public."classes" RENAME TO "lop_hoc";
ALTER TABLE public."consultations" RENAME TO "yeu_cau_tu_van";
ALTER TABLE public."courses" RENAME TO "khoa_hoc";
ALTER TABLE public."dat_adjustment_logs" RENAME TO "nhat_ky_dieu_chinh_dat";
ALTER TABLE public."dat_devices" RENAME TO "thiet_bi_dat";
ALTER TABLE public."dat_import_jobs" RENAME TO "phien_nhap_dat";
ALTER TABLE public."dat_providers" RENAME TO "nha_cung_cap_dat";
ALTER TABLE public."dat_raw_records" RENAME TO "du_lieu_dat_tho";
ALTER TABLE public."dat_requirements" RENAME TO "dinh_muc_dat";
ALTER TABLE public."dat_sessions" RENAME TO "phien_chay_dat";
ALTER TABLE public."enrollments" RENAME TO "ghi_danh";
ALTER TABLE public."exam_attempt_answers" RENAME TO "chi_tiet_bai_thi_thu";
ALTER TABLE public."exam_attempts" RENAME TO "luot_thi_thu";
ALTER TABLE public."exam_configs" RENAME TO "cau_hinh_de_thi";
ALTER TABLE public."exam_paper_questions" RENAME TO "cau_hoi_bo_de";
ALTER TABLE public."exam_papers" RENAME TO "bo_de_thi";
ALTER TABLE public."exam_registrations" RENAME TO "dang_ky_du_thi";
ALTER TABLE public."exam_sessions" RENAME TO "ky_thi";
ALTER TABLE public."extra_practice_bookings" RENAME TO "dang_ky_tap_them";
ALTER TABLE public."faqs" RENAME TO "cau_hoi_thuong_gap";
ALTER TABLE public."fee_installments" RENAME TO "dot_dong_hoc_phi";
ALTER TABLE public."incidental_fees" RENAME TO "phi_phat_sinh";
ALTER TABLE public."intakes" RENAME TO "dot_khai_giang";
ALTER TABLE public."learning_modules" RENAME TO "hoc_phan";
ALTER TABLE public."learning_resources" RENAME TO "tai_lieu_hoc_tap";
ALTER TABLE public."lessons" RENAME TO "bai_hoc";
ALTER TABLE public."license_classes" RENAME TO "hang_gplx";
ALTER TABLE public."notification_recipients" RENAME TO "nguoi_nhan_thong_bao";
ALTER TABLE public."notifications" RENAME TO "thong_bao";
ALTER TABLE public."payments" RENAME TO "giao_dich_thanh_toan";
ALTER TABLE public."posts" RENAME TO "bai_viet";
ALTER TABLE public."practice_evaluations" RENAME TO "danh_gia_thuc_hanh";
ALTER TABLE public."practice_schedules" RENAME TO "lich_thuc_hanh";
ALTER TABLE public."practice_sessions" RENAME TO "buoi_thuc_hanh";
ALTER TABLE public."question_license_classes" RENAME TO "cau_hoi_theo_hang";
ALTER TABLE public."questions" RENAME TO "cau_hoi";
ALTER TABLE public."registration_logs" RENAME TO "nhat_ky_ho_so";
ALTER TABLE public."registrations" RENAME TO "ho_so_dang_ky";
ALTER TABLE public."reminder_logs" RENAME TO "nhat_ky_nhac_nho";
ALTER TABLE public."settings" RENAME TO "cau_hinh_he_thong";
ALTER TABLE public."student_documents" RENAME TO "giay_to_hoc_vien";
ALTER TABLE public."student_lesson_progress" RENAME TO "tien_do_bai_hoc";
ALTER TABLE public."student_profiles" RENAME TO "ho_so_hoc_vien";
ALTER TABLE public."teacher_assignments" RENAME TO "phan_cong_giao_vien";
ALTER TABLE public."teacher_availabilities" RENAME TO "lich_ranh_giao_vien";
ALTER TABLE public."teacher_profiles" RENAME TO "ho_so_giao_vien";
ALTER TABLE public."teacher_requests" RENAME TO "yeu_cau_giao_vien";
ALTER TABLE public."theory_schedules" RENAME TO "lich_ly_thuyet";
ALTER TABLE public."users" RENAME TO "nguoi_dung";
ALTER TABLE public."vehicles" RENAME TO "xe_tap_lai";

-- 2. Gắn chú thích tiếng Việt cho cả 54 bảng
COMMENT ON TABLE public."bai_hoc" IS 'Bài học thuộc từng học phần';
COMMENT ON TABLE public."bai_viet" IS 'Bài viết tin tức trên website';
COMMENT ON TABLE public."bo_de_thi" IS 'Bộ 20 đề thi thử cố định theo hạng';
COMMENT ON TABLE public."buoi_thuc_hanh" IS 'Biên bản ghi nhận buổi học thực hành';
COMMENT ON TABLE public."cau_hinh_de_thi" IS 'Cấu hình đề thi thử (số câu, thời gian, điểm đạt) theo hạng';
COMMENT ON TABLE public."cau_hinh_he_thong" IS 'Cấu hình chung của trung tâm (hotline, giá giờ sa hình...)';
COMMENT ON TABLE public."cau_hoi" IS 'Ngân hàng 600 câu hỏi lý thuyết';
COMMENT ON TABLE public."cau_hoi_bo_de" IS 'Danh sách câu hỏi thuộc từng bộ đề cố định';
COMMENT ON TABLE public."cau_hoi_theo_hang" IS 'Ánh xạ câu hỏi 600 câu áp dụng cho từng hạng GPLX';
COMMENT ON TABLE public."cau_hoi_thuong_gap" IS 'Câu hỏi thường gặp (FAQ) trên website';
COMMENT ON TABLE public."chi_tiet_bai_thi_thu" IS 'Chi tiết câu trả lời từng câu trong lượt thi thử';
COMMENT ON TABLE public."dang_ky_du_thi" IS 'Danh sách học viên đăng ký/được xếp vào kỳ thi';
COMMENT ON TABLE public."dang_ky_tap_them" IS 'Đơn đăng ký chạy thêm giờ sa hình của học viên';
COMMENT ON TABLE public."danh_gia_thuc_hanh" IS 'Đánh giá kỹ năng từng buổi thực hành';
COMMENT ON TABLE public."danh_muc_bai_viet" IS 'Danh mục bài viết tin tức';
COMMENT ON TABLE public."dap_an" IS 'Đáp án của từng câu hỏi lý thuyết';
COMMENT ON TABLE public."dinh_muc_dat" IS 'Định mức km, giờ lái và chạy đêm DAT theo hạng';
COMMENT ON TABLE public."dot_dong_hoc_phi" IS 'Các đợt đóng học phí của từng khóa học';
COMMENT ON TABLE public."dot_khai_giang" IS 'Đợt khai giảng dự kiến theo hạng';
COMMENT ON TABLE public."du_lieu_dat_tho" IS 'Dữ liệu thô nhập từ thiết bị/file DAT';
COMMENT ON TABLE public."ghi_danh" IS 'Hồ sơ ghi danh học viên vào khóa/lớp học';
COMMENT ON TABLE public."giao_dich_thanh_toan" IS 'Giao dịch thanh toán học phí (PayOS và tiền mặt)';
COMMENT ON TABLE public."giay_to_hoc_vien" IS 'Checklist giấy tờ hồ sơ cá nhân của học viên';
COMMENT ON TABLE public."hang_gplx" IS 'Danh mục hạng giấy phép lái xe (B, C1)';
COMMENT ON TABLE public."he_thong_khoa" IS 'Khóa hệ thống phục vụ bảo mật/mã hóa';
COMMENT ON TABLE public."ho_so_dang_ky" IS 'Hồ sơ đăng ký học lái xe của học viên';
COMMENT ON TABLE public."ho_so_giao_vien" IS 'Thông tin hồ sơ giáo viên đào tạo';
COMMENT ON TABLE public."ho_so_hoc_vien" IS 'Thông tin hồ sơ chi tiết của học viên';
COMMENT ON TABLE public."hoc_phan" IS 'Học phần / chương học lý thuyết';
COMMENT ON TABLE public."khoa_hoc" IS 'Gói khóa học đào tạo theo hạng và hộp số';
COMMENT ON TABLE public."ky_thi" IS 'Kỳ thi tốt nghiệp và kỳ thi sát hạch';
COMMENT ON TABLE public."lich_ly_thuyet" IS 'Lịch dạy lý thuyết theo lớp';
COMMENT ON TABLE public."lich_ranh_giao_vien" IS 'Lịch rảnh / báo bận / đăng ký dạy của giáo viên';
COMMENT ON TABLE public."lich_thuc_hanh" IS 'Lịch học thực hành, tập sa hình và chạy DAT';
COMMENT ON TABLE public."lop_hoc" IS 'Lớp đào tạo lái xe theo khóa và hạng';
COMMENT ON TABLE public."luot_thi_thu" IS 'Lượt làm bài thi thử lý thuyết của học viên';
COMMENT ON TABLE public."nguoi_dung" IS 'Tài khoản người dùng hệ thống (Quản trị, Giáo viên, Học viên)';
COMMENT ON TABLE public."nguoi_nhan_thong_bao" IS 'Danh sách người nhận và trạng thái đọc thông báo';
COMMENT ON TABLE public."nha_cung_cap_dat" IS 'Nhà cung cấp thiết bị và dữ liệu DAT';
COMMENT ON TABLE public."nhat_ky_dieu_chinh_dat" IS 'Nhật ký hiệu chỉnh phiên chạy DAT';
COMMENT ON TABLE public."nhat_ky_ho_so" IS 'Lịch sử chuyển trạng thái và ghi chú hồ sơ đăng ký';
COMMENT ON TABLE public."nhat_ky_nhac_nho" IS 'Nhật ký nhắc nhở tự động (lịch học, hạn học phí)';
COMMENT ON TABLE public."nhat_ky_thao_tac" IS 'Nhật ký thao tác hệ thống (audit logs)';
COMMENT ON TABLE public."phan_cong_giao_vien" IS 'Phân công giáo viên phụ trách học viên';
COMMENT ON TABLE public."phi_phat_sinh" IS 'Các khoản phí phát sinh (sa hình thêm, thi lại...)';
COMMENT ON TABLE public."phien_chay_dat" IS 'Các phiên chạy DAT của học viên';
COMMENT ON TABLE public."phien_nhap_dat" IS 'Lịch sử các lần nhập file/đồng bộ dữ liệu DAT';
COMMENT ON TABLE public."tai_lieu_hoc_tap" IS 'Tài liệu học tập PDF/học liệu của trung tâm';
COMMENT ON TABLE public."thiet_bi_dat" IS 'Thiết bị DAT gắn trên xe tập lái';
COMMENT ON TABLE public."thong_bao" IS 'Nội dung thông báo trong hệ thống';
COMMENT ON TABLE public."tien_do_bai_hoc" IS 'Tiến độ hoàn thành từng bài học lý thuyết';
COMMENT ON TABLE public."xe_tap_lai" IS 'Danh sách xe tập lái của trung tâm';
COMMENT ON TABLE public."yeu_cau_giao_vien" IS 'Yêu cầu điều chỉnh giáo viên gửi Admin';
COMMENT ON TABLE public."yeu_cau_tu_van" IS 'Yêu cầu tư vấn gửi từ website';

-- 3. Cập nhật toàn bộ hàm SQL/RPC tham chiếu bảng đã đổi tên
CREATE OR REPLACE FUNCTION public.auth_dong_bo_khoa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.nguoi_dung SET "isActive" = (NEW.banned_until IS NULL OR NEW.banned_until <= now()), "updatedAt" = now() WHERE "authId" = NEW.id;
  IF NEW.banned_until IS NOT NULL AND NEW.banned_until > now() THEN DELETE FROM auth.sessions WHERE user_id = NEW.id; END IF; -- thu hồi phiên (refresh token xóa theo)
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.auth_dong_bo_nguoi_dung()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.nguoi_dung SET "authId" = NEW.id, "isActive" = (NEW.banned_until IS NULL OR NEW.banned_until <= now())
   WHERE lower(email) = lower(NEW.email) AND "authId" IS NULL;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.auth_me()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_strip_nulls(jsonb_build_object('id', u.id, 'email', u.email, 'name', u.name, 'role', u.role,
           'daKichHoat', CASE WHEN u.role = 'STUDENT' THEN public.da_kich_hoat(u.id) END))
  FROM public.nguoi_dung u WHERE u."authId" = auth.uid() AND u."isActive"
$function$;

CREATE OR REPLACE FUNCTION public.auth_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce((SELECT role::text FROM public.nguoi_dung WHERE "authId" = auth.uid() AND "isActive"), '')
$function$;

CREATE OR REPLACE FUNCTION public.auth_teacher_id()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT t.id FROM public.ho_so_giao_vien t WHERE t."userId" = public.auth_user_id()
$function$;

CREATE OR REPLACE FUNCTION public.auth_user_id()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT id FROM public.nguoi_dung WHERE "authId" = auth.uid() AND "isActive"
$function$;

CREATE OR REPLACE FUNCTION public.bat_dau_thi(p_enrollment integer, p_paper integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat(); v_code text; cfg jsonb; ids int[]; v_id int;
BEGIN
  SELECT c."licenseClassCode" INTO v_code FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" JOIN public.ho_so_dang_ky r ON r.id = e."registrationId" JOIN public.khoa_hoc c ON c.id = r."courseId"
   WHERE e.id = p_enrollment AND s."userId" = u;
  IF v_code IS NULL THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF v_code NOT IN ('B', 'C1') THEN RAISE EXCEPTION 'Chỉ có thi thử hạng B và C1'; END IF;
  cfg := public.thi_cau_hinh_hien_hanh(v_code);
  ids := public.thi_rut_cau_hoi(cfg, p_paper);
  INSERT INTO public.luot_thi_thu ("enrollmentId", "examConfigId", "paperId") VALUES (p_enrollment, (cfg ->> 'id')::int, p_paper) RETURNING id INTO v_id;
  INSERT INTO public.chi_tiet_bai_thi_thu ("attemptId", "questionId", "order", "isCritical")
    SELECT v_id, t.q, t.o - 1, (SELECT q."isCritical" FROM public.cau_hoi q WHERE q.id = t.q) FROM unnest(ids) WITH ORDINALITY t(q, o);
  RETURN jsonb_build_object('id', v_id);
END $function$;

CREATE OR REPLACE FUNCTION public.bc_quan_tri(p_months integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE f timestamp;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  p_months := coalesce(p_months, 12);
  IF p_months NOT IN (6, 12, 24) THEN PERFORM public.loi('Chỉ xem 6, 12 hoặc 24 tháng'); END IF;
  f := public.dau_thang(p_months);
  RETURN jsonb_build_object('from', public.iso(f),
    'admissions', jsonb_build_object(
      'registrations', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("createdAt"), 'YYYY-MM') thang, NULL::text "key", count(*) value FROM public.ho_so_dang_ky WHERE "createdAt" >= f GROUP BY 1) x),
      'consultations', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("createdAt"), 'YYYY-MM') thang, NULL::text "key", count(*) value FROM public.yeu_cau_tu_van WHERE "createdAt" >= f GROUP BY 1) x),
      'byStatus', (SELECT coalesce(jsonb_agg(x), '[]') FROM (SELECT status "key", count(*) value FROM public.ho_so_dang_ky GROUP BY 1) x)),
    'learning', jsonb_build_object(
      'lessons', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("completedAt"), 'YYYY-MM') thang, NULL::text "key", count(*) value FROM public.tien_do_bai_hoc WHERE "completedAt" >= f GROUP BY 1) x),
      'exams', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("submittedAt"), 'YYYY-MM') thang, CASE WHEN passed THEN 'PASSED' ELSE 'FAILED' END "key", count(*) value FROM public.luot_thi_thu WHERE "submittedAt" >= f GROUP BY 1, 2) x),
      'enrollments', (SELECT coalesce(jsonb_agg(x), '[]') FROM (SELECT status "key", count(*) value FROM public.ghi_danh GROUP BY 1) x)),
    'practice', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("createdAt"), 'YYYY-MM') thang, attendance::text "key", count(*) value FROM public.buoi_thuc_hanh WHERE "createdAt" >= f GROUP BY 1, 2) x),
    'dat', jsonb_build_object(
      'km', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("startedAt"), 'YYYY-MM') thang, CASE WHEN source = 'MANUAL' THEN 'MANUAL' WHEN verification = 'VERIFIED' THEN 'VERIFIED' ELSE 'UNVERIFIED' END "key", (sum("distanceMeters") / 1000.0)::float8 value FROM public.phien_chay_dat WHERE verification <> 'REJECTED' AND "startedAt" >= f GROUP BY 1, 2) x),
      'sessions', (SELECT coalesce(jsonb_agg(x), '[]') FROM (SELECT source, verification, count(*) value FROM public.phien_chay_dat GROUP BY 1, 2) x)),
    'revenue', (SELECT coalesce(jsonb_agg(x ORDER BY x.thang), '[]') FROM (SELECT to_char(public.gio_vn("paidAt"), 'YYYY-MM') thang, channel::text "key", sum(amount)::float8 value FROM public.giao_dich_thanh_toan WHERE status = 'PAID' AND "paidAt" >= f GROUP BY 1, 2) x));
END $function$;

CREATE OR REPLACE FUNCTION public.bc_tong_quan()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE vai text := public.auth_role(); dau timestamp := public.dau_thang(1); ts jsonb; tc jsonb; dt jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'CONSULTANT', 'ACCOUNTANT');
  IF vai <> 'ACCOUNTANT' THEN
    ts := jsonb_build_object(
      'byStatus', coalesce((SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*) n FROM public.ho_so_dang_ky GROUP BY 1) x), '{}'),
      'newThisMonth', (SELECT count(*) FROM public.ho_so_dang_ky WHERE "createdAt" >= dau),
      'openConsultations', (SELECT count(*) FROM public.yeu_cau_tu_van WHERE NOT handled));
  END IF;
  IF vai <> 'CONSULTANT' THEN
    SELECT jsonb_build_object(
      'revenueThisMonth', coalesce((SELECT jsonb_object_agg(channel, s) FROM (SELECT channel, sum(amount) s FROM public.giao_dich_thanh_toan WHERE status = 'PAID' AND "paidAt" >= dau GROUP BY 1) x), '{}'),
      'pendingPayos', (SELECT count(*) FROM public.giao_dich_thanh_toan WHERE status = 'PENDING' AND channel = 'PAYOS'),
      'debt', coalesce(sum(d), 0), 'debtors', count(*) FILTER (WHERE d > 0))
      INTO tc FROM (SELECT (public.thanh_toan_tom_tat(id)->>'debt')::int d FROM public.ho_so_dang_ky WHERE status NOT IN ('CANCELLED', 'REJECTED')) z;
  END IF;
  IF vai = 'ADMIN' THEN
    dt := jsonb_build_object(
      'students', (SELECT count(*) FROM public.ghi_danh WHERE status = 'STUDYING'),
      'teachers', (SELECT count(*) FROM public.nguoi_dung WHERE role = 'TEACHER' AND "isActive"),
      'practiceThisMonth', (SELECT count(*) FROM public.buoi_thuc_hanh WHERE "createdAt" >= dau),
      'datUnverified', (SELECT count(*) FROM public.phien_chay_dat WHERE verification = 'UNVERIFIED'));
  END IF;
  RETURN jsonb_build_object('admissions', ts, 'finance', tc, 'training', dt);
END $function$;

CREATE OR REPLACE FUNCTION public.chay_nhac_nho()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r record; gui int := 0; hn date := public.hom_nay_vn(); now_utc timestamp := now() AT TIME ZONE 'UTC'; dot2 jsonb;
BEGIN
  FOR r IN
    SELECT l.id, l."startsAt", u.uid FROM public.lich_thuc_hanh l
      JOIN public.ghi_danh e ON e.id = l."enrollmentId" JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" JOIN public.ho_so_giao_vien t ON t.id = l."teacherId",
      LATERAL (VALUES (s."userId"), (t."userId")) u(uid)
    WHERE l.status <> 'CANCELLED' AND l."startsAt" > now_utc AND l."startsAt" <= now_utc + interval '1 day'
  LOOP
    gui := gui + public.nhac_mot('SCHEDULE_UPCOMING', r.id, r.uid, 'Sắp đến giờ thực hành', 'Buổi thực hành lúc ' || to_char(public.gio_vn(r."startsAt"), 'HH24:MI "ngày" DD/MM/YYYY') || '.');
  END LOOP;
  FOR r IN
    SELECT g.id, g."installment2DueDate" han, s."userId" uid FROM public.ho_so_dang_ky g
      JOIN public.ghi_danh e ON e."registrationId" = g.id JOIN public.ho_so_hoc_vien s ON s.id = e."studentId"
    WHERE g."installment2DueDate" BETWEEN hn AND hn + 10 AND e.status IN ('STUDYING', 'EXAMINING', 'COMPLETED') AND g.status <> 'CANCELLED'
  LOOP
    dot2 := public.thanh_toan_tom_tat(r.id)->'items'->1;
    CONTINUE WHEN dot2 IS NULL OR (dot2->>'paid')::boolean;
    gui := gui + public.nhac_mot((CASE WHEN r.han - hn <= 3 THEN 'TUITION_50_DUE_3D' ELSE 'TUITION_50_DUE_10D' END)::public."ReminderType", r.id, r.uid, 'Nhắc đóng học phí đợt 2',
      format('Học phí đợt 2 (%sđ) đến hạn ngày %s.', replace(to_char((dot2->>'amount')::int, 'FM999,999,999'), ',', '.'), to_char(r.han, 'DD/MM/YYYY')));
  END LOOP;
  RETURN gui;
END $function$;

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
    RETURN (SELECT jsonb_object_agg(k, coalesce((SELECT value FROM public.cau_hinh_he_thong WHERE key = k), '')) FROM unnest(array['hotline', 'address', 'zalo', 'email', 'facebook', 'logo_url']) k);
  WHEN 'dat-requirements' THEN
    RETURN coalesce((SELECT jsonb_agg(to_jsonb(q) || jsonb_build_object('createdAt', public.iso(q."createdAt"), 'updatedAt', public.iso(q."updatedAt")) ORDER BY q."licenseClassCode", q.transmission) FROM public.dinh_muc_dat q), '[]');
  END CASE;
END $function$;

CREATE OR REPLACE FUNCTION public.cms_luu(p_loai text, p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c public.danh_muc_bai_viet; b public.bai_viet; f public.cau_hoi_thuong_gap; kq jsonb; rid int; slug_re text := '^[a-z0-9]+(-[a-z0-9]+)*$';
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  BEGIN
    CASE p_loai
    WHEN 'categories' THEN
      IF coalesce(p->>'slug', '') !~ slug_re OR length(p->>'slug') > 100 THEN PERFORM public.loi('Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang'); END IF;
      IF length(coalesce(p->>'name', '')) NOT BETWEEN 2 AND 100 THEN PERFORM public.loi('Tên danh mục từ 2 đến 100 ký tự'); END IF;
      IF p_id IS NULL THEN INSERT INTO public.danh_muc_bai_viet (slug, name) VALUES (p->>'slug', p->>'name') RETURNING * INTO c;
      ELSE UPDATE public.danh_muc_bai_viet SET slug = p->>'slug', name = p->>'name', "updatedAt" = now() WHERE id = p_id RETURNING * INTO c; END IF;
      rid := c.id; kq := to_jsonb(c) || jsonb_build_object('createdAt', public.iso(c."createdAt"), 'updatedAt', public.iso(c."updatedAt"));
    WHEN 'posts' THEN
      IF p_id IS NOT NULL THEN
        SELECT * INTO b FROM public.bai_viet WHERE id = p_id FOR UPDATE;
        IF b.id IS NULL THEN PERFORM public.loi('Không có bài này', 'P0002'); END IF;
      END IF;
      b.slug := coalesce(p->>'slug', b.slug); b.title := coalesce(p->>'title', b.title); b.summary := coalesce(p->>'summary', b.summary); b.content := coalesce(p->>'content', b.content);
      IF p ? 'imageUrl' THEN b."imageUrl" := p->>'imageUrl'; END IF;
      b."categoryId" := coalesce((p->>'categoryId')::int, b."categoryId");
      IF coalesce(b.slug, '') !~ slug_re OR length(b.slug) > 150 THEN PERFORM public.loi('Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang'); END IF;
      IF length(coalesce(b.title, '')) NOT BETWEEN 5 AND 120 THEN PERFORM public.loi('Tiêu đề từ 5 đến 120 ký tự'); END IF;
      IF length(coalesce(b.summary, '')) NOT BETWEEN 20 AND 300 THEN PERFORM public.loi('Tóm tắt từ 20 đến 300 ký tự'); END IF;
      IF length(coalesce(b.content, '')) NOT BETWEEN 20 AND 50000 THEN PERFORM public.loi('Nội dung từ 20 đến 50.000 ký tự'); END IF;
      IF b."imageUrl" !~ '^https://[^ ]+$' THEN PERFORM public.loi('Ảnh phải là đường dẫn https'); END IF;
      IF p ? 'published' THEN
        -- đăng lại bài đã đăng thì giữ ngày đăng cũ
        b."publishedAt" := CASE WHEN (p->>'published')::boolean THEN coalesce(b."publishedAt", now()) END;
      END IF;
      IF p_id IS NULL THEN
        INSERT INTO public.bai_viet (slug, title, summary, content, "imageUrl", "categoryId", "publishedAt", "updatedAt") VALUES (b.slug, b.title, b.summary, b.content, b."imageUrl", b."categoryId", b."publishedAt", now()) RETURNING * INTO b;
      ELSE
        UPDATE public.bai_viet SET slug = b.slug, title = b.title, summary = b.summary, content = b.content, "imageUrl" = b."imageUrl", "categoryId" = b."categoryId", "publishedAt" = b."publishedAt", "updatedAt" = now() WHERE id = p_id RETURNING * INTO b;
      END IF;
      rid := b.id; kq := public.json_bai_viet_qt(b);
    WHEN 'faqs' THEN
      IF p_id IS NOT NULL THEN SELECT * INTO f FROM public.cau_hoi_thuong_gap WHERE id = p_id FOR UPDATE; END IF;
      IF p_id IS NOT NULL AND f.id IS NULL THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
      f."group" := coalesce(p->>'group', f."group"); f.question := coalesce(p->>'question', f.question); f.answer := coalesce(p->>'answer', f.answer); f."order" := coalesce((p->>'order')::int, f."order", 0);
      IF length(coalesce(f."group", '')) NOT BETWEEN 2 AND 100 OR length(coalesce(f.question, '')) NOT BETWEEN 5 AND 300 OR length(coalesce(f.answer, '')) NOT BETWEEN 5 AND 5000 OR f."order" NOT BETWEEN 0 AND 1000 THEN
        PERFORM public.loi('Nhóm 2-100 ký tự, câu hỏi 5-300 ký tự, trả lời 5-5000 ký tự, thứ tự 0-1000'); END IF;
      IF p_id IS NULL THEN INSERT INTO public.cau_hoi_thuong_gap ("group", question, answer, "order") VALUES (f."group", f.question, f.answer, f."order") RETURNING * INTO f;
      ELSE UPDATE public.cau_hoi_thuong_gap SET "group" = f."group", question = f.question, answer = f.answer, "order" = f."order", "updatedAt" = now() WHERE id = p_id RETURNING * INTO f; END IF;
      rid := f.id; kq := to_jsonb(f) || jsonb_build_object('createdAt', public.iso(f."createdAt"), 'updatedAt', public.iso(f."updatedAt"));
    END CASE;
  EXCEPTION
    WHEN unique_violation THEN IF SQLERRM LIKE '%_key%' THEN PERFORM public.loi('Đường dẫn (slug) đã được dùng', '23505'); ELSE RAISE; END IF;
    WHEN foreign_key_violation THEN PERFORM public.loi('Danh mục đang có bài viết hoặc không tồn tại', '23505');
  END;
  IF rid IS NULL THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky((CASE WHEN p_id IS NULL THEN 'CREATE_' ELSE 'UPDATE_' END) || CASE p_loai WHEN 'categories' THEN 'CATEGORY' WHEN 'posts' THEN 'POST' ELSE 'FAQ' END,
    CASE p_loai WHEN 'categories' THEN 'Category' WHEN 'posts' THEN 'Post' ELSE 'Faq' END, rid::text,
    CASE WHEN p_loai = 'categories' THEN p
         WHEN p_loai = 'posts' AND p_id IS NULL THEN jsonb_build_object('slug', p->>'slug', 'title', p->>'title', 'published', coalesce((p->>'published')::boolean, false))
         WHEN p_loai = 'posts' THEN jsonb_build_object('fields', coalesce((SELECT jsonb_agg(x) FROM jsonb_object_keys(p - 'published') x), '[]')) || CASE WHEN p ? 'published' THEN jsonb_build_object('published', p->'published') ELSE '{}' END
         WHEN p_id IS NULL THEN jsonb_build_object('group', p->>'group', 'question', p->>'question')
         ELSE jsonb_build_object('fields', coalesce((SELECT jsonb_agg(x) FROM jsonb_object_keys(p) x), '[]')) END);
  RETURN kq;
END $function$;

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
  SELECT coalesce(jsonb_object_agg(key, value), '{}') INTO cu FROM public.cau_hinh_he_thong WHERE mau ? key AND p ? key;
  SELECT coalesce(jsonb_object_agg(key, btrim(value)), '{}') INTO moi FROM jsonb_each_text(p) WHERE mau ? key;
  FOR k, v IN SELECT key, btrim(value) FROM jsonb_each_text(p) WHERE mau ? key LOOP
    IF coalesce(v, '') !~ (mau->>k) THEN PERFORM public.loi(format('Giá trị của "%s" không hợp lệ', k)); END IF;
    INSERT INTO public.cau_hinh_he_thong (key, value) VALUES (k, v) ON CONFLICT (key) DO UPDATE SET value = excluded.value, "updatedAt" = now();
  END LOOP;
  PERFORM public.ghi_nhat_ky('UPDATE_SETTINGS', 'Setting', (SELECT coalesce(string_agg(x, ','), '') FROM jsonb_object_keys(moi) x), jsonb_build_object('before', cu, 'after', moi));
  RETURN public.cms_doc('settings');
END $function$;

CREATE OR REPLACE FUNCTION public.cms_luu_moc_dat(p_code text, p_transmission text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE q public.dinh_muc_dat; cu jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF coalesce((p->>'minKm')::int NOT BETWEEN 1 AND 5000, true) OR coalesce((p->>'minHours')::int NOT BETWEEN 1 AND 500, true) OR p->>'requiresNight' IS NULL THEN
    PERFORM public.loi('Mốc km từ 1 đến 5000, mốc giờ từ 1 đến 500'); END IF;
  SELECT to_jsonb(x) - 'createdAt' - 'updatedAt' INTO cu FROM public.dinh_muc_dat x WHERE x."licenseClassCode" = p_code AND x.transmission::text = p_transmission FOR UPDATE;
  IF cu IS NULL THEN PERFORM public.loi('Không có mốc DAT cho hạng và loại số này', 'P0002'); END IF;
  UPDATE public.dinh_muc_dat SET "minKm" = (p->>'minKm')::int, "minHours" = (p->>'minHours')::int, "requiresNight" = (p->>'requiresNight')::boolean, "updatedAt" = now()
    WHERE "licenseClassCode" = p_code AND transmission::text = p_transmission RETURNING * INTO q;
  PERFORM public.ghi_nhat_ky('UPDATE_DAT_REQUIREMENT', 'DatRequirement', p_code || ':' || p_transmission, jsonb_build_object('before', cu, 'after', p));
  RETURN to_jsonb(q) || jsonb_build_object('createdAt', public.iso(q."createdAt"), 'updatedAt', public.iso(q."updatedAt"));
END $function$;

CREATE OR REPLACE FUNCTION public.cms_xoa(p_loai text, p_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  BEGIN
    CASE p_loai
      WHEN 'categories' THEN DELETE FROM public.danh_muc_bai_viet WHERE id = p_id;
      WHEN 'posts' THEN DELETE FROM public.bai_viet WHERE id = p_id;
      WHEN 'faqs' THEN DELETE FROM public.cau_hoi_thuong_gap WHERE id = p_id;
    END CASE;
    IF NOT FOUND THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  EXCEPTION WHEN foreign_key_violation THEN PERFORM public.loi('Danh mục đang có bài viết hoặc không tồn tại', '23505');
  END;
  PERFORM public.ghi_nhat_ky('DELETE_' || CASE p_loai WHEN 'categories' THEN 'CATEGORY' WHEN 'posts' THEN 'POST' ELSE 'FAQ' END,
    CASE p_loai WHEN 'categories' THEN 'Category' WHEN 'posts' THEN 'Post' ELSE 'Faq' END, p_id::text, '{}');
END $function$;

CREATE OR REPLACE FUNCTION public.cong_khai_khai_giang()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'licenseClassCode', "licenseClassCode", 'startDate', to_char("startDate", 'YYYY-MM-DD"T00:00:00.000Z"')) ORDER BY "startDate"), '[]'::jsonb)
  FROM public.dot_khai_giang WHERE status = 'OPEN' AND "startDate" >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
$function$;

CREATE OR REPLACE FUNCTION public.cong_khai_tra_cuu(p_code text, p_phone text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('code', r.code, 'status', r.status, 'createdAt', public.iso(r."createdAt"),
           'course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission))
    FROM public.ho_so_dang_ky r JOIN public.khoa_hoc c ON c.id = r."courseId" WHERE r.code = upper(btrim(p_code)) AND r.phone = btrim(p_phone)
$function$;

CREATE OR REPLACE FUNCTION public.custom_access_token_hook(event jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE claims jsonb := event -> 'claims'; u record;
BEGIN
  SELECT id, role, "isActive" INTO u FROM public.nguoi_dung WHERE "authId" = (event ->> 'user_id')::uuid;
  IF FOUND THEN
    claims := claims || jsonb_build_object('user_role', u.role, 'is_active', u."isActive", 'app_user_id', u.id);
  ELSE
    claims := claims || jsonb_build_object('user_role', NULL, 'is_active', false);
  END IF;
  RETURN jsonb_set(event, '{claims}', claims);
END $function$;

CREATE OR REPLACE FUNCTION public.da_kich_hoat(user_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(bool_or(public.ho_so_da_kich_hoat(e."registrationId")), false)
  FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" WHERE s."userId" = user_id
$function$;

CREATE OR REPLACE FUNCTION public.dat_hieu_chinh(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); cu public.phien_chay_dat; moi public.phien_chay_dat; truoc jsonb; sau jsonb;
BEGIN
  IF length(coalesce(p->>'reason', '')) NOT BETWEEN 5 AND 500 THEN PERFORM public.loi('Lý do hiệu chỉnh từ 5 đến 500 ký tự'); END IF;
  SELECT * INTO cu FROM public.phien_chay_dat WHERE id = p_id FOR UPDATE;
  IF cu.id IS NULL THEN PERFORM public.loi('Không có phiên DAT này', 'P0002'); END IF;
  moi := cu;
  moi."enrollmentId" := coalesce((p->>'enrollmentId')::int, cu."enrollmentId");
  IF p ? 'vehicleId' THEN moi."vehicleId" := (p->>'vehicleId')::int; END IF;
  moi."distanceMeters" := coalesce(round((p->>'distanceKm')::numeric * 1000), cu."distanceMeters");
  moi."durationSeconds" := coalesce(round((p->>'durationMinutes')::numeric * 60), cu."durationSeconds");
  IF p ? 'nightMinutes' THEN moi."nightSeconds" := round((p->>'nightMinutes')::numeric * 60); END IF;
  moi.verification := coalesce((p->>'verification')::public."DatVerification", cu.verification);
  SELECT jsonb_object_agg(k, to_jsonb(cu)->k), jsonb_object_agg(k, to_jsonb(moi)->k) INTO truoc, sau
    FROM unnest(array['enrollmentId', 'vehicleId', 'distanceMeters', 'durationSeconds', 'nightSeconds', 'verification']) k
    WHERE to_jsonb(cu)->k IS DISTINCT FROM to_jsonb(moi)->k;
  IF sau IS NULL THEN PERFORM public.loi('Không có thay đổi'); END IF;
  PERFORM public.dat_kiem_gia_tri(moi);
  IF sau ? 'verification' THEN
    moi."verifiedById" := CASE WHEN moi.verification = 'VERIFIED' THEN me END;
    moi."verifiedAt" := CASE WHEN moi.verification = 'VERIFIED' THEN now() END;
  END IF;
  BEGIN
    UPDATE public.phien_chay_dat SET "enrollmentId" = moi."enrollmentId", "vehicleId" = moi."vehicleId", "distanceMeters" = moi."distanceMeters", "durationSeconds" = moi."durationSeconds",
      "nightSeconds" = moi."nightSeconds", verification = moi.verification, "verifiedById" = moi."verifiedById", "verifiedAt" = moi."verifiedAt", "updatedAt" = now() WHERE id = p_id;
  EXCEPTION WHEN foreign_key_violation THEN PERFORM public.loi('Ghi danh hoặc xe không tồn tại');
    WHEN exclusion_violation THEN PERFORM public.loi('Trùng giờ với một phiên đã xác minh của học viên này', '23505');
  END;
  INSERT INTO public.nhat_ky_dieu_chinh_dat ("sessionId", "createdById", reason, before, after) VALUES (p_id, me, p->>'reason', truoc, sau);
  PERFORM public.ghi_nhat_ky('ADJUST_DAT_SESSION', 'DatSession', p_id::text, jsonb_build_object('reason', p->>'reason', 'before', truoc, 'after', sau));
  RETURN jsonb_build_object('id', p_id, 'enrollmentId', moi."enrollmentId", 'vehicleId', moi."vehicleId", 'distanceMeters', moi."distanceMeters", 'durationSeconds', moi."durationSeconds", 'nightSeconds', moi."nightSeconds", 'verification', moi.verification);
END $function$;

CREATE OR REPLACE FUNCTION public.dat_kiem_gia_tri(s phien_chay_dat)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE span numeric := extract(epoch FROM s."endedAt" - s."startedAt");
BEGIN
  IF span <= 0 THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF span > 86400 THEN PERFORM public.loi('Một phiên không quá 24 giờ'); END IF;
  IF s."distanceMeters" < 0 THEN PERFORM public.loi('Quãng đường không được âm'); END IF;
  IF s."durationSeconds" <= 0 OR s."durationSeconds" > span THEN PERFORM public.loi('Thời gian lái phải lớn hơn 0 và không vượt quá khoảng bắt đầu - kết thúc'); END IF;
  IF s."nightSeconds" < 0 OR s."nightSeconds" > s."durationSeconds" THEN PERFORM public.loi('Thời gian ban đêm không hợp lệ'); END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.dat_lich_su_nhap()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) || jsonb_build_object('createdAt', public.iso(x."createdAt"), 'finishedAt', public.iso(x."finishedAt"),
      'provider', (SELECT jsonb_build_object('name', p.name) FROM public.nha_cung_cap_dat p WHERE p.id = x."providerId"), 'createdBy', public.ten_nguoi_dung(x."createdById")) ORDER BY x."createdAt" DESC)
    FROM (SELECT * FROM public.phien_nhap_dat ORDER BY "createdAt" DESC LIMIT 100) x), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.dat_nguon()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(p) || jsonb_build_object('createdAt', public.iso(p."createdAt"), 'updatedAt', public.iso(p."updatedAt"),
      '_count', jsonb_build_object('devices', (SELECT count(*) FROM public.thiet_bi_dat d WHERE d."providerId" = p.id))) ORDER BY p."isActive" DESC, p.name)
    FROM public.nha_cung_cap_dat p), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.dat_nguon_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r public.nha_cung_cap_dat;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF (p ? 'name' OR p_id IS NULL) AND length(coalesce(p->>'name', '')) NOT BETWEEN 2 AND 100 THEN PERFORM public.loi('Tên nguồn từ 2 đến 100 ký tự'); END IF;
  BEGIN
    IF p_id IS NULL THEN INSERT INTO public.nha_cung_cap_dat (name, "isActive", note) VALUES (p->>'name', coalesce((p->>'isActive')::boolean, true), p->>'note') RETURNING * INTO r;
    ELSE UPDATE public.nha_cung_cap_dat SET name = coalesce(p->>'name', name), "isActive" = coalesce((p->>'isActive')::boolean, "isActive"), note = CASE WHEN p ? 'note' THEN p->>'note' ELSE note END, "updatedAt" = now() WHERE id = p_id RETURNING * INTO r;
    END IF;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Tên hoặc mã đã có', '23505');
  END;
  IF r.id IS NULL THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_DAT_PROVIDER' ELSE 'UPDATE_DAT_PROVIDER' END, 'DatProvider', r.id::text, p);
  RETURN to_jsonb(r) || jsonb_build_object('createdAt', public.iso(r."createdAt"), 'updatedAt', public.iso(r."updatedAt"));
END $function$;

CREATE OR REPLACE FUNCTION public.dat_nhap_tay(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); s public.phien_chay_dat; job int;
BEGIN
  s."enrollmentId" := (p->>'enrollmentId')::int;
  s."vehicleId" := (p->>'vehicleId')::int;
  s."startedAt" := public.doc_gio_vn(p->>'startedAt');
  s."endedAt" := public.doc_gio_vn(p->>'endedAt');
  IF s."startedAt" IS NULL OR s."endedAt" IS NULL OR p->>'distanceKm' IS NULL THEN PERFORM public.loi('Thiếu thời gian hoặc quãng đường'); END IF;
  IF length(coalesce(p->>'origin', '')) NOT BETWEEN 3 AND 500 THEN PERFORM public.loi('Nguồn số liệu từ 3 đến 500 ký tự'); END IF;
  s."distanceMeters" := round((p->>'distanceKm')::numeric * 1000);
  s."durationSeconds" := coalesce(round((p->>'durationMinutes')::numeric * 60), extract(epoch FROM s."endedAt" - s."startedAt"));
  s."nightSeconds" := round((p->>'nightMinutes')::numeric * 60);
  PERFORM public.dat_kiem_gia_tri(s);
  PERFORM 1 FROM public.ghi_danh WHERE id = s."enrollmentId";
  IF NOT FOUND THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  INSERT INTO public.phien_nhap_dat (source, status, "totalRows", "importedRows", "createdById", "finishedAt") VALUES ('MANUAL', 'COMPLETED', 1, 1, me, now()) RETURNING id INTO job;
  BEGIN
    INSERT INTO public.du_lieu_dat_tho ("importJobId", "dedupKey", payload)
      VALUES (job, md5(concat_ws('|', 'MANUAL', s."enrollmentId", s."startedAt", s."endedAt", s."distanceMeters", s."durationSeconds")), p || jsonb_build_object('enteredById', me)) RETURNING id INTO s."rawRecordId";
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Phiên này đã được nhập', '23505');
  END;
  BEGIN
    INSERT INTO public.phien_chay_dat ("rawRecordId", source, "enrollmentId", "vehicleId", "startedAt", "endedAt", "distanceMeters", "durationSeconds", "nightSeconds")
      VALUES (s."rawRecordId", 'MANUAL', s."enrollmentId", s."vehicleId", s."startedAt", s."endedAt", s."distanceMeters", s."durationSeconds", s."nightSeconds") RETURNING * INTO s;
  EXCEPTION WHEN foreign_key_violation THEN PERFORM public.loi('Không có xe này');
  END;
  PERFORM public.ghi_nhat_ky('CREATE_DAT_MANUAL', 'DatSession', s.id::text, jsonb_build_object('enrollmentId', s."enrollmentId", 'origin', p->>'origin', 'distanceMeters', s."distanceMeters"));
  RETURN to_jsonb(s) || jsonb_build_object('startedAt', public.iso(s."startedAt"), 'endedAt', public.iso(s."endedAt"), 'createdAt', public.iso(s."createdAt"), 'updatedAt', public.iso(s."updatedAt"));
END $function$;

CREATE OR REPLACE FUNCTION public.dat_phien(p_source text, p_verification text, p_enrollment integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'source', s.source, 'verification', s.verification, 'startedAt', public.iso(s."startedAt"), 'endedAt', public.iso(s."endedAt"),
      'distanceMeters', s."distanceMeters", 'durationSeconds', s."durationSeconds", 'nightSeconds', s."nightSeconds", 'verifiedAt', public.iso(s."verifiedAt"),
      'enrollment', (SELECT jsonb_build_object('id', e.id, 'student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))) FROM public.ghi_danh e JOIN public.ho_so_hoc_vien p ON p.id = e."studentId" WHERE e.id = s."enrollmentId"),
      'vehicle', (SELECT jsonb_build_object('plate', v.plate) FROM public.xe_tap_lai v WHERE v.id = s."vehicleId"),
      'verifiedBy', public.ten_nguoi_dung(s."verifiedById"),
      'rawRecord', (SELECT jsonb_build_object('importJob', jsonb_build_object('id', j.id, 'fileName', j."fileName", 'createdBy', public.ten_nguoi_dung(j."createdById"))) FROM public.du_lieu_dat_tho w JOIN public.phien_nhap_dat j ON j.id = w."importJobId" WHERE w.id = s."rawRecordId"),
      '_count', jsonb_build_object('adjustments', (SELECT count(*) FROM public.nhat_ky_dieu_chinh_dat a WHERE a."sessionId" = s.id))) ORDER BY s."startedAt" DESC)
    FROM (SELECT * FROM public.phien_chay_dat WHERE (p_source IS NULL OR source::text = p_source) AND (p_verification IS NULL OR verification::text = p_verification) AND (p_enrollment IS NULL OR "enrollmentId" = p_enrollment)
      ORDER BY "startedAt" DESC LIMIT 300) s), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.dat_thiet_bi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(d) || jsonb_build_object('createdAt', public.iso(d."createdAt"), 'updatedAt', public.iso(d."updatedAt"),
      'provider', (SELECT jsonb_build_object('name', p.name) FROM public.nha_cung_cap_dat p WHERE p.id = d."providerId"),
      'vehicle', (SELECT jsonb_build_object('plate', v.plate) FROM public.xe_tap_lai v WHERE v.id = d."vehicleId")) ORDER BY d."isActive" DESC, d.code)
    FROM public.thiet_bi_dat d), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.dat_thiet_bi_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r public.thiet_bi_dat;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF (p ? 'code' OR p_id IS NULL) AND length(coalesce(p->>'code', '')) NOT BETWEEN 1 AND 100 THEN PERFORM public.loi('Mã thiết bị từ 1 đến 100 ký tự'); END IF;
  BEGIN
    IF p_id IS NULL THEN INSERT INTO public.thiet_bi_dat ("providerId", code, "vehicleId", "isActive") VALUES ((p->>'providerId')::int, p->>'code', (p->>'vehicleId')::int, coalesce((p->>'isActive')::boolean, true)) RETURNING * INTO r;
    ELSE UPDATE public.thiet_bi_dat SET code = coalesce(p->>'code', code), "vehicleId" = CASE WHEN p ? 'vehicleId' THEN (p->>'vehicleId')::int ELSE "vehicleId" END, "isActive" = coalesce((p->>'isActive')::boolean, "isActive"), "updatedAt" = now() WHERE id = p_id RETURNING * INTO r;
    END IF;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Tên hoặc mã đã có', '23505');
    WHEN foreign_key_violation THEN PERFORM public.loi('Liên kết không tồn tại', '23505');
  END;
  IF r.id IS NULL THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_DAT_DEVICE' ELSE 'UPDATE_DAT_DEVICE' END, 'DatDevice', r.id::text, p);
  RETURN to_jsonb(r) || jsonb_build_object('createdAt', public.iso(r."createdAt"), 'updatedAt', public.iso(r."updatedAt"));
END $function$;

CREATE OR REPLACE FUNCTION public.dat_tien_do(p_id integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE kq jsonb;
BEGIN
  IF public.auth_role() = 'STUDENT' THEN PERFORM public.yeu_cau_da_kich_hoat(); ELSE PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER'); END IF;
  SELECT jsonb_agg(jsonb_build_object(
      'id', e.id,
      'status', e.status,
      'student', (SELECT jsonb_build_object('user', public.ten_nguoi_dung(s."userId")) FROM public.ho_so_hoc_vien s WHERE s.id = e."studentId"),
      'class', (SELECT jsonb_build_object('code', c.code, 'name', c.name) FROM public.lop_hoc c WHERE c.id = e."classId"),
      'registration', public.json_khoa_cua_ho_so(e."registrationId"),
      'dat', public.dat_tien_do_cua(e)
    )
    || CASE WHEN p_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('datSessions', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', d.id,
        'source', d.source,
        'verification', d.verification,
        'teacherId', d."teacherId",
        'startedAt', public.iso(d."startedAt"),
        'endedAt', public.iso(d."endedAt"),
        'distanceMeters', d."distanceMeters",
        'durationSeconds', d."durationSeconds",
        'nightSeconds', d."nightSeconds",
        'vehicle', (SELECT jsonb_build_object('plate', v.plate) FROM public.xe_tap_lai v WHERE v.id = d."vehicleId")
      ) ORDER BY d."startedAt" DESC)
      FROM public.phien_chay_dat d WHERE d."enrollmentId" = e.id), '[]')) END
    ORDER BY e.id DESC)
    INTO kq FROM public.ghi_danh e WHERE (p_id IS NULL OR e.id = p_id) AND public.trong_pham_vi(e);
  IF p_id IS NULL THEN RETURN coalesce(kq, '[]'); END IF;
  IF kq IS NULL THEN
    IF public.auth_role() = 'ADMIN' THEN PERFORM public.loi('Không tìm thấy', 'P0002'); ELSE PERFORM public.loi('Không có quyền', '42501'); END IF;
  END IF;
  RETURN kq->0;
END $function$;

CREATE OR REPLACE FUNCTION public.dat_tien_do_cua(e ghi_danh)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH req AS (
    SELECT q.* FROM public.dinh_muc_dat q
    JOIN public.khoa_hoc c ON c."licenseClassCode" = q."licenseClassCode" AND c.transmission = q.transmission
    JOIN public.ho_so_dang_ky r ON r."courseId" = c.id
    WHERE r.id = e."registrationId"
  ),
  g AS (
    SELECT k.key, jsonb_build_object(
      'sessions', count(s.id),
      'distanceMeters', coalesce(sum(s."distanceMeters"), 0),
      'durationSeconds', coalesce(sum(s."durationSeconds"), 0),
      'nightSeconds', coalesce(sum(s."nightSeconds"), 0),
      'nightUnknown', count(s.id) FILTER (WHERE s."nightSeconds" IS NULL)
    ) t
    FROM (VALUES
      ('syncedVerified', false, 'VERIFIED'),
      ('syncedUnverified', false, 'UNVERIFIED'),
      ('manualVerified', true, 'VERIFIED'),
      ('manualUnverified', true, 'UNVERIFIED')
    ) k(key, manual, v)
    LEFT JOIN public.phien_chay_dat s
      ON s."enrollmentId" = e.id AND (s.source = 'MANUAL') = k.manual AND s.verification::text = k.v
    GROUP BY k.key
  ),
  v AS (
    SELECT
      coalesce(sum((t->>'sessions')::int), 0) sessions,
      coalesce(sum((t->>'distanceMeters')::bigint), 0) distance_m,
      coalesce(sum((t->>'durationSeconds')::bigint), 0) duration_s,
      coalesce(sum((t->>'nightSeconds')::bigint), 0) night_s,
      coalesce(sum((t->>'nightUnknown')::int), 0) night_unknown
    FROM g WHERE key IN ('syncedVerified', 'manualVerified')
  ),
  c AS (
    SELECT
      distance_m::numeric / 1000 km,
      duration_s::numeric / 3600 hours,
      round((night_s::numeric / 3600.0), 1)::float8 night_hours,
      CASE
        WHEN NOT coalesce((SELECT "requiresNight" FROM req), false) THEN NULL
        WHEN night_s >= 7200 THEN 'DONE'
        WHEN sessions = 0 THEN 'NO_DATA'
        ELSE 'MISSING'
      END night
    FROM v
  )
  SELECT jsonb_build_object(
    'requirement', (SELECT to_jsonb(req) || jsonb_build_object('createdAt', public.iso(req."createdAt"), 'updatedAt', public.iso(req."updatedAt")) FROM req),
    'counted', jsonb_build_object(
      'km', c.km,
      'hours', c.hours,
      'nightHours', c.night_hours,
      'minNightHours', CASE WHEN coalesce((SELECT "requiresNight" FROM req), false) THEN 2 ELSE 0 END,
      'kmPercent', (SELECT least(100, floor(c.km * 100 / "minKm")) FROM req),
      'hoursPercent', (SELECT least(100, floor(c.hours * 100 / "minHours")) FROM req),
      'night', c.night,
      'done', coalesce((SELECT c.km >= "minKm" AND (NOT "requiresNight" OR c.night = 'DONE') FROM req), false)
    ),
    'totals', (SELECT jsonb_object_agg(key, t) FROM g)
  )
  FROM c
$function$;

CREATE OR REPLACE FUNCTION public.dat_xoa(p_loai text, p_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  BEGIN
    IF p_loai = 'providers' THEN DELETE FROM public.nha_cung_cap_dat WHERE id = p_id;
    ELSE
      IF EXISTS (SELECT 1 FROM public.phien_chay_dat WHERE "deviceId" = p_id) THEN RAISE foreign_key_violation; END IF;
      DELETE FROM public.thiet_bi_dat WHERE id = p_id;
    END IF;
    IF NOT FOUND THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  EXCEPTION WHEN foreign_key_violation THEN PERFORM public.loi('Dữ liệu đang được dùng; hãy chuyển sang ngừng sử dụng', '23505');
  END;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_loai = 'providers' THEN 'DELETE_DAT_PROVIDER' ELSE 'DELETE_DAT_DEVICE' END, CASE WHEN p_loai = 'providers' THEN 'DatProvider' ELSE 'DatDevice' END, p_id::text);
END $function$;

CREATE OR REPLACE FUNCTION public.dieu_kien_du_thi(x dang_ky_du_thi)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT public.kiem_tra_dieu_kien_enrollment(x."enrollmentId")
    || jsonb_build_object('teacherReady', x."teacherReadinessConfirmed")
$function$;

CREATE OR REPLACE FUNCTION public.dot_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'licenseClassCode', i."licenseClassCode", 'startDate', public.iso(i."startDate"::timestamp), 'capacity', i.capacity, 'status', i.status,
      '_count', jsonb_build_object('registrations', (SELECT count(*) FROM public.ho_so_dang_ky r WHERE r."intakeId" = i.id))) ORDER BY i."startDate" DESC) FROM public.dot_khai_giang i), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.dot_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_hang text := p->>'licenseClassCode'; v_ngay date; v_cho int := (p->>'capacity')::int; v_tt public."IntakeStatus"; moi int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF coalesce(v_hang, '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  BEGIN v_ngay := (p->>'startDate')::date; EXCEPTION WHEN others THEN v_ngay := NULL; END;
  IF v_ngay IS NULL THEN PERFORM public.loi('Ngày khai giảng không hợp lệ'); END IF;
  IF v_cho IS NULL OR v_cho NOT BETWEEN 1 AND 500 THEN PERFORM public.loi('Sức chứa từ 1 đến 500'); END IF;
  BEGIN v_tt := (p->>'status')::public."IntakeStatus"; EXCEPTION WHEN others THEN v_tt := NULL; END;
  IF v_tt IS NULL THEN PERFORM public.loi('Trạng thái đợt không hợp lệ'); END IF;
  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.dot_khai_giang ("licenseClassCode", "startDate", capacity, status) VALUES (v_hang, v_ngay, v_cho, v_tt) RETURNING id INTO moi;
    ELSE
      UPDATE public.dot_khai_giang i SET "licenseClassCode" = v_hang, "startDate" = v_ngay, capacity = v_cho, status = v_tt, "updatedAt" = now()
        WHERE i.id = p_id AND (i."licenseClassCode" = v_hang OR (NOT EXISTS (SELECT 1 FROM public.ho_so_dang_ky r WHERE r."intakeId" = i.id) AND NOT EXISTS (SELECT 1 FROM public.lop_hoc c WHERE c."intakeId" = i.id))) RETURNING i.id INTO moi;
      IF moi IS NULL THEN PERFORM public.loi('Không sửa được: đợt không tồn tại, hoặc đã có hồ sơ nên không đổi hạng', '23505'); END IF;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    IF SQLERRM LIKE 'Không sửa được%' THEN RAISE; END IF;
    PERFORM public.loi('Hạng này đã có đợt vào ngày đó', '23505');
  END;
  RETURN jsonb_build_object('id', moi);
END $function$;

CREATE OR REPLACE FUNCTION public.ghi_danh_cua_buoi(session_id integer)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT s."enrollmentId" FROM public.buoi_thuc_hanh p JOIN public.lich_thuc_hanh s ON s.id = p."scheduleId" WHERE p.id = session_id
$function$;

CREATE OR REPLACE FUNCTION public.ghi_danh_cua_lich(schedule_id integer)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT "enrollmentId" FROM public.lich_thuc_hanh WHERE id = schedule_id
$function$;

CREATE OR REPLACE FUNCTION public.ghi_danh_cua_luot_thi(attempt_id integer)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT "enrollmentId" FROM public.luot_thi_thu WHERE id = attempt_id
$function$;

CREATE OR REPLACE FUNCTION public.ghi_danh_da_kich_hoat(enrollment_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(bool_or(public.ho_so_da_kich_hoat(e."registrationId")), false) FROM public.ghi_danh e WHERE e.id = enrollment_id
$function$;

CREATE OR REPLACE FUNCTION public.ghi_danh_xem(p_id integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE kq jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER', 'STUDENT');
  SELECT jsonb_agg(jsonb_build_object('id', e.id, 'status', e.status,
      'student', (SELECT jsonb_build_object('user', public.ten_nguoi_dung(s."userId")) FROM public.ho_so_hoc_vien s WHERE s.id = e."studentId"),
      'class', (SELECT jsonb_build_object('code', c.code, 'name', c.name) FROM public.lop_hoc c WHERE c.id = e."classId"),
      'registration', public.json_khoa_cua_ho_so(e."registrationId")) ORDER BY e.id DESC)
    INTO kq FROM public.ghi_danh e WHERE (p_id IS NULL OR e.id = p_id) AND public.trong_pham_vi(e);
  IF p_id IS NULL THEN RETURN coalesce(kq, '[]'); END IF;
  IF kq IS NULL THEN
    IF public.auth_role() = 'ADMIN' THEN PERFORM public.loi('Không tìm thấy', 'P0002'); ELSE PERFORM public.loi('Không có quyền', '42501'); END IF;
  END IF;
  RETURN kq->0;
END $function$;

CREATE OR REPLACE FUNCTION public.ghi_nhan_da_tra(p_order_code integer, p_so_tien_nhan integer, p_tham_chieu text, p_thoi_gian text, p_du_lieu_goc jsonb, p_nguon text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p public.giao_dich_thanh_toan; n int; v_at timestamp;
BEGIN
  SELECT * INTO p FROM public.giao_dich_thanh_toan WHERE "orderCode" = p_order_code FOR UPDATE;
  IF NOT FOUND OR p.channel <> 'PAYOS' THEN
    INSERT INTO public.nhat_ky_thao_tac (action, entity, "entityId", after) VALUES ('PAYOS_WEBHOOK_UNKNOWN_ORDER', 'Payment', 'order:' || p_order_code, jsonb_build_object('orderCode', p_order_code, 'amount', p_so_tien_nhan));
    RETURN 'UNKNOWN_ORDER';
  END IF;
  IF p_so_tien_nhan < p.amount THEN
    INSERT INTO public.nhat_ky_thao_tac (action, entity, "entityId", after) VALUES ('PAYOS_AMOUNT_MISMATCH', 'Payment', p.id::text, jsonb_build_object('orderCode', p_order_code, 'expected', p.amount, 'received', p_so_tien_nhan));
    RETURN 'AMOUNT_MISMATCH';
  END IF;
  IF p.status = 'PAID' THEN RETURN 'ALREADY_PAID'; END IF;
  IF p.status IN ('CANCELLED', 'EXPIRED') THEN
    -- Trả tiền muộn trên link đã đóng: lưu dữ liệu gốc và báo kế toán, KHÔNG tự cộng vào học phí (kế toán đối soát tay)
    UPDATE public.giao_dich_thanh_toan SET "webhookData" = p_du_lieu_goc, "transactionRef" = coalesce(p_tham_chieu, "transactionRef"), "updatedAt" = now() WHERE id = p.id;
    INSERT INTO public.nhat_ky_thao_tac (action, entity, "entityId", after) VALUES ('PAYOS_LATE_PAYMENT', 'Payment', p.id::text, jsonb_build_object('orderCode', p_order_code, 'amount', p_so_tien_nhan, 'reference', p_tham_chieu, 'linkStatus', p.status, 'source', p_nguon));
    WITH tb AS (INSERT INTO public.thong_bao (title, body) VALUES ('PayOS: tiền về cho link đã đóng', format('Đơn %s (%sđ) đã được trả sau khi link bị %s. Cần kế toán đối soát.', p_order_code, p_so_tien_nhan, p.status)) RETURNING id)
      INSERT INTO public.nguoi_nhan_thong_bao ("notificationId", "userId") SELECT tb.id, u.id FROM tb, public.nguoi_dung u WHERE u.role IN ('ACCOUNTANT', 'ADMIN') AND u."isActive";
    RETURN 'LATE_PAYMENT';
  END IF;
  v_at := CASE WHEN p_thoi_gian ~ '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$' THEN p_thoi_gian::timestamp - interval '7 hours' ELSE now() AT TIME ZONE 'UTC' END;
  UPDATE public.giao_dich_thanh_toan SET status = 'PAID', "paidAt" = v_at, "transactionRef" = p_tham_chieu, "webhookData" = p_du_lieu_goc, "updatedAt" = now() WHERE id = p.id AND status <> 'PAID';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RETURN 'ALREADY_PAID'; END IF;
  INSERT INTO public.nhat_ky_thao_tac (action, entity, "entityId", after) VALUES ('PAYOS_PAID', 'Payment', p.id::text, jsonb_build_object('orderCode', p_order_code, 'amount', p_so_tien_nhan, 'reference', p_tham_chieu, 'source', p_nguon));
  RETURN 'PAID';
END $function$;

CREATE OR REPLACE FUNCTION public.ghi_nhat_ky(p_action text, p_entity text, p_entity_id text, p_after jsonb DEFAULT NULL::jsonb)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after) VALUES (public.auth_user_id(), p_action, p_entity, p_entity_id, p_after)
$function$;

CREATE OR REPLACE FUNCTION public.giao_vien_ban(p_teacher integer, p_start timestamp without time zone, p_end timestamp without time zone)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'type', type, 'startsAt', public.iso("startsAt"), 'endsAt', public.iso("endsAt"), 'note', note) ORDER BY "startsAt"), '[]')
  FROM public.lich_ranh_giao_vien WHERE "teacherId" = p_teacher AND type IN ('BUSY', 'LEAVE') AND "startsAt" < p_end AND "endsAt" > p_start
$function$;

CREATE OR REPLACE FUNCTION public.gui_thong_bao_he_thong(p_actor_id integer, p_user_id integer, p_title text, p_body text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_notif_id integer;
BEGIN
  IF p_user_id IS NULL THEN RETURN; END IF;
  INSERT INTO public.thong_bao (title, body, "createdById")
  VALUES (left(p_title, 150), left(p_body, 5000), p_actor_id)
  RETURNING id INTO v_notif_id;

  INSERT INTO public.nguoi_nhan_thong_bao ("notificationId", "userId", "emailStatus")
  VALUES (v_notif_id, p_user_id, 'SKIPPED'::public."EmailStatus");
END $function$;

CREATE OR REPLACE FUNCTION public.gv_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', t.id,
      'user', jsonb_build_object('id', u.id, 'name', u.name, 'email', u.email, 'isActive', u."isActive"),
      'activeStudents', (SELECT count(*) FROM public.phan_cong_giao_vien a WHERE a."teacherId" = t.id AND a."endedAt" IS NULL)) ORDER BY t.id)
    FROM public.ho_so_giao_vien t JOIN public.nguoi_dung u ON u.id = t."userId"), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.gv_de_xuat_lich_thi(p_session integer, p_enrollment integer, p_comment text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  s public.ky_thi;
  h record;
  x public.dang_ky_du_thi;
  dk jsonb;
  admin_rec record;
  v_kind_label text;
BEGIN
  IF length(coalesce(p_comment, '')) > 1000 THEN PERFORM public.loi('Nhận xét tối đa 1000 ký tự'); END IF;
  IF NOT coalesce(public.la_giao_vien_cua(p_enrollment), false) THEN
    PERFORM public.loi('Bạn chỉ được đề xuất lịch thi cho học viên mình phụ trách', '42501');
  END IF;

  SELECT * INTO s FROM public.ky_thi WHERE id = p_session;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;

  SELECT e.status, r.id reg, r."feeSchedule" lich, r."installment2DueDate" han,
         c."licenseClassCode" code, u.name student_name,
         cl."startDate" class_start, cl."endDate" class_end
  INTO h
  FROM public.ghi_danh e
  JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
  JOIN public.nguoi_dung u ON u.id = sp."userId"
  JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
  JOIN public.khoa_hoc c ON c.id = r."courseId"
  LEFT JOIN public.lop_hoc cl ON cl.id = e."classId"
  WHERE e.id = p_enrollment;

  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code <> s."licenseClassCode" THEN PERFORM public.loi('Học viên không đúng hạng của kỳ thi'); END IF;
  IF h.status::text NOT IN ('STUDYING', 'COMPLETED', 'EXAMINING') THEN PERFORM public.loi('Học viên không ở trạng thái được dự thi'); END IF;

  IF h.class_end IS NOT NULL AND s."examDate" < h.class_end THEN
    PERFORM public.loi(format('Ngày thi (%s) phải từ ngày kết thúc khóa học (%s) trở đi.',
      to_char(s."examDate", 'DD/MM/YYYY'), to_char(h.class_end, 'DD/MM/YYYY')));
  END IF;

  dk := public.kiem_tra_dieu_kien_enrollment(p_enrollment);
  IF NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên không được sắp vào lịch thi. Học viên phải tiếp tục ôn tập.');
  END IF;

  IF h.han IS NULL AND cardinality(h.lich) >= 2 THEN
    UPDATE public.ho_so_dang_ky SET "installment2DueDate" = s."tuitionDueDate" WHERE id = h.reg;
  END IF;

  BEGIN
    INSERT INTO public.dang_ky_du_thi (
      "sessionId", "enrollmentId", status, "teacherReadinessConfirmed",
      "teacherComment", "teacherConfirmedById", "teacherConfirmedAt", "eligibilitySnapshot"
    )
    VALUES (
      p_session, p_enrollment, 'PENDING'::public."ExamRegStatus", true,
      nullif(btrim(p_comment), ''), me, now(), dk
    )
    RETURNING * INTO x;
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Học viên đã được đề xuất vào kỳ thi này', '23505');
  END;

  PERFORM public.ghi_nhat_ky('PROPOSE_EXAM_REGISTRATION', 'ExamRegistration', x.id::text, jsonb_build_object('sessionId', p_session, 'enrollmentId', p_enrollment));

  v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
  FOR admin_rec IN SELECT id FROM public.nguoi_dung WHERE role = 'ADMIN' AND "isActive" LOOP
    PERFORM public.gui_thong_bao_he_thong(
      me,
      admin_rec.id,
      format('Đề xuất lịch thi mới: %s', h.student_name),
      format('Giáo viên đã đề xuất học viên %s (đủ 100%% 3 điều kiện) vào kỳ %s hạng %s ngày %s. Vui lòng vào Lịch thi & Kỳ thi để duyệt.',
        h.student_name, v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'))
    );
  END LOOP;

  RETURN public.json_dang_ky_thi(x);
END $function$;

CREATE OR REPLACE FUNCTION public.gv_hoc_vien(p_id integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE kq jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('TEACHER');
  SELECT jsonb_agg(public.gv_tom_tat_hoc_vien(e) ORDER BY e.id DESC) INTO kq FROM public.ghi_danh e
  WHERE (p_id IS NULL OR e.id = p_id) AND public.la_giao_vien_cua(e.id) AND public.ho_so_da_kich_hoat(e."registrationId");
  IF p_id IS NULL THEN RETURN coalesce((SELECT jsonb_agg(x - 'attempts') FROM jsonb_array_elements(kq) x), '[]'); END IF;
  IF kq IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  RETURN kq->0;
END $function$;

CREATE OR REPLACE FUNCTION public.gv_ky_thi_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('TEACHER');
  RETURN jsonb_build_object(
    'sessions', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'kind', s.kind,
          'licenseClassCode', s."licenseClassCode",
          'examDate', to_char(s."examDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
          'tuitionDueDate', to_char(s."tuitionDueDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
          'location', s.location,
          'note', s.note
        ) ORDER BY s."examDate" ASC
      )
      FROM public.ky_thi s
    ), '[]'::jsonb),
    'students', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'enrollmentId', e.id,
          'studentName', u.name,
          'studentEmail', u.email,
          'licenseClassCode', c."licenseClassCode",
          'transmission', c.transmission,
          'className', cl.name,
          'eligibility', public.kiem_tra_dieu_kien_enrollment(e.id),
          'registeredSessionIds', coalesce((
            SELECT jsonb_agg(er."sessionId")
            FROM public.dang_ky_du_thi er
            WHERE er."enrollmentId" = e.id AND er.status <> 'REJECTED'
          ), '[]'::jsonb)
        ) ORDER BY u.name ASC
      )
      FROM public.ghi_danh e
      JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = sp."userId"
      JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
      JOIN public.khoa_hoc c ON c.id = r."courseId"
      LEFT JOIN public.lop_hoc cl ON cl.id = e."classId"
      WHERE public.la_giao_vien_cua(e.id)
        AND public.ho_so_da_kich_hoat(e."registrationId")
        AND e.status::text IN ('STUDYING', 'COMPLETED', 'EXAMINING')
    ), '[]'::jsonb)
  );
END $function$;

CREATE OR REPLACE FUNCTION public.gv_tom_tat_hoc_vien(e ghi_danh)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH code_cte AS (
    SELECT c."licenseClassCode" AS code
    FROM public.ho_so_dang_ky r JOIN public.khoa_hoc c ON c.id = r."courseId"
    WHERE r.id = e."registrationId"
  ),
  mo AS (
    SELECT m.id, m.title, m."order", count(l.id) AS total, count(p."lessonId") AS done
    FROM public.bai_hoc l JOIN public.hoc_phan m ON m.id = l."moduleId"
    LEFT JOIN public.tien_do_bai_hoc p ON p."lessonId" = l.id AND p."enrollmentId" = e.id AND p."completedAt" IS NOT NULL
    WHERE l."isPublished" AND m."isPublished"
      AND (m."licenseClassCode" IS NULL OR m."licenseClassCode" = (SELECT code FROM code_cte))
    GROUP BY m.id, m.title, m."order"
  ),
  de AS (
    SELECT
      coalesce((
        SELECT count(*)::int FROM public.bo_de_thi ep JOIN public.cau_hinh_de_thi ec ON ec.id = ep."examConfigId"
        WHERE ec."licenseClassCode" = (SELECT code FROM code_cte) AND ep."isActive"
      ), 20) AS total,
      coalesce((
        SELECT count(DISTINCT a."paperId")::int
        FROM public.luot_thi_thu a
        JOIN public.bo_de_thi ep ON ep.id = a."paperId"
        JOIN public.cau_hinh_de_thi ec ON ec.id = ep."examConfigId"
        WHERE a."enrollmentId" = e.id AND a."submittedAt" IS NOT NULL AND a.passed = true
          AND ec."licenseClassCode" = (SELECT code FROM code_cte) AND ep."isActive"
      ), 0) AS passed_papers
  ),
  luot AS (SELECT a AS a, a.passed, a."submittedAt" FROM public.luot_thi_thu a WHERE a."enrollmentId" = e.id AND a."submittedAt" IS NOT NULL)
  SELECT jsonb_build_object(
    'id', e.id, 'status', e.status, 'enrolledAt', public.iso(e."enrolledAt"),
    'student', (SELECT jsonb_build_object('user', jsonb_build_object('name', u.name, 'email', u.email)) FROM public.ho_so_hoc_vien s JOIN public.nguoi_dung u ON u.id = s."userId" WHERE s.id = e."studentId"),
    'class', (SELECT jsonb_build_object('code', c.code, 'name', c.name, 'licenseClassCode', c."licenseClassCode") FROM public.lop_hoc c WHERE c.id = e."classId"),
    'registration', public.json_khoa_cua_ho_so(e."registrationId"),
    'assignedSince', (SELECT public.iso(a."startedAt") FROM public.phan_cong_giao_vien a WHERE a."enrollmentId" = e.id AND a."endedAt" IS NULL),
    'theory', (SELECT jsonb_build_object('done', de.passed_papers, 'total', de.total) FROM de),
    'modules', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'title', title, 'done', done, 'total', total) ORDER BY "order", id) FROM mo), '[]'),
    'exams', jsonb_build_object(
      'count', (SELECT count(*) FROM luot),
      'passed', (SELECT count(*) FROM luot WHERE passed),
      'last', (SELECT public.thi_dong_luot(a) FROM luot ORDER BY "submittedAt" DESC LIMIT 1)
    ),
    'attempts', coalesce((SELECT jsonb_agg(public.thi_dong_luot(a) ORDER BY "submittedAt" DESC) FROM luot), '[]')
  )
$function$;

CREATE OR REPLACE FUNCTION public.ho_so_chi_tiet(p_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r public.ho_so_dang_ky; v_role text := public.auth_role(); v_lc text; j jsonb;
BEGIN
  IF v_role NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT * INTO r FROM public.ho_so_dang_ky WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  SELECT "licenseClassCode" INTO v_lc FROM public.khoa_hoc WHERE id = r."courseId";
  j := jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName", 'birthDate', to_char(r."birthDate", 'YYYY-MM-DD"T00:00:00.000Z"'), 'phone', r.phone, 'email', r.email,
        'address', r.address, 'currentLicense', r."currentLicense", 'consentAt', public.iso(r."consentAt"), 'courseId', r."courseId", 'intakeId', r."intakeId", 'status', r.status,
        'note', r.note, 'createdAt', public.iso(r."createdAt"), 'feeSchedule', to_jsonb(r."feeSchedule"), 'updatedAt', public.iso(r."updatedAt"),
        'installment2DueDate', to_char(r."installment2DueDate", 'YYYY-MM-DD"T00:00:00.000Z"'), 'leadSource', r."leadSource", 'nextCallbackAt', public.iso(r."nextCallbackAt"),
        'course', (SELECT jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission) FROM public.khoa_hoc c WHERE c.id = r."courseId"),
        'intake', (SELECT jsonb_build_object('startDate', to_char(i."startDate", 'YYYY-MM-DD"T00:00:00.000Z"')) FROM public.dot_khai_giang i WHERE i.id = r."intakeId"),
        'enrollment', (SELECT jsonb_build_object('class', (SELECT jsonb_build_object('code', k.code, 'name', k.name) FROM public.lop_hoc k WHERE k.id = e."classId")) FROM public.ghi_danh e WHERE e."registrationId" = r.id),
        'logs', coalesce((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'registrationId', l."registrationId", 'oldStatus', l."oldStatus", 'newStatus', l."newStatus", 'changedById', l."changedById",
                  'createdAt', public.iso(l."createdAt"), 'note', l.note, 'changedBy', (SELECT jsonb_build_object('name', u.name) FROM public.nguoi_dung u WHERE u.id = l."changedById")) ORDER BY l."createdAt" DESC, l.id DESC)
                  FROM public.nhat_ky_ho_so l WHERE l."registrationId" = r.id), '[]'::jsonb),
        'duplicates', coalesce((SELECT jsonb_agg(jsonb_build_object('code', d.code, 'status', d.status) ORDER BY d."createdAt" DESC) FROM public.ho_so_dang_ky d WHERE d."nationalIdHash" = r."nationalIdHash" AND d.id <> r.id), '[]'::jsonb),
        'account', (SELECT jsonb_build_object('name', u.name, 'email', u.email) FROM public.nguoi_dung u WHERE r.email IS NOT NULL AND u.email = r.email AND u.role = 'STUDENT' LIMIT 1),
        'classes', coalesce((SELECT jsonb_agg(jsonb_build_object('id', k.id, 'code', k.code, 'name', k.name) ORDER BY k."startDate" DESC) FROM public.lop_hoc k WHERE k."licenseClassCode" = v_lc), '[]'::jsonb),
        'next', to_jsonb(public.ho_so_trang_thai_tiep(r.status, v_role)));
  PERFORM public.ghi_nhat_ky('VIEW_REGISTRATION', 'Registration', p_id::text);
  RETURN j;
END $function$;

CREATE OR REPLACE FUNCTION public.ho_so_chuyen(p_id integer, p_cu "RegistrationStatus", p_moi "RegistrationStatus", p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF p_cu <> p_moi THEN UPDATE public.ho_so_dang_ky SET status = p_moi, "updatedAt" = now() WHERE id = p_id; END IF;
  INSERT INTO public.nhat_ky_ho_so ("registrationId", "oldStatus", "newStatus", "changedById", note) VALUES (p_id, p_cu, p_moi, public.auth_user_id(), nullif(btrim(p_note), ''));
END $function$;

CREATE OR REPLACE FUNCTION public.ho_so_chuyen_trang_thai(p_id integer, p_status "RegistrationStatus", p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_role text := public.auth_role(); v_cu public."RegistrationStatus";
BEGIN
  IF v_role NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT status INTO v_cu FROM public.ho_so_dang_ky WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  IF NOT (p_status::text = ANY (public.ho_so_trang_thai_tiep(v_cu, v_role))) THEN RAISE EXCEPTION 'Không được chuyển sang trạng thái này'; END IF;
  PERFORM public.ho_so_chuyen(p_id, v_cu, p_status, p_note);
END $function$;

CREATE OR REPLACE FUNCTION public.ho_so_da_kich_hoat(reg_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT r.status NOT IN ('CANCELLED', 'REJECTED')
     AND coalesce((SELECT sum(p.amount) FROM public.giao_dich_thanh_toan p WHERE p."registrationId" = r.id AND p.status = 'PAID'), 0)
         >= coalesce(r."feeSchedule"[1], (SELECT f.amount FROM public.dot_dong_hoc_phi f WHERE f."courseId" = r."courseId" ORDER BY f."order" LIMIT 1), 0)
  FROM public.ho_so_dang_ky r WHERE r.id = reg_id
$function$;

CREATE OR REPLACE FUNCTION public.ho_so_danh_sach(p_status text DEFAULT NULL::text, p_lead text DEFAULT NULL::text, p_callback_due boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_het timestamp := ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 1)::timestamp - interval '7 hours' - interval '1 millisecond';
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'items', coalesce((SELECT jsonb_agg(x.j ORDER BY x.k) FROM (
        SELECT jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName", 'phone', r.phone, 'status', r.status, 'leadSource', r."leadSource",
                 'nextCallbackAt', public.iso(r."nextCallbackAt"), 'createdAt', public.iso(r."createdAt"),
                 'course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission)) AS j,
               CASE WHEN p_callback_due THEN extract(epoch FROM r."nextCallbackAt") ELSE -extract(epoch FROM r."createdAt") END AS k
          FROM public.ho_so_dang_ky r JOIN public.khoa_hoc c ON c.id = r."courseId"
         WHERE (p_status IS NULL OR r.status::text = p_status) AND (p_lead IS NULL OR r."leadSource"::text = p_lead)
           AND (NOT p_callback_due OR r."nextCallbackAt" <= v_het)
         ORDER BY k LIMIT 200) x), '[]'::jsonb),
    'counts', coalesce((SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*) n FROM public.ho_so_dang_ky GROUP BY status) s), '{}'::jsonb));
END $function$;

CREATE OR REPLACE FUNCTION public.ho_so_duyet_giay_to(p_reg integer, p_type "DocumentType", p_status "DocumentStatus", p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v boolean := p_status = 'VERIFIED';
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.ho_so_dang_ky WHERE id = p_reg) THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.giay_to_hoc_vien ("registrationId", type, status, note, "verifiedById", "verifiedAt")
    VALUES (p_reg, p_type, p_status, nullif(btrim(p_note), ''), CASE WHEN v THEN public.auth_user_id() END, CASE WHEN v THEN now() AT TIME ZONE 'UTC' END)
    ON CONFLICT ("registrationId", type) DO UPDATE SET status = excluded.status, note = excluded.note, "verifiedById" = excluded."verifiedById", "verifiedAt" = excluded."verifiedAt", "updatedAt" = now();
  PERFORM public.ghi_nhat_ky('REVIEW_DOCUMENT', 'Registration', p_reg::text, jsonb_build_object('type', p_type, 'status', p_status));
END $function$;

CREATE OR REPLACE FUNCTION public.ho_so_ghi_danh(p_id integer, p_class_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r record; cl record; v_student int;
BEGIN
  IF public.auth_role() <> 'ADMIN' THEN RAISE EXCEPTION 'Chỉ ADMIN được xếp lớp' USING ERRCODE = '42501'; END IF;
  SELECT g.status, g.email, g."createdAt", c."licenseClassCode" INTO r
  FROM public.ho_so_dang_ky g JOIN public.khoa_hoc c ON c.id = g."courseId"
  WHERE g.id = p_id FOR UPDATE OF g;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  IF r.status <> 'APPROVED' THEN RAISE EXCEPTION 'Hồ sơ phải được duyệt trước khi xếp lớp'; END IF;

  SELECT id, "licenseClassCode", "startDate", "endDate" INTO cl
  FROM public.lop_hoc WHERE id = p_class_id;
  IF NOT FOUND OR cl."licenseClassCode" <> r."licenseClassCode" THEN
    RAISE EXCEPTION 'Lớp không đúng hạng của hồ sơ';
  END IF;
  IF r."createdAt"::date > cl."startDate" THEN
    RAISE EXCEPTION 'Ngày đăng ký (%) sau ngày khai giảng của lớp (%). Hãy chọn lớp khai giảng từ ngày đăng ký trở đi.',
      to_char(r."createdAt"::date, 'DD/MM/YYYY'), to_char(cl."startDate", 'DD/MM/YYYY');
  END IF;

  SELECT s.id INTO v_student FROM public.ho_so_hoc_vien s JOIN public.nguoi_dung u ON u.id = s."userId" WHERE u.email = r.email AND u.role = 'STUDENT' LIMIT 1;
  IF v_student IS NULL THEN RAISE EXCEPTION 'Tạo tài khoản học viên trước đã'; END IF;
  PERFORM public.ho_so_chuyen(p_id, 'APPROVED', 'ASSIGNED', NULL);
  INSERT INTO public.ghi_danh ("studentId", "registrationId", "classId", "enrolledAt")
  VALUES (v_student, p_id, p_class_id, r."createdAt");
END $function$;

CREATE OR REPLACE FUNCTION public.ho_so_giay_to(p_reg integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.ho_so_dang_ky WHERE id = p_reg) THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  RETURN (SELECT jsonb_agg(jsonb_build_object('type', t.v, 'status', coalesce(d.status::text, 'MISSING'), 'note', d.note, 'verifiedAt', public.iso(d."verifiedAt"),
      'verifiedBy', (SELECT jsonb_build_object('name', u.name) FROM public.nguoi_dung u WHERE u.id = d."verifiedById")) ORDER BY t.o)
    FROM unnest(enum_range(NULL::public."DocumentType")) WITH ORDINALITY t(v, o) LEFT JOIN public.giay_to_hoc_vien d ON d."registrationId" = p_reg AND d.type = t.v);
END $function$;

CREATE OR REPLACE FUNCTION public.ho_so_nguon_khach(p_id integer, p_patch jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  UPDATE public.ho_so_dang_ky SET
    "leadSource" = CASE WHEN p_patch ? 'leadSource' THEN (p_patch ->> 'leadSource')::public."LeadSource" ELSE "leadSource" END,
    "nextCallbackAt" = CASE WHEN p_patch ? 'nextCallbackAt' THEN ((p_patch ->> 'nextCallbackAt')::timestamptz AT TIME ZONE 'UTC') ELSE "nextCallbackAt" END,
    "updatedAt" = now()
   WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  PERFORM public.ghi_nhat_ky('UPDATE_REGISTRATION_LEAD', 'Registration', p_id::text, p_patch);
END $function$;

CREATE OR REPLACE FUNCTION public.ho_so_them_ghi_chu(p_id integer, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_cu public."RegistrationStatus";
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'CONSULTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF nullif(btrim(p_note), '') IS NULL OR length(p_note) > 500 THEN RAISE EXCEPTION 'Ghi chú từ 1 đến 500 ký tự'; END IF;
  SELECT status INTO v_cu FROM public.ho_so_dang_ky WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  PERFORM public.ho_so_chuyen(p_id, v_cu, v_cu, p_note);
END $function$;

CREATE OR REPLACE FUNCTION public.huy_phieu_thu(p_id integer, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p public.giao_dich_thanh_toan;
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF nullif(btrim(p_reason), '') IS NULL OR length(p_reason) > 500 THEN RAISE EXCEPTION 'Phải nhập lý do hủy (tối đa 500 ký tự)'; END IF;
  SELECT * INTO p FROM public.giao_dich_thanh_toan WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có phiếu thu này' USING ERRCODE = 'P0002'; END IF;
  IF p.channel <> 'CASH' THEN RAISE EXCEPTION 'Chỉ hủy được phiếu thu tại quầy; tiền PayOS đối soát với PayOS'; END IF;
  IF p.status <> 'PAID' THEN RAISE EXCEPTION 'Phiếu thu đã hủy hoặc chưa thanh toán' USING ERRCODE = '23505'; END IF;
  UPDATE public.giao_dich_thanh_toan SET status = 'CANCELLED', "updatedAt" = now() WHERE id = p_id;
  PERFORM public.ghi_nhat_ky('CANCEL_CASH_PAYMENT', 'Payment', p_id::text, jsonb_build_object('registrationId', p."registrationId", 'amount', p.amount, 'installment', p.installment, 'reason', btrim(p_reason)));
  RETURN jsonb_build_object('id', p_id, 'status', 'CANCELLED');
END $function$;

CREATE OR REPLACE FUNCTION public.hv_bai_hoc(p_id integer, p_enrollment integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat(); l record; v_enr int;
BEGIN
  SELECT l2.id, l2.title, l2.content, m.id mid, m.title mtitle, m."licenseClassCode" mcode INTO l FROM public.bai_hoc l2 JOIN public.hoc_phan m ON m.id = l2."moduleId" WHERE l2.id = p_id AND l2."isPublished" AND m."isPublished";
  IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy' USING ERRCODE = 'P0002'; END IF;
  v_enr := public.hv_ghi_danh_cua(u, l.mcode, p_enrollment);
  IF v_enr IS NULL THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object('id', l.id, 'title', l.title, 'content', l.content,
    'module', jsonb_build_object('id', l.mid, 'title', l.mtitle, 'licenseClassCode', l.mcode),
    'resources', coalesce((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'type', r.type, 'url', r.url) ORDER BY r."order", r.id) FROM public.tai_lieu_hoc_tap r WHERE r."lessonId" = l.id), '[]'::jsonb),
    'enrollmentId', v_enr, 'completedAt', public.iso((SELECT p."completedAt" FROM public.tien_do_bai_hoc p WHERE p."enrollmentId" = v_enr AND p."lessonId" = p_id)));
END $function$;

CREATE OR REPLACE FUNCTION public.hv_cau_sai()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(j ORDER BY n DESC, qid) FROM (
    SELECT q.id qid, count(*) n, jsonb_build_object('id', q.id, 'content', q.content, 'imageUrl', q."imageUrl", 'isCritical', q."isCritical", 'explanation', q.explanation, 'wrongCount', count(*),
        'answers', (SELECT jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content, 'isCorrect', a."isCorrect") ORDER BY a."order") FROM public.dap_an a WHERE a."questionId" = q.id)) j
      FROM public.chi_tiet_bai_thi_thu x JOIN public.luot_thi_thu t ON t.id = x."attemptId" JOIN public.ghi_danh e ON e.id = t."enrollmentId" JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
      JOIN public.cau_hoi q ON q.id = x."questionId"
     WHERE sp."userId" = u AND t."submittedAt" IS NOT NULL AND x."isCorrect" = false GROUP BY q.id ORDER BY n DESC, q.id LIMIT 50) s), '[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.hv_danh_dau_giay_to(p_reg integer, p_type "DocumentType", p_submitted boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE cu public."DocumentStatus";
BEGIN
  PERFORM public.yeu_cau_da_kich_hoat();
  IF NOT public.la_hoc_vien_cua(p_reg) THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT status INTO cu FROM public.giay_to_hoc_vien WHERE "registrationId" = p_reg AND type = p_type;
  IF cu = 'VERIFIED' THEN RAISE EXCEPTION 'Giấy tờ đã được xác minh' USING ERRCODE = '23505'; END IF;
  INSERT INTO public.giay_to_hoc_vien ("registrationId", type, status) VALUES (p_reg, p_type, CASE WHEN p_submitted THEN 'SUBMITTED' ELSE 'MISSING' END)
    ON CONFLICT ("registrationId", type) DO UPDATE SET status = excluded.status, "updatedAt" = now();
END $function$;

CREATE OR REPLACE FUNCTION public.hv_danh_muc(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title,
    'lessons', (SELECT jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title) ORDER BY l."order", l.id) FROM public.bai_hoc l WHERE l."moduleId" = m.id AND l."isPublished")) ORDER BY m."order", m.id), '[]'::jsonb)
  FROM public.hoc_phan m WHERE m."isPublished" AND (m."licenseClassCode" IS NULL OR m."licenseClassCode" = p_code) AND EXISTS (SELECT 1 FROM public.bai_hoc l WHERE l."moduleId" = m.id AND l."isPublished")
$function$;

CREATE OR REPLACE FUNCTION public.hv_dieu_kien_thi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(
      jsonb_build_object(
        'enrollmentId', e.id,
        'status', e.status,
        'licenseClassCode', c."licenseClassCode",
        'transmission', c.transmission,
        'eligibility', public.kiem_tra_dieu_kien_enrollment(e.id)
      ) ORDER BY e.id DESC
    )
    FROM public.ghi_danh e
    JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
    JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
    JOIN public.khoa_hoc c ON c.id = r."courseId"
    WHERE sp."userId" = u
  ), '[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.hv_ghi_danh_cua(u integer, p_class text, p_enrollment integer)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT e.id FROM public.ghi_danh e JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId" JOIN public.ho_so_dang_ky r ON r.id = e."registrationId" JOIN public.khoa_hoc c ON c.id = r."courseId"
   WHERE sp."userId" = u AND (p_enrollment IS NULL OR e.id = p_enrollment) AND (p_class IS NULL OR c."licenseClassCode" = p_class) ORDER BY e.id DESC LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION public.hv_giay_to()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'documents', (
      SELECT jsonb_agg(jsonb_build_object('type', t.v, 'status', coalesce(d.status::text, 'MISSING'), 'note', d.note, 'verifiedAt', public.iso(d."verifiedAt")) ORDER BY t.o)
        FROM unnest(enum_range(NULL::public."DocumentType")) WITH ORDINALITY t(v, o) LEFT JOIN public.giay_to_hoc_vien d ON d."registrationId" = r.id AND d.type = t.v)) ORDER BY r.id)
    FROM public.ho_so_dang_ky r WHERE public.la_hoc_vien_cua(r.id)), '[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.hv_hoan_thanh_bai(p_id integer, p_enrollment integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat(); v_code text; v_found boolean; v_enr int; v_at timestamp;
BEGIN
  SELECT true, m."licenseClassCode" INTO v_found, v_code FROM public.bai_hoc l JOIN public.hoc_phan m ON m.id = l."moduleId" WHERE l.id = p_id AND l."isPublished" AND m."isPublished";
  IF v_found IS NOT TRUE THEN RAISE EXCEPTION 'Không tìm thấy' USING ERRCODE = 'P0002'; END IF;
  v_enr := public.hv_ghi_danh_cua(u, v_code, p_enrollment);
  IF v_enr IS NULL THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT "completedAt" INTO v_at FROM public.tien_do_bai_hoc WHERE "enrollmentId" = v_enr AND "lessonId" = p_id;
  IF v_at IS NULL THEN
    v_at := now() AT TIME ZONE 'UTC';
    INSERT INTO public.tien_do_bai_hoc ("enrollmentId", "lessonId", "completedAt") VALUES (v_enr, p_id, v_at)
      ON CONFLICT ("enrollmentId", "lessonId") DO UPDATE SET "completedAt" = excluded."completedAt", "updatedAt" = now();
  END IF;
  RETURN jsonb_build_object('completedAt', public.iso(v_at));
END $function$;

CREATE OR REPLACE FUNCTION public.hv_ly_thuyet()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('enrollmentId', e.id, 'licenseClassCode', c."licenseClassCode",
      'modules', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', m ->> 'id', 'title', m ->> 'title') || jsonb_build_object('id', (m ->> 'id')::int,
          'lessons', (SELECT coalesce(jsonb_agg(l || jsonb_build_object('done', EXISTS (SELECT 1 FROM public.tien_do_bai_hoc p WHERE p."enrollmentId" = e.id AND p."lessonId" = (l ->> 'id')::int AND p."completedAt" IS NOT NULL))), '[]'::jsonb) FROM jsonb_array_elements(m -> 'lessons') l))), '[]'::jsonb)
          FROM jsonb_array_elements(public.hv_danh_muc(c."licenseClassCode")) m)) ORDER BY e.id DESC)
    FROM public.ghi_danh e JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId" JOIN public.ho_so_dang_ky r ON r.id = e."registrationId" JOIN public.khoa_hoc c ON c.id = r."courseId" WHERE sp."userId" = u), '[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.hv_tong_quan()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'status', e.status, 'enrolledAt', public.iso(e."enrolledAt"),
      'class', (SELECT jsonb_build_object('code', k.code, 'name', k.name, 'startDate', to_char(k."startDate", 'YYYY-MM-DD"T00:00:00.000Z"'), 'endDate', to_char(k."endDate", 'YYYY-MM-DD"T00:00:00.000Z"')) FROM public.lop_hoc k WHERE k.id = e."classId"),
      'registration', jsonb_build_object('course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission)),
      'teacher', (SELECT gv.name FROM public.phan_cong_giao_vien a JOIN public.ho_so_giao_vien tp ON tp.id = a."teacherId" JOIN public.nguoi_dung gv ON gv.id = tp."userId" WHERE a."enrollmentId" = e.id AND a."endedAt" IS NULL LIMIT 1),
      'nextSchedule', (SELECT jsonb_build_object('id', s.id, 'startsAt', public.iso(s."startsAt"), 'endsAt', public.iso(s."endsAt"), 'content', s.content, 'status', s.status,
            'teacher', jsonb_build_object('user', jsonb_build_object('name', (SELECT gv.name FROM public.ho_so_giao_vien tp JOIN public.nguoi_dung gv ON gv.id = tp."userId" WHERE tp.id = s."teacherId"))),
            'vehicle', (SELECT jsonb_build_object('plate', v.plate) FROM public.xe_tap_lai v WHERE v.id = s."vehicleId"))
          FROM public.lich_thuc_hanh s WHERE s."enrollmentId" = e.id AND s.status <> 'CANCELLED' AND s."endsAt" >= (now() AT TIME ZONE 'UTC') ORDER BY s."startsAt" LIMIT 1),
      'theory', jsonb_build_object(
        'done', (SELECT count(*) FROM public.tien_do_bai_hoc p JOIN public.bai_hoc l ON l.id = p."lessonId" JOIN public.hoc_phan m ON m.id = l."moduleId" WHERE p."enrollmentId" = e.id AND p."completedAt" IS NOT NULL AND l."isPublished" AND m."isPublished"),
        'total', (SELECT coalesce(sum(jsonb_array_length(x -> 'lessons')), 0) FROM jsonb_array_elements(public.hv_danh_muc(c."licenseClassCode")) x)),
      'practice', jsonb_build_object(
        'sessions', (SELECT count(*) FROM public.buoi_thuc_hanh ps JOIN public.lich_thuc_hanh s ON s.id = ps."scheduleId" WHERE s."enrollmentId" = e.id AND ps.attendance = 'PRESENT'),
        'minutes', (SELECT coalesce(sum(round(extract(epoch FROM ps."endedAt" - ps."startedAt") / 60)), 0) FROM public.buoi_thuc_hanh ps JOIN public.lich_thuc_hanh s ON s.id = ps."scheduleId" WHERE s."enrollmentId" = e.id AND ps.attendance = 'PRESENT' AND ps."startedAt" IS NOT NULL AND ps."endedAt" IS NOT NULL))
    ) ORDER BY e.id DESC)
    FROM public.ghi_danh e JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId" JOIN public.ho_so_dang_ky r ON r.id = e."registrationId" JOIN public.khoa_hoc c ON c.id = r."courseId" WHERE sp."userId" = u), '[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.json_bai_viet_qt(p bai_viet)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', p.id, 'slug', p.slug, 'title', p.title, 'summary', p.summary, 'imageUrl', p."imageUrl", 'publishedAt', public.iso(p."publishedAt"), 'updatedAt', public.iso(p."updatedAt"),
    'category', (SELECT jsonb_build_object('id', c.id, 'name', c.name) FROM public.danh_muc_bai_viet c WHERE c.id = p."categoryId"))
$function$;

CREATE OR REPLACE FUNCTION public.json_buoi_ly_thuyet(t lich_ly_thuyet)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', t.id, 'startsAt', public.iso(t."startsAt"), 'endsAt', public.iso(t."endsAt"), 'room', t.room, 'meetingUrl', t."meetingUrl", 'content', t.content, 'status', t.status,
    'class', (SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name) FROM public.lop_hoc c WHERE c.id = t."classId"),
    'teacher', public.json_giao_vien(t."teacherId"))
$function$;

CREATE OR REPLACE FUNCTION public.json_buoi_thuc_hanh(s buoi_thuc_hanh)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', s.id, 'attendance', s.attendance, 'startedAt', public.iso(s."startedAt"), 'endedAt', public.iso(s."endedAt"),
    'content', s.content, 'comment', s.comment, 'visibleToStudent', s."visibleToStudent",
    'vehicle', (SELECT jsonb_build_object('id', v.id, 'plate', v.plate) FROM public.xe_tap_lai v WHERE v.id = s."vehicleId"),
    'recordedBy', public.ten_nguoi_dung(s."recordedById"), 'createdAt', public.iso(s."createdAt"),
    'evaluations', coalesce((SELECT jsonb_agg(jsonb_build_object('skill', x.skill, 'result', x.result, 'comment', x.comment)) FROM public.danh_gia_thuc_hanh x WHERE x."sessionId" = s.id), '[]'))
$function$;

CREATE OR REPLACE FUNCTION public.json_cau_hinh_thi(c cau_hinh_de_thi)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', c.id, 'licenseClassCode', c."licenseClassCode", 'effectiveFrom', public.iso(c."effectiveFrom"::timestamp), 'questionCount', c."questionCount", 'criticalCount', c."criticalCount", 'durationMinutes', c."durationMinutes", 'passScore', c."passScore")
$function$;

CREATE OR REPLACE FUNCTION public.json_cau_hoi_qt(q cau_hoi)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', q.id, 'content', q.content, 'imageUrl', q."imageUrl", 'explanation', q.explanation, 'isCritical', q."isCritical", 'isActive', q."isActive", 'moduleId', q."moduleId",
    'module', (SELECT jsonb_build_object('title', m.title) FROM public.hoc_phan m WHERE m.id = q."moduleId"),
    'licenseClasses', coalesce((SELECT jsonb_agg(jsonb_build_object('licenseClassCode', l."licenseClassCode")) FROM public.cau_hoi_theo_hang l WHERE l."questionId" = q.id), '[]'),
    'answers', coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content, 'isCorrect', a."isCorrect") ORDER BY a."order") FROM public.dap_an a WHERE a."questionId" = q.id), '[]'),
    '_count', jsonb_build_object('attemptAnswers', (SELECT count(*) FROM public.chi_tiet_bai_thi_thu x WHERE x."questionId" = q.id), 'papers', (SELECT count(*) FROM public.cau_hoi_bo_de x WHERE x."questionId" = q.id)))
$function$;

CREATE OR REPLACE FUNCTION public.json_dang_ky_thi(x dang_ky_du_thi)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', x.id, 'enrollmentId', x."enrollmentId", 'status', x.status, 'teacherReadinessConfirmed', x."teacherReadinessConfirmed", 'teacherComment', x."teacherComment",
    'teacherConfirmedAt', public.iso(x."teacherConfirmedAt"), 'simulationScore', x."simulationScore"::float8, 'approvedAt', public.iso(x."approvedAt"), 'result', x.result, 'resultNote', x."resultNote",
    'session', (SELECT jsonb_build_object('id', s.id, 'kind', s.kind, 'licenseClassCode', s."licenseClassCode", 'examDate', public.iso(s."examDate"::timestamp), 'tuitionDueDate', public.iso(s."tuitionDueDate"::timestamp), 'location', s.location) FROM public.ky_thi s WHERE s.id = x."sessionId"),
    'enrollment', (SELECT jsonb_build_object('student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))) FROM public.ghi_danh e JOIN public.ho_so_hoc_vien p ON p.id = e."studentId" WHERE e.id = x."enrollmentId"),
    'eligibility', public.dieu_kien_du_thi(x))
$function$;

CREATE OR REPLACE FUNCTION public.json_dat_them(b dang_ky_tap_them)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', b.id, 'enrollmentId', b."enrollmentId", 'startsAt', public.iso(b."startsAt"), 'endsAt', public.iso(b."endsAt"), 'hours', b.hours, 'hourlyRate', b."hourlyRate", 'amount', b.amount,
    'status', b.status, 'studentNote', b."studentNote", 'reviewNote', b."reviewNote", 'reviewedAt', public.iso(b."reviewedAt"), 'scheduleId', b."scheduleId", 'feeId', b."feeId", 'createdAt', public.iso(b."createdAt"),
    'enrollment', (SELECT jsonb_build_object('student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))) FROM public.ghi_danh e JOIN public.ho_so_hoc_vien p ON p.id = e."studentId" WHERE e.id = b."enrollmentId"),
    'vehicle', (SELECT jsonb_build_object('id', v.id, 'plate', v.plate) FROM public.xe_tap_lai v WHERE v.id = b."vehicleId"),
    'teacher', public.json_giao_vien(b."teacherId"),
    'fee', (SELECT jsonb_build_object('id', f.id, 'status', f.status) FROM public.phi_phat_sinh f WHERE f.id = b."feeId"))
$function$;

CREATE OR REPLACE FUNCTION public.json_giao_vien(p_id integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', t.id, 'user', public.ten_nguoi_dung(t."userId")) FROM public.ho_so_giao_vien t WHERE t.id = p_id
$function$;

CREATE OR REPLACE FUNCTION public.json_khoa_cua_ho_so(p_reg integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission))
  FROM public.ho_so_dang_ky r JOIN public.khoa_hoc c ON c.id = r."courseId" WHERE r.id = p_reg
$function$;

CREATE OR REPLACE FUNCTION public.json_ky_thi(s ky_thi)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT to_jsonb(s) || jsonb_build_object('examDate', public.iso(s."examDate"::timestamp), 'tuitionDueDate', public.iso(s."tuitionDueDate"::timestamp), 'createdAt', public.iso(s."createdAt"), 'updatedAt', public.iso(s."updatedAt"))
$function$;

CREATE OR REPLACE FUNCTION public.json_lich_ranh(a lich_ranh_giao_vien)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', a.id, 'type', a.type, 'startsAt', public.iso(a."startsAt"), 'endsAt', public.iso(a."endsAt"), 'note', a.note, 'teacher', public.json_giao_vien(a."teacherId"))
$function$;

CREATE OR REPLACE FUNCTION public.json_lich_thuc_hanh(l lich_thuc_hanh)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', l.id, 'startsAt', public.iso(l."startsAt"), 'endsAt', public.iso(l."endsAt"), 'content', l.content, 'status', l.status, 'confirmedAt', public.iso(l."confirmedAt"),
    'enrollment', (SELECT jsonb_build_object('id', e.id, 'student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))) FROM public.ghi_danh e JOIN public.ho_so_hoc_vien p ON p.id = e."studentId" WHERE e.id = l."enrollmentId"),
    'teacher', public.json_giao_vien(l."teacherId"),
    'vehicle', (SELECT jsonb_build_object('id', v.id, 'plate', v.plate) FROM public.xe_tap_lai v WHERE v.id = l."vehicleId"),
    'session', (SELECT public.json_buoi_thuc_hanh(s) FROM public.buoi_thuc_hanh s WHERE s."scheduleId" = l.id))
$function$;

CREATE OR REPLACE FUNCTION public.json_phi(f phi_phat_sinh)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', f.id, 'type', f.type, 'amount', f.amount, 'description', f.description, 'status', f.status, 'paidAt', public.iso(f."paidAt"), 'createdAt', public.iso(f."createdAt"),
    'registration', (SELECT jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName") FROM public.ho_so_dang_ky r WHERE r.id = f."registrationId"))
$function$;

CREATE OR REPLACE FUNCTION public.json_xe(v xe_tap_lai)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', v.id, 'plate', v.plate, 'licenseClassCode', v."licenseClassCode", 'transmission', v.transmission, 'isActive', v."isActive", 'note', v.note)
$function$;

CREATE OR REPLACE FUNCTION public.kiem_lich_thuc_hanh(l lich_thuc_hanh)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE h record;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));
  IF l."startsAt" IS NULL OR l."endsAt" IS NULL OR l."endsAt" <= l."startsAt" THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF l."vehicleId" IS NOT NULL THEN
    SELECT v."isActive" AS active, (v."licenseClassCode" = c."licenseClassCode" AND v.transmission = c.transmission) AS hop INTO h
      FROM public.xe_tap_lai v, public.ghi_danh e JOIN public.ho_so_dang_ky r ON r.id = e."registrationId" JOIN public.khoa_hoc c ON c.id = r."courseId"
      WHERE v.id = l."vehicleId" AND e.id = l."enrollmentId";
    IF NOT coalesce(h.active, false) THEN PERFORM public.loi('Xe không tồn tại hoặc đã ngừng sử dụng'); END IF;
    IF NOT h.hop THEN PERFORM public.loi('Xe không đúng hạng hoặc loại số của học viên'); END IF;
  END IF;
  SELECT id, "teacherId", "vehicleId" INTO h FROM public.lich_thuc_hanh x
    WHERE x.id IS DISTINCT FROM l.id AND x.status <> 'CANCELLED' AND x."startsAt" < l."endsAt" AND x."endsAt" > l."startsAt"
      AND (x."teacherId" = l."teacherId" OR x."vehicleId" = l."vehicleId" OR x."enrollmentId" = l."enrollmentId") LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('%s đã có lịch #%s trùng khung giờ', CASE WHEN h."teacherId" = l."teacherId" THEN 'Giáo viên' WHEN h."vehicleId" = l."vehicleId" THEN 'Xe' ELSE 'Học viên' END, h.id), '23505');
  END IF;
  SELECT t.id, t."teacherId" INTO h FROM public.lich_ly_thuyet t
    WHERE t.status <> 'CANCELLED' AND t."startsAt" < l."endsAt" AND t."endsAt" > l."startsAt"
      AND (t."teacherId" = l."teacherId" OR t."classId" = (SELECT "classId" FROM public.ghi_danh WHERE id = l."enrollmentId")) LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('%s đã có buổi lý thuyết #%s trùng khung giờ', CASE WHEN h."teacherId" = l."teacherId" THEN 'Giáo viên' ELSE 'Lớp của học viên' END, h.id), '23505');
  END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.kiem_tra_cong_dang_nhap(cong text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r public."Role"; cong_that text;
BEGIN
  SELECT role INTO r FROM public.nguoi_dung WHERE "authId" = auth.uid() AND "isActive";
  IF r IS NULL THEN RAISE EXCEPTION 'Tài khoản không hoạt động' USING ERRCODE = '28000'; END IF;
  IF r NOT IN ('STUDENT', 'TEACHER', 'ADMIN') THEN
    RAISE EXCEPTION 'Hệ thống hiện chỉ hỗ trợ 3 vai trò: Quản trị, Giáo viên và Học viên' USING ERRCODE = '42501';
  END IF;
  cong_that := CASE WHEN r IN ('STUDENT', 'TEACHER') THEN r::text ELSE 'STAFF' END;
  IF cong IS NOT NULL AND cong <> cong_that THEN
    RAISE EXCEPTION 'Tài khoản này không thuộc vai trò đã chọn. Hãy chọn lại đúng vai trò.' USING ERRCODE = '42501';
  END IF;
  RETURN r::text;
END $function$;

CREATE OR REPLACE FUNCTION public.kiem_tra_dieu_kien_enrollment(p_enrollment integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH e AS (
    SELECT en.*, c."licenseClassCode" code, c.transmission
    FROM public.ghi_danh en
    JOIN public.ho_so_dang_ky r ON r.id = en."registrationId"
    JOIN public.khoa_hoc c ON c.id = r."courseId"
    WHERE en.id = p_enrollment
  ),
  de AS (
    SELECT
      coalesce((
        SELECT count(*)::int
        FROM public.bo_de_thi ep
        JOIN public.cau_hinh_de_thi ec ON ec.id = ep."examConfigId"
        WHERE ec."licenseClassCode" = e.code AND ep."isActive"
      ), 20) AS total_papers,
      coalesce((
        SELECT count(DISTINCT a."paperId")::int
        FROM public.luot_thi_thu a
        JOIN public.bo_de_thi ep ON ep.id = a."paperId"
        JOIN public.cau_hinh_de_thi ec ON ec.id = ep."examConfigId"
        WHERE a."enrollmentId" = e.id
          AND a."submittedAt" IS NOT NULL
          AND a.passed = true
          AND ec."licenseClassCode" = e.code
          AND ep."isActive"
      ), 0) AS passed_papers
    FROM e
  ),
  dat_calc AS (
    SELECT public.dat_tien_do_cua(en) AS dj
    FROM public.ghi_danh en
    WHERE en.id = p_enrollment
  ),
  sh AS (
    SELECT round((
      coalesce((
        SELECT sum(extract(epoch FROM (ps."endedAt" - ps."startedAt")) / 3600.0)
        FROM public.buoi_thuc_hanh ps
        JOIN public.lich_thuc_hanh sch ON sch.id = ps."scheduleId"
        WHERE sch."enrollmentId" = p_enrollment
          AND ps.attendance = 'PRESENT'
          AND ps."endedAt" > ps."startedAt"
          AND (
            coalesce(ps.content, '') ILIKE '%sa hình%'
            OR coalesce(sch.content, '') ILIKE '%sa hình%'
            OR coalesce(ps.content, '') ILIKE '%sa hinh%'
            OR coalesce(sch.content, '') ILIKE '%sa hinh%'
          )
      ), 0)
      + coalesce((
        SELECT sum(b.hours)
        FROM public.dang_ky_tap_them b
        WHERE b."enrollmentId" = p_enrollment
          AND b.status = 'APPROVED'
          AND NOT EXISTS (
            SELECT 1
            FROM public.buoi_thuc_hanh ps
            WHERE ps."scheduleId" = b."scheduleId"
              AND ps.attendance = 'PRESENT'
              AND ps."endedAt" > ps."startedAt"
          )
      ), 0)
    )::numeric, 1)::float8 AS sa_hinh_hours
  ),
  t AS (SELECT public.thanh_toan_tom_tat(e."registrationId") tt FROM e),
  k AS (
    SELECT
      de.total_papers,
      de.passed_papers,
      CASE WHEN de.total_papers > 0 THEN least(100, round(de.passed_papers * 100.0 / de.total_papers)::int) ELSE 0 END AS theory_pct,
      (de.total_papers > 0 AND de.passed_papers >= de.total_papers) AS theory_ok,
      coalesce((dat_calc.dj->'counted'->>'km')::float8, 0) AS dat_km,
      coalesce((dat_calc.dj->'requirement'->>'minKm')::float8, 0) AS dat_min_km,
      coalesce((dat_calc.dj->'counted'->>'kmPercent')::int, 0) AS dat_km_pct,
      coalesce((dat_calc.dj->'counted'->>'nightHours')::float8, 0) AS dat_night_hours,
      coalesce((dat_calc.dj->'counted'->>'minNightHours')::float8, 2) AS dat_min_night_hours,
      (coalesce((dat_calc.dj->'counted'->>'nightHours')::float8, 0) >= 2) AS dat_night_ok,
      (
        coalesce((dat_calc.dj->'requirement'->>'minKm')::float8, 0) > 0
        AND coalesce((dat_calc.dj->'counted'->>'km')::float8, 0) >= coalesce((dat_calc.dj->'requirement'->>'minKm')::float8, 0)
      ) AS dat_km_ok,
      sh.sa_hinh_hours,
      least(100, round(sh.sa_hinh_hours * 100.0 / 2.0)::int) AS sa_hinh_pct,
      (sh.sa_hinh_hours >= 2) AS sa_hinh_ok,
      coalesce((SELECT (tt->>'debt')::int FROM t), 0) AS debt,
      coalesce((SELECT sum((i->>'amount')::int) FROM t, jsonb_array_elements(t.tt->'items') i), 0) AS tuition
    FROM de, dat_calc, sh
  )
  SELECT jsonb_build_object(
    'theory', jsonb_build_object(
      'ok', k.theory_ok,
      'done', k.passed_papers,
      'total', k.total_papers,
      'percent', k.theory_pct,
      'mockPassed', k.theory_ok
    ),
    'dat', jsonb_build_object(
      'ok', (k.dat_km_ok AND k.dat_night_ok),
      'kmOk', k.dat_km_ok,
      'km', k.dat_km,
      'minKm', k.dat_min_km,
      'kmPercent', k.dat_km_pct,
      'nightOk', k.dat_night_ok,
      'nightHours', k.dat_night_hours,
      'minNightHours', k.dat_min_night_hours
    ),
    'saHinh', jsonb_build_object(
      'ok', k.sa_hinh_ok,
      'hours', k.sa_hinh_hours,
      'minHours', 2,
      'percent', k.sa_hinh_pct
    ),
    'tuition', jsonb_build_object('ok', (k.tuition > 0 AND k.debt = 0), 'debt', k.debt),
    'allMet', (k.theory_ok AND k.dat_km_ok AND k.dat_night_ok AND k.sa_hinh_ok)
  )
  FROM k
$function$;

CREATE OR REPLACE FUNCTION public.kiem_tra_logic_ngay_ghi_danh()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE cl_start date;
BEGIN
  IF NEW."classId" IS NOT NULL THEN
    SELECT "startDate" INTO cl_start FROM public.lop_hoc WHERE id = NEW."classId";
    IF cl_start IS NOT NULL AND NEW."enrolledAt"::date > cl_start THEN
      RAISE EXCEPTION 'Ngày đăng ký (%) phải trước hoặc bằng ngày khai giảng của lớp (%)',
        to_char(NEW."enrolledAt"::date, 'DD/MM/YYYY'), to_char(cl_start, 'DD/MM/YYYY')
        USING ERRCODE = '22000';
    END IF;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.kt_chi_tiet(p_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE s public.ky_thi;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT * INTO s FROM public.ky_thi WHERE id = p_id;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;
  RETURN public.json_ky_thi(s) || jsonb_build_object('registrations', coalesce((SELECT jsonb_agg(public.json_dang_ky_thi(x) ORDER BY x.id) FROM public.dang_ky_du_thi x WHERE x."sessionId" = p_id), '[]'));
END $function$;

CREATE OR REPLACE FUNCTION public.kt_cua_toi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF public.auth_role() = 'STUDENT' THEN PERFORM public.yeu_cau_da_kich_hoat(); ELSE PERFORM public.yeu_cau_vai_tro('TEACHER'); END IF;
  RETURN coalesce((SELECT jsonb_agg(public.json_dang_ky_thi(x) ORDER BY s."examDate" DESC) FROM public.dang_ky_du_thi x
    JOIN public.ky_thi s ON s.id = x."sessionId" JOIN public.ghi_danh e ON e.id = x."enrollmentId" WHERE public.trong_pham_vi(e)), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.kt_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(public.json_ky_thi(s) || jsonb_build_object('_count', jsonb_build_object('registrations', (SELECT count(*) FROM public.dang_ky_du_thi x WHERE x."sessionId" = s.id))) ORDER BY s."examDate" DESC) FROM public.ky_thi s), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.kt_duyet(p_id integer, p_approve boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  x public.dang_ky_du_thi;
  s public.ky_thi;
  dk jsonb;
  v_student_user_id int;
  v_kind_label text;
BEGIN
  IF p_approve IS NULL THEN PERFORM public.loi('Thiếu quyết định duyệt'); END IF;
  SELECT * INTO x FROM public.dang_ky_du_thi WHERE id = p_id FOR UPDATE;
  IF x.id IS NULL THEN PERFORM public.loi('Không có đăng ký dự thi này', 'P0002'); END IF;
  IF x.status <> 'PENDING' THEN PERFORM public.loi('Đăng ký không còn ở trạng thái chờ duyệt', '23505'); END IF;

  SELECT * INTO s FROM public.ky_thi WHERE id = x."sessionId";
  dk := public.dieu_kien_du_thi(x);
  IF p_approve AND NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên chưa thể duyệt lịch thi');
  END IF;

  UPDATE public.dang_ky_du_thi
  SET status = (CASE WHEN p_approve THEN 'APPROVED' ELSE 'REJECTED' END)::public."ExamRegStatus",
      "eligibilitySnapshot" = dk, "approvedById" = me, "approvedAt" = now(), "updatedAt" = now()
  WHERE id = p_id RETURNING * INTO x;

  PERFORM public.ghi_nhat_ky(CASE WHEN p_approve THEN 'APPROVE_EXAM_REGISTRATION' ELSE 'REJECT_EXAM_REGISTRATION' END, 'ExamRegistration', p_id::text);

  SELECT sp."userId" INTO v_student_user_id
  FROM public.ghi_danh e JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
  WHERE e.id = x."enrollmentId";

  v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
  IF p_approve THEN
    PERFORM public.gui_thong_bao_he_thong(
      me,
      v_student_user_id,
      format('Lịch %s hạng %s đã được duyệt', lower(v_kind_label), s."licenseClassCode"),
      format('Admin đã duyệt lịch %s hạng %s cho bạn vào ngày %s%s. Vui lòng xem chi tiết tại mục Lịch thi.',
        v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'),
        CASE WHEN s.location IS NOT NULL THEN ' tại ' || s.location ELSE '' END)
    );
  ELSE
    PERFORM public.gui_thong_bao_he_thong(
      me,
      v_student_user_id,
      format('Đề xuất %s hạng %s không được duyệt', lower(v_kind_label), s."licenseClassCode"),
      format('Đề xuất lịch %s hạng %s ngày %s chưa được Admin duyệt. Vui lòng liên hệ giáo viên hoặc trung tâm để biết thêm chi tiết.',
        v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'))
    );
  END IF;

  RETURN public.json_dang_ky_thi(x);
END $function$;

CREATE OR REPLACE FUNCTION public.kt_go(p_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  DELETE FROM public.dang_ky_du_thi WHERE id = p_id AND status = 'PENDING';
  IF NOT FOUND THEN PERFORM public.loi('Chỉ gỡ được học viên đang chờ duyệt', '23505'); END IF;
  PERFORM public.ghi_nhat_ky('REMOVE_EXAM_REGISTRATION', 'ExamRegistration', p_id::text);
END $function$;

CREATE OR REPLACE FUNCTION public.kt_ket_qua(p_id integer, p_result text, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); x public.dang_ky_du_thi; n int;
BEGIN
  IF p_result IS NULL THEN PERFORM public.loi('Thiếu kết quả'); END IF;
  UPDATE public.dang_ky_du_thi SET result = p_result::public."ExamResult", "resultNote" = nullif(btrim(p_note), ''), "resultRecordedById" = me, "updatedAt" = now()
    WHERE id = p_id AND status = 'APPROVED' RETURNING * INTO x;
  IF x.id IS NULL THEN PERFORM public.loi('Chỉ nhập kết quả cho học viên đã được duyệt dự thi', '23505'); END IF;
  PERFORM public.ghi_nhat_ky('SET_EXAM_RESULT', 'ExamRegistration', p_id::text, jsonb_build_object('result', p_result));
  IF p_result = 'RETAKE' THEN -- BR22
    INSERT INTO public.thong_bao (title, body, "createdById") VALUES ('Kết quả thi: cần thi lại',
      'Bạn chưa đạt kỳ thi vừa rồi. Tư vấn viên sẽ hỗ trợ bạn đăng ký lịch thi bổ sung với Trường; liên hệ trung tâm nếu cần hỏi thêm.', me) RETURNING id INTO n;
    INSERT INTO public.nguoi_nhan_thong_bao ("notificationId", "userId")
      SELECT n, p."userId" FROM public.ghi_danh e JOIN public.ho_so_hoc_vien p ON p.id = e."studentId" WHERE e.id = x."enrollmentId";
  END IF;
  RETURN public.json_dang_ky_thi(x);
END $function$;

CREATE OR REPLACE FUNCTION public.kt_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  s public.ky_thi;
  grad_exists boolean;
  has_any_grad boolean;
BEGIN
  IF p_id IS NOT NULL THEN
    SELECT * INTO s FROM public.ky_thi WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;
  END IF;
  s.kind := coalesce((p->>'kind')::public."ExamKind", s.kind);
  s."licenseClassCode" := coalesce(p->>'licenseClassCode', s."licenseClassCode");
  s."examDate" := coalesce(left(p->>'examDate', 10)::date, s."examDate");
  s."tuitionDueDate" := coalesce(left(p->>'tuitionDueDate', 10)::date, s."tuitionDueDate");
  IF p ? 'location' THEN s.location := p->>'location'; END IF;
  IF p ? 'note' THEN s.note := p->>'note'; END IF;
  IF s.kind IS NULL OR s."examDate" IS NULL OR s."tuitionDueDate" IS NULL THEN
    PERFORM public.loi('Thiếu loại kỳ thi, ngày thi hoặc hạn đóng học phí');
  END IF;
  IF coalesce(s."licenseClassCode", '') NOT IN ('B', 'C1') THEN
    PERFORM public.loi('Chỉ có hạng B và C1');
  END IF;
  IF s."tuitionDueDate" > s."examDate" THEN
    PERFORM public.loi('Hạn đóng học phí phải trước ngày thi');
  END IF;
  IF length(s.location) > 300 OR length(s.note) > 1000 THEN
    PERFORM public.loi('Nội dung quá dài');
  END IF;

  IF s.kind = 'LICENSING' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.ky_thi g
      WHERE g.kind = 'GRADUATION' AND g."licenseClassCode" = s."licenseClassCode"
    ) INTO has_any_grad;
    IF NOT has_any_grad THEN
      PERFORM public.loi('Cần tạo kỳ Thi tốt nghiệp cho hạng này trước; Thi sát hạch phải cách Thi tốt nghiệp đúng 2 tuần (14 ngày)');
    END IF;
    SELECT EXISTS (
      SELECT 1 FROM public.ky_thi g
      WHERE g.kind = 'GRADUATION'
        AND g."licenseClassCode" = s."licenseClassCode"
        AND s."examDate" = (g."examDate" + 14)
    ) INTO grad_exists;
    IF NOT grad_exists THEN
      PERFORM public.loi('Ngày Thi sát hạch phải cách ngày Thi tốt nghiệp cùng hạng đúng 2 tuần (14 ngày)');
    END IF;
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.ky_thi (kind, "licenseClassCode", "examDate", "tuitionDueDate", location, note, "createdById")
    VALUES (s.kind, s."licenseClassCode", s."examDate", s."tuitionDueDate", nullif(btrim(s.location), ''), nullif(btrim(s.note), ''), me)
    RETURNING * INTO s;
    PERFORM public.ghi_nhat_ky('CREATE_EXAM_SESSION', 'ExamSession', s.id::text);
  ELSE
    UPDATE public.ky_thi
    SET kind = s.kind, "licenseClassCode" = s."licenseClassCode", "examDate" = s."examDate",
        "tuitionDueDate" = s."tuitionDueDate", location = nullif(btrim(s.location), ''),
        note = nullif(btrim(s.note), ''), "updatedAt" = now()
    WHERE id = p_id RETURNING * INTO s;
    PERFORM public.ghi_nhat_ky('UPDATE_EXAM_SESSION', 'ExamSession', s.id::text);
  END IF;

  RETURN jsonb_build_object(
    'id', s.id, 'kind', s.kind, 'licenseClassCode', s."licenseClassCode",
    'examDate', to_char(s."examDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
    'tuitionDueDate', to_char(s."tuitionDueDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
    'location', s.location, 'note', s.note
  );
END $function$;

CREATE OR REPLACE FUNCTION public.kt_mo_phong(p_id integer, p_score numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE x public.dang_ky_du_thi;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF p_score IS NULL OR p_score NOT BETWEEN 0 AND 10 THEN PERFORM public.loi('Điểm mô phỏng từ 0 đến 10'); END IF;
  UPDATE public.dang_ky_du_thi SET "simulationScore" = p_score, "updatedAt" = now() WHERE id = p_id AND status = 'PENDING' RETURNING * INTO x;
  IF x.id IS NULL THEN PERFORM public.loi('Chỉ nhập điểm khi đang chờ duyệt', '23505'); END IF;
  PERFORM public.ghi_nhat_ky('SET_SIMULATION_SCORE', 'ExamRegistration', p_id::text, jsonb_build_object('score', p_score));
  RETURN public.json_dang_ky_thi(x);
END $function$;

CREATE OR REPLACE FUNCTION public.kt_san_sang(p_id integer, p_ready boolean, p_comment text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('TEACHER'); x public.dang_ky_du_thi;
BEGIN
  IF p_ready IS NULL OR length(p_comment) > 1000 THEN PERFORM public.loi('Dữ liệu xác nhận không hợp lệ'); END IF;
  SELECT * INTO x FROM public.dang_ky_du_thi WHERE id = p_id AND public.la_giao_vien_cua("enrollmentId") FOR UPDATE;
  IF x.id IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  IF x.status <> 'PENDING' THEN PERFORM public.loi('Đăng ký đã được duyệt, không đổi xác nhận được', '23505'); END IF;
  UPDATE public.dang_ky_du_thi SET "teacherReadinessConfirmed" = p_ready, "teacherComment" = nullif(btrim(p_comment), ''), "teacherConfirmedById" = me, "teacherConfirmedAt" = now(), "updatedAt" = now()
    WHERE id = p_id RETURNING * INTO x;
  PERFORM public.ghi_nhat_ky('CONFIRM_EXAM_READINESS', 'ExamRegistration', p_id::text, jsonb_build_object('ready', p_ready));
  RETURN public.json_dang_ky_thi(x);
END $function$;

CREATE OR REPLACE FUNCTION public.kt_them(p_session integer, p_enrollment integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  s public.ky_thi;
  h record;
  x public.dang_ky_du_thi;
  dk jsonb;
  v_kind_label text;
BEGIN
  SELECT * INTO s FROM public.ky_thi WHERE id = p_session;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;

  SELECT e.status, e."enrolledAt", r.id reg, r."feeSchedule" lich, r."installment2DueDate" han,
         c."licenseClassCode" code, sp."userId" student_user_id,
         cl."startDate" class_start, cl."endDate" class_end
  INTO h
  FROM public.ghi_danh e
  JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
  JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
  JOIN public.khoa_hoc c ON c.id = r."courseId"
  LEFT JOIN public.lop_hoc cl ON cl.id = e."classId"
  WHERE e.id = p_enrollment;

  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code <> s."licenseClassCode" THEN PERFORM public.loi('Học viên không đúng hạng của kỳ thi'); END IF;
  IF h.status::text NOT IN ('STUDYING', 'COMPLETED', 'EXAMINING') THEN PERFORM public.loi('Học viên không ở trạng thái được dự thi'); END IF;

  IF h.class_end IS NOT NULL AND s."examDate" < h.class_end THEN
    PERFORM public.loi(format('Ngày thi (%s) phải từ ngày kết thúc khóa học (%s) trở đi.',
      to_char(s."examDate", 'DD/MM/YYYY'), to_char(h.class_end, 'DD/MM/YYYY')));
  END IF;
  IF h.class_start IS NOT NULL AND s."examDate" <= h.class_start THEN
    PERFORM public.loi('Ngày thi phải sau ngày khai giảng khóa học.');
  END IF;

  dk := public.kiem_tra_dieu_kien_enrollment(p_enrollment);
  IF NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên không thể sắp vào lịch thi.');
  END IF;

  IF h.han IS NULL AND cardinality(h.lich) >= 2 THEN
    UPDATE public.ho_so_dang_ky SET "installment2DueDate" = s."tuitionDueDate" WHERE id = h.reg;
  END IF;

  BEGIN
    INSERT INTO public.dang_ky_du_thi (
      "sessionId", "enrollmentId", status, "approvedById", "approvedAt", "eligibilitySnapshot"
    )
    VALUES (
      p_session, p_enrollment, 'APPROVED'::public."ExamRegStatus", me, now(), dk
    )
    RETURNING * INTO x;
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Học viên đã có trong kỳ thi này', '23505');
  END;

  PERFORM public.ghi_nhat_ky('ADD_EXAM_REGISTRATION', 'ExamRegistration', x.id::text, jsonb_build_object('sessionId', p_session, 'enrollmentId', p_enrollment));

  v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
  PERFORM public.gui_thong_bao_he_thong(
    me,
    h.student_user_id,
    format('Bạn đã được xếp lịch %s hạng %s', lower(v_kind_label), s."licenseClassCode"),
    format('Admin đã xếp lịch %s hạng %s cho bạn vào ngày %s%s. Vui lòng xem chi tiết tại mục Lịch thi.',
      v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'),
      CASE WHEN s.location IS NOT NULL THEN ' tại ' || s.location ELSE '' END)
  );

  RETURN public.json_dang_ky_thi(x);
END $function$;

CREATE OR REPLACE FUNCTION public.la_chu_ghi_danh(enrollment_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId"
                 WHERE e.id = enrollment_id AND s."userId" = public.auth_user_id())
$function$;

CREATE OR REPLACE FUNCTION public.la_giao_vien_cua(enrollment_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT public.auth_role() = 'TEACHER'
     AND EXISTS (SELECT 1 FROM public.phan_cong_giao_vien a WHERE a."enrollmentId" = enrollment_id AND a."endedAt" IS NULL AND a."teacherId" = public.auth_teacher_id())
     AND public.ghi_danh_da_kich_hoat(enrollment_id)
$function$;

CREATE OR REPLACE FUNCTION public.la_giao_vien_cua_ho_so(registration_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.ghi_danh e WHERE e."registrationId" = registration_id AND public.la_giao_vien_cua(e.id))
$function$;

CREATE OR REPLACE FUNCTION public.la_giao_vien_cua_toi(teacher_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.phan_cong_giao_vien a WHERE a."teacherId" = teacher_id AND a."endedAt" IS NULL AND public.hoc_vien_hoat_dong(a."enrollmentId"))
$function$;

CREATE OR REPLACE FUNCTION public.la_hoc_vien_cua(registration_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId"
                 WHERE e."registrationId" = registration_id AND s."userId" = public.auth_user_id())
$function$;

CREATE OR REPLACE FUNCTION public.lich_cua_giao_vien(p_id integer)
 RETURNS lich_thuc_hanh
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE l public.lich_thuc_hanh;
BEGIN
  PERFORM public.yeu_cau_vai_tro('TEACHER');
  SELECT * INTO l FROM public.lich_thuc_hanh WHERE id = p_id AND "teacherId" = public.auth_teacher_id() AND public.la_giao_vien_cua("enrollmentId") FOR UPDATE;
  IF l.id IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  RETURN l;
END $function$;

CREATE OR REPLACE FUNCTION public.lich_ranh_danh_sach(p_admin boolean, p_teacher integer, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro(CASE WHEN p_admin THEN 'ADMIN' ELSE 'TEACHER' END);
BEGIN
  RETURN coalesce((SELECT jsonb_agg(public.json_lich_ranh(x) ORDER BY x."startsAt") FROM (
    SELECT a.* FROM public.lich_ranh_giao_vien a JOIN public.ho_so_giao_vien t ON t.id = a."teacherId"
    WHERE CASE WHEN p_admin THEN p_teacher IS NULL OR t.id = p_teacher ELSE t."userId" = me END
      AND (p_from IS NULL OR a."endsAt" > p_from AT TIME ZONE 'UTC') AND (p_to IS NULL OR a."startsAt" < p_to AT TIME ZONE 'UTC')
    ORDER BY a."startsAt" LIMIT 1000) x), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.lich_ranh_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('TEACHER'); tid int; a public.lich_ranh_giao_vien;
BEGIN
  SELECT id INTO tid FROM public.ho_so_giao_vien WHERE "userId" = me;
  IF p_id IS NULL THEN
    IF tid IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
    a."teacherId" := tid;
  ELSE
    SELECT * INTO a FROM public.lich_ranh_giao_vien WHERE id = p_id AND "teacherId" = tid FOR UPDATE;
    IF a.id IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  END IF;
  a.type := coalesce((p->>'type')::public."AvailabilityType", a.type);
  a."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', a."startsAt");
  a."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', a."endsAt");
  IF p ? 'note' THEN a.note := nullif(btrim(p->>'note'), ''); END IF;
  IF a.type IS NULL OR a."startsAt" IS NULL OR a."endsAt" IS NULL THEN PERFORM public.loi('Thiếu loại hoặc thời gian'); END IF;
  IF a."endsAt" <= a."startsAt" THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF length(a.note) > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.lich_ranh_giao_vien ("teacherId", type, "startsAt", "endsAt", note) VALUES (tid, a.type, a."startsAt", a."endsAt", a.note) RETURNING * INTO a;
  ELSE
    UPDATE public.lich_ranh_giao_vien SET type = a.type, "startsAt" = a."startsAt", "endsAt" = a."endsAt", note = a.note, "updatedAt" = now() WHERE id = p_id RETURNING * INTO a;
  END IF;
  RETURN public.json_lich_ranh(a);
END $function$;

CREATE OR REPLACE FUNCTION public.lich_ranh_xoa(p_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('TEACHER');
BEGIN
  DELETE FROM public.lich_ranh_giao_vien a USING public.ho_so_giao_vien t WHERE a.id = p_id AND t.id = a."teacherId" AND t."userId" = me;
  IF NOT FOUND THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.lop_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name, 'licenseClassCode', c."licenseClassCode", 'startDate', public.iso(c."startDate"::timestamp),
      '_count', jsonb_build_object('enrollments', (SELECT count(*) FROM public.ghi_danh e WHERE e."classId" = c.id))) ORDER BY c.id DESC) FROM public.lop_hoc c), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.lop_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_code text := upper(btrim(p->>'code'));
  v_name text := btrim(p->>'name');
  v_hang text := p->>'licenseClassCode';
  v_ngay date;
  v_ket_thuc date;
  max_dk date;
  moi int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF coalesce(v_code, '') !~ '^[A-Z0-9-]{2,20}$' THEN PERFORM public.loi('Mã lớp gồm 2 đến 20 chữ, số hoặc gạch nối'); END IF;
  IF coalesce(v_name, '') = '' OR length(v_name) > 100 THEN PERFORM public.loi('Chưa nhập tên lớp'); END IF;
  IF coalesce(v_hang, '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  BEGIN v_ngay := left(p->>'startDate', 10)::date; EXCEPTION WHEN others THEN v_ngay := NULL; END;
  IF v_ngay IS NULL THEN PERFORM public.loi('Ngày khai giảng không hợp lệ'); END IF;

  IF nullif(btrim(coalesce(p->>'endDate', '')), '') IS NOT NULL THEN
    BEGIN v_ket_thuc := left(p->>'endDate', 10)::date; EXCEPTION WHEN others THEN v_ket_thuc := NULL; END;
    IF v_ket_thuc IS NULL OR v_ket_thuc <= v_ngay THEN
      PERFORM public.loi('Ngày kết thúc khóa phải sau ngày khai giảng');
    END IF;
  ELSE
    v_ket_thuc := (v_ngay + interval '3 months')::date;
  END IF;

  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.lop_hoc (code, name, "licenseClassCode", "startDate", "endDate")
      VALUES (v_code, v_name, v_hang, v_ngay, v_ket_thuc)
      RETURNING id INTO moi;
    ELSE
      SELECT max("enrolledAt"::date) INTO max_dk FROM public.ghi_danh WHERE "classId" = p_id;
      IF max_dk IS NOT NULL AND v_ngay < max_dk THEN
        PERFORM public.loi(format('Ngày khai giảng không được trước ngày đăng ký (%s) của học viên trong lớp', to_char(max_dk, 'DD/MM/YYYY')));
      END IF;
      UPDATE public.lop_hoc c
      SET code = v_code, name = v_name, "licenseClassCode" = v_hang,
          "startDate" = v_ngay, "endDate" = v_ket_thuc, "updatedAt" = now()
      WHERE c.id = p_id AND (c."licenseClassCode" = v_hang OR NOT EXISTS (SELECT 1 FROM public.ghi_danh e WHERE e."classId" = c.id))
      RETURNING c.id INTO moi;
      IF moi IS NULL THEN PERFORM public.loi('Không sửa được: lớp không tồn tại, hoặc đã có học viên nên không đổi hạng', '23505'); END IF;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    IF SQLERRM LIKE 'Không sửa được%' THEN RAISE; END IF;
    PERFORM public.loi('Mã lớp đã có', '23505');
  END;
  RETURN jsonb_build_object('id', moi);
END $function$;

CREATE OR REPLACE FUNCTION public.lop_xoa(p_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  DELETE FROM public.lop_hoc c WHERE c.id = p_id AND NOT EXISTS (SELECT 1 FROM public.ghi_danh e WHERE e."classId" = c.id) AND NOT EXISTS (SELECT 1 FROM public.lich_ly_thuyet t WHERE t."classId" = c.id);
  IF NOT FOUND THEN PERFORM public.loi('Không xóa được: lớp không tồn tại, đã có học viên hoặc đã có lịch lý thuyết', '23505'); END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.lt_danh_sach(p_class integer DEFAULT NULL::integer, p_teacher integer DEFAULT NULL::integer, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE role text := public.auth_role();
BEGIN
  IF role = 'STUDENT' THEN PERFORM public.yeu_cau_da_kich_hoat(); ELSE PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER'); END IF;
  RETURN coalesce((SELECT jsonb_agg(public.json_buoi_ly_thuyet(x) ORDER BY x."startsAt" DESC) FROM (
    SELECT t.* FROM public.lich_ly_thuyet t
    WHERE CASE role
        WHEN 'ADMIN' THEN (p_class IS NULL OR t."classId" = p_class) AND (p_teacher IS NULL OR t."teacherId" = p_teacher)
          AND (p_from IS NULL OR t."endsAt" > p_from AT TIME ZONE 'UTC') AND (p_to IS NULL OR t."startsAt" < p_to AT TIME ZONE 'UTC')
        WHEN 'TEACHER' THEN t."teacherId" = public.auth_teacher_id()
        ELSE EXISTS (SELECT 1 FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId"
          WHERE e."classId" = t."classId" AND s."userId" = public.auth_user_id() AND e.status NOT IN ('SUSPENDED', 'DROPPED')) END
    ORDER BY t."startsAt" DESC LIMIT 500) x), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.lt_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); t public.lich_ly_thuyet; h record; huy boolean := p_id IS NOT NULL AND coalesce(p->>'status' = 'CANCELLED', false);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));
  IF p_id IS NULL THEN
    t."classId" := (p->>'classId')::int;
    PERFORM 1 FROM public.lop_hoc WHERE id = t."classId";
    IF NOT FOUND THEN PERFORM public.loi('Lớp không tồn tại'); END IF;
  ELSE
    SELECT * INTO t FROM public.lich_ly_thuyet WHERE id = p_id FOR UPDATE;
    IF t.id IS NULL THEN PERFORM public.loi('Không có buổi này', 'P0002'); END IF;
    IF t.status = 'CANCELLED' THEN PERFORM public.loi('Buổi đã hủy', '23505'); END IF;
  END IF;
  IF huy THEN
    UPDATE public.lich_ly_thuyet SET status = 'CANCELLED', "updatedAt" = now() WHERE id = p_id RETURNING * INTO t;
    PERFORM public.ghi_nhat_ky('CANCEL_THEORY_SCHEDULE', 'TheorySchedule', p_id::text, p);
    RETURN public.json_buoi_ly_thuyet(t);
  END IF;
  t."teacherId" := coalesce((p->>'teacherId')::int, t."teacherId");
  t."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', t."startsAt");
  t."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', t."endsAt");
  IF p ? 'room' THEN t.room := nullif(btrim(p->>'room'), ''); END IF;
  IF p ? 'meetingUrl' THEN t."meetingUrl" := nullif(btrim(p->>'meetingUrl'), ''); END IF;
  IF p ? 'content' THEN t.content := nullif(btrim(p->>'content'), ''); END IF;
  IF t."startsAt" IS NULL OR t."endsAt" IS NULL OR t."endsAt" <= t."startsAt" THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF t.room IS NULL AND t."meetingUrl" IS NULL THEN PERFORM public.loi('Cần phòng học hoặc link học online'); END IF;
  IF t."meetingUrl" !~ '^https://[^ ]+$' THEN PERFORM public.loi('Link học phải bắt đầu bằng https://'); END IF;
  IF length(t.room) > 100 OR length(t."meetingUrl") > 500 OR length(t.content) > 1000 THEN PERFORM public.loi('Nội dung quá dài'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.ho_so_giao_vien tp JOIN public.nguoi_dung u ON u.id = tp."userId" WHERE tp.id = t."teacherId" AND u."isActive") THEN
    PERFORM public.loi('Giáo viên không tồn tại hoặc đã khóa'); END IF;
  SELECT id, "teacherId", "classId" INTO h FROM public.lich_ly_thuyet x
    WHERE x.id IS DISTINCT FROM p_id AND x.status <> 'CANCELLED' AND x."startsAt" < t."endsAt" AND x."endsAt" > t."startsAt"
      AND (x."teacherId" = t."teacherId" OR x."classId" = t."classId" OR lower(x.room) = lower(t.room)) LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('%s đã có buổi lý thuyết #%s trùng khung giờ', CASE WHEN h."teacherId" = t."teacherId" THEN 'Giáo viên' WHEN h."classId" = t."classId" THEN 'Lớp' ELSE 'Phòng học' END, h.id), '23505');
  END IF;
  SELECT l.id, l."teacherId" INTO h FROM public.lich_thuc_hanh l JOIN public.ghi_danh e ON e.id = l."enrollmentId"
    WHERE l.status <> 'CANCELLED' AND l."startsAt" < t."endsAt" AND l."endsAt" > t."startsAt" AND (l."teacherId" = t."teacherId" OR e."classId" = t."classId") LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('%s đã có lịch thực hành #%s trùng khung giờ', CASE WHEN h."teacherId" = t."teacherId" THEN 'Giáo viên' ELSE 'Học viên trong lớp' END, h.id), '23505');
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.lich_ly_thuyet ("classId", "teacherId", "startsAt", "endsAt", room, "meetingUrl", content, "createdById")
      VALUES (t."classId", t."teacherId", t."startsAt", t."endsAt", t.room, t."meetingUrl", t.content, me) RETURNING * INTO t;
    PERFORM public.ghi_nhat_ky('CREATE_THEORY_SCHEDULE', 'TheorySchedule', t.id::text, p);
    RETURN public.json_buoi_ly_thuyet(t) || jsonb_build_object('teacherBusyWarnings', public.giao_vien_ban(t."teacherId", t."startsAt", t."endsAt"));
  END IF;
  UPDATE public.lich_ly_thuyet SET "teacherId" = t."teacherId", "startsAt" = t."startsAt", "endsAt" = t."endsAt", room = t.room, "meetingUrl" = t."meetingUrl", content = t.content, "updatedAt" = now()
    WHERE id = p_id RETURNING * INTO t;
  PERFORM public.ghi_nhat_ky('UPDATE_THEORY_SCHEDULE', 'TheorySchedule', p_id::text, p);
  RETURN public.json_buoi_ly_thuyet(t);
END $function$;

CREATE OR REPLACE FUNCTION public.nhac_mot(p_type "ReminderType", p_target integer, p_user integer, p_title text, p_body text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE log_id int; n int;
BEGIN
  INSERT INTO public.nhat_ky_nhac_nho (type, "targetId", "userId") VALUES (p_type, p_target, p_user) ON CONFLICT DO NOTHING RETURNING id INTO log_id;
  IF log_id IS NULL THEN RETURN 0; END IF;
  INSERT INTO public.thong_bao (title, body) VALUES (p_title, p_body) RETURNING id INTO n;
  INSERT INTO public.nguoi_nhan_thong_bao ("notificationId", "userId", "emailStatus") VALUES (n, p_user, 'PENDING');
  UPDATE public.nhat_ky_nhac_nho SET "notificationId" = n WHERE id = log_id;
  RETURN 1;
END $function$;

CREATE OR REPLACE FUNCTION public.nhac_nho_canh_bao()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE hn date := public.hom_nay_vn();
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'ACCOUNTANT');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'fullName', x."fullName", 'phone', x.phone,
      'dueDate', public.iso(x.han::timestamp), 'amount', (x.dot2->>'amount')::int, 'daysLeft', x.han - hn) ORDER BY x.han)
    FROM (SELECT g.id, g.code, g."fullName", g.phone, g."installment2DueDate" han, public.thanh_toan_tom_tat(g.id)->'items'->1 dot2
      FROM public.ho_so_dang_ky g JOIN public.ghi_danh e ON e."registrationId" = g.id
      WHERE g."installment2DueDate" <= hn + 10 AND e.status IN ('STUDYING', 'EXAMINING', 'COMPLETED') AND g.status <> 'CANCELLED'
      ORDER BY g."installment2DueDate" LIMIT 500) x
    WHERE x.dot2 IS NOT NULL AND NOT (x.dot2->>'paid')::boolean), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.nhat_ky_bo_loc()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN jsonb_build_object(
    'actions', coalesce((SELECT jsonb_agg(action ORDER BY action) FROM (SELECT DISTINCT action FROM public.nhat_ky_thao_tac) x), '[]'),
    'users', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'role', role) ORDER BY name) FROM public.nguoi_dung WHERE id IN (SELECT "actorId" FROM public.nhat_ky_thao_tac)), '[]'));
END $function$;

CREATE OR REPLACE FUNCTION public.nhat_ky_danh_sach(p_actor integer DEFAULT NULL::integer, p_action text DEFAULT NULL::text, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_page integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE kq jsonb; tong int; trang int := greatest(coalesce(p_page, 1), 1);
  tu timestamp := (p_from::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'UTC';
  den timestamp := ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'UTC';
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT count(*) INTO tong FROM public.nhat_ky_thao_tac a WHERE (p_actor IS NULL OR a."actorId" = p_actor) AND (p_action IS NULL OR a.action = p_action) AND (tu IS NULL OR a."createdAt" >= tu) AND (den IS NULL OR a."createdAt" < den);
  SELECT coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('createdAt', public.iso(x."createdAt"),
      'actor', (SELECT jsonb_build_object('name', u.name, 'email', u.email, 'role', u.role) FROM public.nguoi_dung u WHERE u.id = x."actorId")) ORDER BY x.id DESC), '[]') INTO kq
    FROM (SELECT * FROM public.nhat_ky_thao_tac a WHERE (p_actor IS NULL OR a."actorId" = p_actor) AND (p_action IS NULL OR a.action = p_action) AND (tu IS NULL OR a."createdAt" >= tu) AND (den IS NULL OR a."createdAt" < den)
      ORDER BY a.id DESC OFFSET (trang - 1) * 50 LIMIT 50) x;
  RETURN jsonb_build_object('rows', kq, 'total', tong, 'page', trang, 'pageSize', 50);
END $function$;

CREATE OR REPLACE FUNCTION public.nop_bai(p_id integer, p_answers jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat(); a public.luot_thi_thu; dur int; pass int; muon boolean; picked jsonb; kq jsonb;
BEGIN
  SELECT x.* INTO a FROM public.luot_thi_thu x JOIN public.ghi_danh e ON e.id = x."enrollmentId" JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" WHERE x.id = p_id AND s."userId" = u FOR UPDATE OF x;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF a."submittedAt" IS NOT NULL THEN RAISE EXCEPTION 'Bài này đã nộp' USING ERRCODE = '23505'; END IF;
  SELECT "durationMinutes", "passScore" INTO dur, pass FROM public.cau_hinh_de_thi WHERE id = a."examConfigId";
  muon := now() > a."startedAt" + make_interval(mins => dur) + interval '2 minutes';
  SELECT jsonb_agg(jsonb_build_object('questionId', x."questionId", 'selectedAnswerId', CASE WHEN muon THEN NULL ELSE
           (SELECT (e ->> 'answerId')::int FROM jsonb_array_elements(coalesce(p_answers, '[]')) e WHERE (e ->> 'questionId')::int = x."questionId" LIMIT 1) END) ORDER BY x."order") INTO picked
    FROM public.chi_tiet_bai_thi_thu x WHERE x."attemptId" = p_id;
  kq := public.thi_xem_lai(picked, pass);
  UPDATE public.luot_thi_thu SET "submittedAt" = now(), "correctCount" = (kq ->> 'correctCount')::int, "failedCritical" = (kq ->> 'failedCritical')::boolean, passed = (kq ->> 'passed')::boolean, "updatedAt" = now() WHERE id = p_id;
  UPDATE public.chi_tiet_bai_thi_thu x SET "selectedAnswerId" = (q ->> 'selectedAnswerId')::int, "isCorrect" = (q ->> 'isCorrect')::boolean
    FROM jsonb_array_elements(kq -> 'questions') q WHERE x."attemptId" = p_id AND x."questionId" = (q ->> 'id')::int;
  RETURN public.thi_xem_luot(p_id);
END $function$;

CREATE OR REPLACE FUNCTION public.nop_thi_thu(p_token text, p_answers jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE pl text := split_part(p_token, '.', 1); data jsonb; cfg record;
BEGIN
  IF split_part(p_token, '.', 2) IS DISTINCT FROM public.ky_thi_thu(pl) THEN RAISE EXCEPTION 'Bài thi đã quá giờ nộp hoặc không hợp lệ'; END IF;
  data := convert_from(decode(translate(pl, '-_', '+/') || repeat('=', (4 - length(pl) % 4) % 4), 'base64'), 'utf8')::jsonb;
  IF now() > to_timestamp(((data ->> 'd')::bigint + 120000) / 1000.0) THEN RAISE EXCEPTION 'Bài thi đã quá giờ nộp hoặc không hợp lệ'; END IF;
  SELECT "passScore", "questionCount", "durationMinutes" INTO cfg FROM public.cau_hinh_de_thi WHERE id = (data ->> 'c')::int;
  RETURN jsonb_build_object('config', jsonb_build_object('passScore', cfg."passScore", 'questionCount', cfg."questionCount", 'durationMinutes', cfg."durationMinutes"))
    || public.thi_xem_lai((SELECT jsonb_agg(jsonb_build_object('questionId', q::int, 'selectedAnswerId', (SELECT (a ->> 'answerId')::int FROM jsonb_array_elements(coalesce(p_answers, '[]')) a WHERE (a ->> 'questionId')::int = q::int LIMIT 1)) ORDER BY o)
                           FROM jsonb_array_elements_text(data -> 'q') WITH ORDINALITY t(q, o)), cfg."passScore");
END $function$;

CREATE OR REPLACE FUNCTION public.on_tap_cau_hoi(p_code text, p_module integer DEFAULT NULL::integer, p_critical boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_da_kich_hoat();
  IF p_code NOT IN ('B', 'C1') THEN RAISE EXCEPTION 'Chỉ có hạng B và C1'; END IF;
  RETURN public.thi_cau_hoi_lam_bai(ARRAY(SELECT q.id FROM public.cau_hoi q WHERE q."isActive" AND (p_module IS NULL OR q."moduleId" = p_module) AND (NOT coalesce(p_critical, false) OR q."isCritical")
     AND EXISTS (SELECT 1 FROM public.cau_hoi_theo_hang l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_code) ORDER BY q.id LIMIT 600));
END $function$;

CREATE OR REPLACE FUNCTION public.on_tap_kiem_tra(p_question integer, p_answer integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE q record; dung int;
BEGIN
  PERFORM public.yeu_cau_da_kich_hoat();
  SELECT "isCritical", explanation INTO q FROM public.cau_hoi WHERE id = p_question AND "isActive";
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.dap_an WHERE id = p_answer AND "questionId" = p_question) THEN RAISE EXCEPTION 'Câu hỏi hoặc đáp án không hợp lệ'; END IF;
  SELECT id INTO dung FROM public.dap_an WHERE "questionId" = p_question AND "isCorrect" LIMIT 1;
  RETURN jsonb_build_object('correctAnswerId', dung, 'isCorrect', p_answer = dung, 'isCritical', q."isCritical", 'explanation', q.explanation);
END $function$;

CREATE OR REPLACE FUNCTION public.on_tap_tim(p_q text DEFAULT NULL::text, p_code text DEFAULT NULL::text, p_sort text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE kw text := nullif(btrim(left(coalesce(p_q, ''), 100)), '');
BEGIN
  PERFORM public.yeu_cau_da_kich_hoat();
  RETURN coalesce((SELECT jsonb_agg(j ORDER BY ord) FROM (
    SELECT jsonb_build_object('id', q.id, 'content', q.content, 'imageUrl', q."imageUrl", 'isCritical', q."isCritical", 'explanation', q.explanation,
             'answers', (SELECT jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content, 'isCorrect', a."isCorrect") ORDER BY a."order") FROM public.dap_an a WHERE a."questionId" = q.id))
           || CASE WHEN p_sort = 'wrong' THEN jsonb_build_object('wrongCount', w.n) ELSE '{}'::jsonb END AS j,
           CASE WHEN p_sort = 'wrong' THEN -w.n ELSE q.id END AS ord
      FROM public.cau_hoi q
      LEFT JOIN LATERAL (SELECT count(*) n FROM public.chi_tiet_bai_thi_thu x JOIN public.luot_thi_thu t ON t.id = x."attemptId" WHERE x."questionId" = q.id AND x."isCorrect" = false AND t."submittedAt" IS NOT NULL) w ON true
     WHERE q."isActive" AND (p_code IS NULL OR EXISTS (SELECT 1 FROM public.cau_hoi_theo_hang l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_code))
       AND (kw IS NULL OR q.content ILIKE '%' || kw || '%' OR EXISTS (SELECT 1 FROM public.dap_an a WHERE a."questionId" = q.id AND a.content ILIKE '%' || kw || '%'))
       AND (p_sort IS DISTINCT FROM 'wrong' OR w.n > 0)
     ORDER BY ord LIMIT CASE WHEN p_sort = 'wrong' THEN 50 ELSE 50 END) s), '[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.payos_chuan_bi_lien_ket(p_reg integer, p_option text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_status public."RegistrationStatus"; c record; o public.giao_dich_thanh_toan; v_new public.giao_dich_thanh_toan;
BEGIN
  IF public.auth_role() NOT IN ('STUDENT', 'ADMIN', 'ACCOUNTANT') OR NOT public.thanh_toan_duoc_xem(p_reg) THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF p_option NOT IN ('FULL', 'INSTALLMENT') THEN RAISE EXCEPTION 'Lựa chọn không hợp lệ'; END IF;
  SELECT status INTO v_status FROM public.ho_so_dang_ky WHERE id = p_reg FOR UPDATE;
  IF v_status IN ('CANCELLED', 'REJECTED') THEN RAISE EXCEPTION 'Hồ sơ đã hủy hoặc bị từ chối'; END IF;
  SELECT * INTO c FROM public.thanh_toan_tinh_tien(p_reg, p_option);
  SELECT * INTO o FROM public.giao_dich_thanh_toan WHERE "registrationId" = p_reg AND channel = 'PAYOS' AND status = 'PENDING';
  IF FOUND AND o."checkoutUrl" IS NOT NULL AND o.installment IS NOT DISTINCT FROM c.o_installment AND o.amount = c.o_amount AND o."createdAt" > (now() AT TIME ZONE 'UTC') - interval '14 minutes' THEN
    RETURN jsonb_build_object('reuse', true, 'orderCode', o."orderCode", 'installment', o.installment, 'amount', o.amount, 'checkoutUrl', o."checkoutUrl", 'qrCode', NULL);
  END IF;
  -- payments_one_pending_payos: chỉ một PENDING PayOS mỗi hồ sơ -> đóng link cũ không dùng lại được (trả tiền muộn vẫn được ghi nhận ở ghi_nhan_da_tra)
  UPDATE public.giao_dich_thanh_toan SET status = 'CANCELLED', "updatedAt" = now() WHERE "registrationId" = p_reg AND channel = 'PAYOS' AND status = 'PENDING';
  INSERT INTO public.giao_dich_thanh_toan ("registrationId", installment, amount, channel) VALUES (p_reg, c.o_installment, c.o_amount, 'PAYOS') RETURNING * INTO v_new;
  RETURN jsonb_build_object('reuse', false, 'orderCode', v_new."orderCode", 'installment', c.o_installment, 'amount', c.o_amount, 'paymentId', v_new.id);
END $function$;

CREATE OR REPLACE FUNCTION public.payos_hoan_tat_lien_ket(p_order integer, p_url text, p_actor integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p public.giao_dich_thanh_toan;
BEGIN
  UPDATE public.giao_dich_thanh_toan SET "checkoutUrl" = p_url, "updatedAt" = now() WHERE "orderCode" = p_order AND channel = 'PAYOS' AND status = 'PENDING' RETURNING * INTO p;
  IF FOUND THEN INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after) VALUES (p_actor, 'CREATE_PAYOS_LINK', 'Payment', p.id::text, jsonb_build_object('registrationId', p."registrationId", 'orderCode', p_order, 'installment', p.installment, 'amount', p.amount)); END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.payos_huy_dong_cho(p_order integer)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  UPDATE public.giao_dich_thanh_toan SET status = 'CANCELLED', "updatedAt" = now() WHERE "orderCode" = p_order AND channel = 'PAYOS' AND status = 'PENDING'
$function$;

CREATE OR REPLACE FUNCTION public.payos_quyen_doi_soat(p_order integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p record;
BEGIN
  IF public.auth_role() NOT IN ('STUDENT', 'ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT "registrationId", channel, status INTO p FROM public.giao_dich_thanh_toan WHERE "orderCode" = p_order;
  IF NOT FOUND OR NOT public.thanh_toan_duoc_xem(p."registrationId") THEN
    RAISE EXCEPTION '%', CASE WHEN public.auth_role() = 'STUDENT' THEN 'Không có quyền' ELSE 'Không tìm thấy' END USING ERRCODE = CASE WHEN public.auth_role() = 'STUDENT' THEN '42501' ELSE 'P0002' END;
  END IF;
  RETURN jsonb_build_object('channel', p.channel, 'status', p.status);
END $function$;

CREATE OR REPLACE FUNCTION public.phan_cong(p_enrollment integer, p_teacher integer, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); cu int; moi int;
BEGIN
  IF length(p_reason) > 500 THEN PERFORM public.loi('Lý do tối đa 500 ký tự'); END IF;
  -- khóa dòng ghi danh: hai Admin phân công cùng lúc thì chạy lần lượt
  PERFORM 1 FROM public.ghi_danh WHERE id = p_enrollment FOR UPDATE;
  IF NOT FOUND THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.ho_so_giao_vien t JOIN public.nguoi_dung u ON u.id = t."userId" WHERE t.id = p_teacher AND u.role = 'TEACHER' AND u."isActive") THEN
    PERFORM public.loi('Giáo viên không tồn tại hoặc đã bị khóa');
  END IF;
  SELECT "teacherId" INTO cu FROM public.phan_cong_giao_vien WHERE "enrollmentId" = p_enrollment AND "endedAt" IS NULL;
  IF cu = p_teacher THEN PERFORM public.loi('Học viên đang do giáo viên này phụ trách', '23505'); END IF;
  UPDATE public.phan_cong_giao_vien SET "endedAt" = now(), "updatedAt" = now() WHERE "enrollmentId" = p_enrollment AND "endedAt" IS NULL;
  INSERT INTO public.phan_cong_giao_vien ("enrollmentId", "teacherId", "assignedById", reason) VALUES (p_enrollment, p_teacher, me, p_reason) RETURNING id INTO moi;
  PERFORM public.ghi_nhat_ky(CASE WHEN cu IS NULL THEN 'ASSIGN_TEACHER' ELSE 'CHANGE_TEACHER' END, 'Enrollment', p_enrollment::text, jsonb_build_object('teacherId', p_teacher, 'from', cu));
  RETURN jsonb_build_object('id', moi);
END $function$;

CREATE OR REPLACE FUNCTION public.phan_cong_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(x.j ORDER BY x.id DESC) FROM (
    SELECT e.id, jsonb_build_object('id', e.id, 'status', e.status,
      'student', (SELECT jsonb_build_object('user', jsonb_build_object('name', u.name, 'email', u.email)) FROM public.ho_so_hoc_vien s JOIN public.nguoi_dung u ON u.id = s."userId" WHERE s.id = e."studentId"),
      'class', (SELECT jsonb_build_object('name', c.name) FROM public.lop_hoc c WHERE c.id = e."classId"),
      'registration', public.json_khoa_cua_ho_so(e."registrationId"),
      'assignments', coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'startedAt', public.iso(a."startedAt"), 'endedAt', public.iso(a."endedAt"), 'reason', a.reason,
          'teacher', public.json_giao_vien(a."teacherId"), 'assignedBy', public.ten_nguoi_dung(a."assignedById")) ORDER BY a."startedAt" DESC)
        FROM public.phan_cong_giao_vien a WHERE a."enrollmentId" = e.id), '[]')) j
    FROM public.ghi_danh e ORDER BY e.id DESC LIMIT 500) x), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.phan_cong_ket_thuc(p_enrollment integer, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  UPDATE public.phan_cong_giao_vien SET "endedAt" = now(), reason = coalesce(nullif(p_reason, ''), reason), "updatedAt" = now() WHERE "enrollmentId" = p_enrollment AND "endedAt" IS NULL;
  IF NOT FOUND THEN PERFORM public.loi('Học viên chưa có giáo viên phụ trách', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky('END_TEACHER_ASSIGNMENT', 'Enrollment', p_enrollment::text);
END $function$;

CREATE OR REPLACE FUNCTION public.phi_chot(p_id integer, p_thu boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'ACCOUNTANT');
BEGIN
  UPDATE public.phi_phat_sinh SET status = (CASE WHEN p_thu THEN 'PAID' ELSE 'CANCELLED' END)::public."FeeStatus",
    "paidAt" = CASE WHEN p_thu THEN now() END, "recordedById" = CASE WHEN p_thu THEN me END, "updatedAt" = now() WHERE id = p_id AND status = 'UNPAID';
  IF NOT FOUND THEN PERFORM public.loi(CASE WHEN p_thu THEN 'Khoản phí không ở trạng thái chưa thu' ELSE 'Chỉ hủy được khoản phí chưa thu' END, '23505'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_thu THEN 'PAY_FEE' ELSE 'CANCEL_FEE' END, 'IncidentalFee', p_id::text);
END $function$;

CREATE OR REPLACE FUNCTION public.phi_cua_toi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(public.json_phi(f) - 'registration' ORDER BY f."createdAt" DESC) FROM public.phi_phat_sinh f
    JOIN public.ghi_danh e ON e."registrationId" = f."registrationId" JOIN public.ho_so_hoc_vien s ON s.id = e."studentId"
    WHERE s."userId" = me AND f.status <> 'CANCELLED'), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.phi_danh_sach(p_status text DEFAULT NULL::text, p_reg integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'ACCOUNTANT');
  RETURN coalesce((SELECT jsonb_agg(public.json_phi(x) ORDER BY x."createdAt" DESC) FROM (SELECT * FROM public.phi_phat_sinh WHERE (p_status IS NULL OR status::text = p_status) AND (p_reg IS NULL OR "registrationId" = p_reg) ORDER BY "createdAt" DESC LIMIT 500) x), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.phi_tao(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'ACCOUNTANT'); f public.phi_phat_sinh;
BEGIN
  IF coalesce((p->>'amount')::int NOT BETWEEN 1000 AND 100000000, true) THEN PERFORM public.loi('Số tiền từ 1.000đ đến 100.000.000đ'); END IF;
  IF length(p->>'description') > 300 THEN PERFORM public.loi('Mô tả tối đa 300 ký tự'); END IF;
  PERFORM 1 FROM public.ho_so_dang_ky WHERE id = (p->>'registrationId')::int;
  IF NOT FOUND THEN PERFORM public.loi('Không có hồ sơ này', 'P0002'); END IF;
  INSERT INTO public.phi_phat_sinh ("registrationId", type, amount, description, "createdById")
    VALUES ((p->>'registrationId')::int, (p->>'type')::public."FeeType", (p->>'amount')::int, nullif(btrim(p->>'description'), ''), me) RETURNING * INTO f;
  PERFORM public.ghi_nhat_ky('CREATE_FEE', 'IncidentalFee', f.id::text, jsonb_build_object('type', f.type, 'amount', f.amount));
  RETURN public.json_phi(f);
END $function$;

CREATE OR REPLACE FUNCTION public.qt_bo_de_bat_tat(p_id integer, p_active boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF p_active IS NULL THEN PERFORM public.loi('Thiếu isActive'); END IF;
  UPDATE public.bo_de_thi SET "isActive" = p_active, "updatedAt" = now() WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có bộ đề này', 'P0002'); END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.qt_bo_de_them(p_config integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c public.cau_hinh_de_thi; ids int[]; pid int; so int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT * INTO c FROM public.cau_hinh_de_thi WHERE id = p_config FOR UPDATE;
  IF c.id IS NULL THEN PERFORM public.loi('Không có cấu hình này', 'P0002'); END IF;
  ids := public.thi_rut_cau_hoi(public.json_cau_hinh_thi(c), NULL);
  SELECT coalesce(max(number), 0) + 1 INTO so FROM public.bo_de_thi WHERE "examConfigId" = p_config;
  INSERT INTO public.bo_de_thi ("examConfigId", number) VALUES (p_config, so) RETURNING id INTO pid;
  INSERT INTO public.cau_hoi_bo_de ("paperId", "questionId", "order") SELECT pid, t.q, t.n - 1 FROM unnest(ids) WITH ORDINALITY t(q, n);
  PERFORM public.ghi_nhat_ky('CREATE_EXAM_PAPER', 'ExamPaper', pid::text);
  RETURN jsonb_build_object('id', pid, 'number', so);
END $function$;

CREATE OR REPLACE FUNCTION public.qt_cau_hinh_thi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(public.json_cau_hinh_thi(c) || jsonb_build_object(
      'papers', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'number', p.number, 'isActive', p."isActive", '_count', jsonb_build_object('attempts', (SELECT count(*) FROM public.luot_thi_thu a WHERE a."paperId" = p.id))) ORDER BY p.number) FROM public.bo_de_thi p WHERE p."examConfigId" = c.id), '[]'),
      '_count', jsonb_build_object('attempts', (SELECT count(*) FROM public.luot_thi_thu a WHERE a."examConfigId" = c.id))) ORDER BY c."licenseClassCode", c."effectiveFrom" DESC)
    FROM public.cau_hinh_de_thi c), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.qt_cau_hinh_thi_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c public.cau_hinh_de_thi; d date; qc int := (p->>'questionCount')::int; cc int := (p->>'criticalCount')::int; dm int := (p->>'durationMinutes')::int; ps int := (p->>'passScore')::int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF coalesce(p->>'licenseClassCode', '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  BEGIN d := left(p->>'effectiveFrom', 10)::date; EXCEPTION WHEN others THEN d := NULL; END;
  IF d IS NULL THEN PERFORM public.loi('Ngày hiệu lực không hợp lệ'); END IF;
  IF coalesce(qc NOT BETWEEN 1 AND 200, true) OR coalesce(cc NOT BETWEEN 0 AND 200, true) OR coalesce(dm NOT BETWEEN 1 AND 240, true) OR coalesce(ps NOT BETWEEN 1 AND 200, true) THEN PERFORM public.loi('Số câu, thời gian hoặc điểm đạt không hợp lệ'); END IF;
  IF cc > qc OR ps > qc THEN PERFORM public.loi('Số câu điểm liệt và số câu đạt không được lớn hơn số câu của đề'); END IF;
  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.cau_hinh_de_thi ("licenseClassCode", "effectiveFrom", "questionCount", "criticalCount", "durationMinutes", "passScore") VALUES (p->>'licenseClassCode', d, qc, cc, dm, ps) RETURNING * INTO c;
    ELSE
      UPDATE public.cau_hinh_de_thi x SET "licenseClassCode" = p->>'licenseClassCode', "effectiveFrom" = d, "questionCount" = qc, "criticalCount" = cc, "durationMinutes" = dm, "passScore" = ps, "updatedAt" = now()
        WHERE x.id = p_id AND NOT EXISTS (SELECT 1 FROM public.bo_de_thi e WHERE e."examConfigId" = x.id) AND NOT EXISTS (SELECT 1 FROM public.luot_thi_thu a WHERE a."examConfigId" = x.id) RETURNING * INTO c;
    END IF;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Hạng này đã có cấu hình cùng ngày hiệu lực', '23505');
  END;
  IF c.id IS NULL THEN PERFORM public.loi('Cấu hình không tồn tại hoặc đã được dùng; hãy thêm cấu hình mới', '23505'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_EXAM_CONFIG' ELSE 'UPDATE_EXAM_CONFIG' END, 'ExamConfig', c.id::text, p);
  RETURN public.json_cau_hinh_thi(c);
END $function$;

CREATE OR REPLACE FUNCTION public.qt_cau_hoi(p_code text DEFAULT NULL::text, p_module integer DEFAULT NULL::integer, p_q text DEFAULT NULL::text, p_critical boolean DEFAULT false, p_page integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE ids int[]; trang int := greatest(coalesce(p_page, 1), 1);
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT coalesce(array_agg(q.id ORDER BY q.id DESC), '{}') INTO ids FROM public.cau_hoi q
    WHERE (p_code IS NULL OR EXISTS (SELECT 1 FROM public.cau_hoi_theo_hang l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_code))
      AND (p_module IS NULL OR q."moduleId" = p_module) AND (NOT coalesce(p_critical, false) OR q."isCritical")
      AND (p_q IS NULL OR position(lower(p_q) IN lower(q.content)) > 0);
  RETURN jsonb_build_object('total', cardinality(ids), 'page', trang, 'pageSize', 50,
    'items', coalesce((SELECT jsonb_agg(public.json_cau_hoi_qt(q) ORDER BY q.id DESC) FROM public.cau_hoi q WHERE q.id = ANY (ids[(trang - 1) * 50 + 1 : trang * 50])), '[]'));
END $function$;

CREATE OR REPLACE FUNCTION public.qt_cau_hoi_bat_tat(p_id integer, p_active boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF p_active IS NULL THEN PERFORM public.loi('Thiếu isActive'); END IF;
  UPDATE public.cau_hoi SET "isActive" = p_active, "updatedAt" = now() WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có câu hỏi này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_active THEN 'ENABLE_QUESTION' ELSE 'DISABLE_QUESTION' END, 'Question', p_id::text);
END $function$;

CREATE OR REPLACE FUNCTION public.qt_cau_hoi_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE q public.cau_hoi; ds jsonb := coalesce(p->'answers', '[]'); hang jsonb := coalesce(p->'licenseClassCodes', '[]'); a jsonb; o bigint;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF length(coalesce(btrim(p->>'content'), '')) NOT BETWEEN 1 AND 4000 THEN PERFORM public.loi('Chưa nhập nội dung câu hỏi'); END IF;
  IF p->>'imageUrl' !~ '^https://' OR length(p->>'imageUrl') > 500 THEN PERFORM public.loi('Ảnh phải là đường dẫn https'); END IF;
  IF length(p->>'explanation') > 4000 THEN PERFORM public.loi('Giải thích tối đa 4000 ký tự'); END IF;
  IF jsonb_array_length(hang) = 0 THEN PERFORM public.loi('Chọn ít nhất một hạng'); END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements_text(hang) h WHERE h NOT IN ('B', 'C1')) THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  IF jsonb_array_length(ds) NOT BETWEEN 2 AND 6 THEN PERFORM public.loi('Cần từ 2 đến 6 đáp án'); END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(ds) x WHERE length(coalesce(btrim(x->>'content'), '')) NOT BETWEEN 1 AND 1000) THEN PERFORM public.loi('Đáp án không được trống'); END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(ds) x WHERE (x->>'isCorrect')::boolean) <> 1 THEN PERFORM public.loi('Mỗi câu phải có đúng một đáp án đúng'); END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.cau_hoi (content, "imageUrl", explanation, "isCritical", "moduleId")
      VALUES (p->>'content', p->>'imageUrl', p->>'explanation', coalesce((p->>'isCritical')::boolean, false), (p->>'moduleId')::int) RETURNING * INTO q;
  ELSE
    UPDATE public.cau_hoi SET content = p->>'content', "imageUrl" = CASE WHEN p ? 'imageUrl' THEN p->>'imageUrl' ELSE "imageUrl" END,
      explanation = CASE WHEN p ? 'explanation' THEN p->>'explanation' ELSE explanation END, "isCritical" = coalesce((p->>'isCritical')::boolean, "isCritical"),
      "moduleId" = CASE WHEN p ? 'moduleId' THEN (p->>'moduleId')::int ELSE "moduleId" END, "updatedAt" = now() WHERE id = p_id RETURNING * INTO q;
    IF q.id IS NULL THEN PERFORM public.loi('Không có câu hỏi này', 'P0002'); END IF;
    DELETE FROM public.cau_hoi_theo_hang WHERE "questionId" = p_id;
    BEGIN
      IF EXISTS (SELECT 1 FROM public.dap_an x JOIN public.chi_tiet_bai_thi_thu e ON e."selectedAnswerId" = x.id
        WHERE x."questionId" = p_id AND x.id NOT IN (SELECT (y->>'id')::int FROM jsonb_array_elements(ds) y WHERE y->>'id' IS NOT NULL)) THEN RAISE foreign_key_violation; END IF;
      DELETE FROM public.dap_an WHERE "questionId" = p_id AND id NOT IN (SELECT (y->>'id')::int FROM jsonb_array_elements(ds) y WHERE y->>'id' IS NOT NULL);
    EXCEPTION WHEN foreign_key_violation THEN
      PERFORM public.loi('Đáp án đã có trong bài thi của học viên nên không xóa được. Hãy ngừng dùng câu này và tạo câu mới.', '23505');
    END;
  END IF;
  INSERT INTO public.cau_hoi_theo_hang ("questionId", "licenseClassCode") SELECT DISTINCT q.id, h FROM jsonb_array_elements_text(hang) h;
  FOR a, o IN SELECT x, n FROM jsonb_array_elements(ds) WITH ORDINALITY t(x, n) LOOP
    IF p_id IS NOT NULL AND a->>'id' IS NOT NULL THEN
      UPDATE public.dap_an SET content = a->>'content', "isCorrect" = (a->>'isCorrect')::boolean, "order" = o - 1, "updatedAt" = now() WHERE id = (a->>'id')::int AND "questionId" = q.id;
      IF NOT FOUND THEN PERFORM public.loi('Đáp án không thuộc câu hỏi này'); END IF;
    ELSE
      INSERT INTO public.dap_an ("questionId", content, "isCorrect", "order") VALUES (q.id, a->>'content', (a->>'isCorrect')::boolean, o - 1);
    END IF;
  END LOOP;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_QUESTION' ELSE 'UPDATE_QUESTION' END, 'Question', q.id::text);
  RETURN public.json_cau_hoi_qt(q);
END $function$;

CREATE OR REPLACE FUNCTION public.qt_chuong(p_id integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE kq jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF p_id IS NULL THEN
    RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'title', title, 'licenseClassCode', "licenseClassCode", 'isPublished', "isPublished") ORDER BY "order", id) FROM public.hoc_phan), '[]');
  END IF;
  SELECT jsonb_build_object('id', m.id, 'title', m.title, 'isPublished', m."isPublished",
    'lessons', coalesce((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'content', l.content, 'order', l."order", 'isPublished', l."isPublished",
      'resources', coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'type', x.type, 'url', x.url, 'order', x."order") ORDER BY x."order", x.id) FROM public.tai_lieu_hoc_tap x WHERE x."lessonId" = l.id), '[]')) ORDER BY l."order", l.id)
      FROM public.bai_hoc l WHERE l."moduleId" = m.id), '[]'))
    INTO kq FROM public.hoc_phan m WHERE m.id = p_id;
  IF kq IS NULL THEN PERFORM public.loi('Không có chương này', 'P0002'); END IF;
  RETURN kq;
END $function$;

CREATE OR REPLACE FUNCTION public.qt_hoc_lieu_luu(p_loai text, p_id integer, p_cha integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE rid int; t text := btrim(p->>'title'); tt int := (p->>'order')::int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF length(coalesce(t, '')) NOT BETWEEN 1 AND 200 THEN PERFORM public.loi('Chưa nhập tên (tối đa 200 ký tự)'); END IF;
  IF p_loai <> 'modules' AND coalesce(tt NOT BETWEEN 0 AND 10000, true) THEN PERFORM public.loi('Thứ tự từ 0 đến 10000'); END IF;
  BEGIN
    CASE p_loai
    WHEN 'modules' THEN
      IF p_id IS NULL THEN INSERT INTO public.hoc_phan (title) VALUES (t) RETURNING id INTO rid;
      ELSE UPDATE public.hoc_phan SET title = t, "isPublished" = coalesce((p->>'isPublished')::boolean, "isPublished"), "updatedAt" = now() WHERE id = p_id RETURNING id INTO rid; END IF;
    WHEN 'lessons' THEN
      IF length(p->>'content') > 20000 OR p->>'isPublished' IS NULL THEN PERFORM public.loi('Nội dung bài học không hợp lệ'); END IF;
      IF p_id IS NULL THEN INSERT INTO public.bai_hoc ("moduleId", title, content, "order", "isPublished") VALUES (p_cha, t, p->>'content', tt, (p->>'isPublished')::boolean) RETURNING id INTO rid;
      ELSE UPDATE public.bai_hoc SET title = t, content = CASE WHEN p ? 'content' THEN p->>'content' ELSE content END, "order" = tt, "isPublished" = (p->>'isPublished')::boolean, "updatedAt" = now() WHERE id = p_id RETURNING id INTO rid; END IF;
    WHEN 'resources' THEN
      IF coalesce(p->>'url', '') !~ '^https://' OR length(p->>'url') > 500 THEN PERFORM public.loi('Tài liệu phải là đường dẫn https'); END IF;
      IF p_id IS NULL THEN INSERT INTO public.tai_lieu_hoc_tap ("lessonId", title, type, url, "order") VALUES (p_cha, t, (p->>'type')::public."ResourceType", p->>'url', tt) RETURNING id INTO rid;
      ELSE UPDATE public.tai_lieu_hoc_tap SET title = t, type = (p->>'type')::public."ResourceType", url = p->>'url', "order" = tt, "updatedAt" = now() WHERE id = p_id RETURNING id INTO rid; END IF;
    END CASE;
  EXCEPTION
    WHEN foreign_key_violation THEN PERFORM public.loi(CASE WHEN p_loai = 'lessons' THEN 'Không có chương này' ELSE 'Không có bài học này' END, 'P0002');
    WHEN invalid_text_representation THEN PERFORM public.loi('Loại tài liệu không hợp lệ');
  END;
  IF rid IS NULL THEN PERFORM public.loi(CASE p_loai WHEN 'modules' THEN 'Không có chương này' WHEN 'lessons' THEN 'Không có bài học này' ELSE 'Không có tài liệu này' END, 'P0002'); END IF;
  RETURN CASE WHEN p_loai = 'modules' THEN jsonb_build_object('id', rid, 'title', t, 'licenseClassCode', (SELECT "licenseClassCode" FROM public.hoc_phan WHERE id = rid)) ELSE jsonb_build_object('id', rid) END;
END $function$;

CREATE OR REPLACE FUNCTION public.qt_ket_qua_thi(p_code text DEFAULT NULL::text, p_passed boolean DEFAULT NULL::boolean, p_page integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE ids int[]; trang int := greatest(coalesce(p_page, 1), 1);
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT coalesce(array_agg(a.id ORDER BY a."startedAt" DESC, a.id DESC), '{}') INTO ids FROM public.luot_thi_thu a JOIN public.cau_hinh_de_thi c ON c.id = a."examConfigId"
    WHERE (p_code IS NULL OR c."licenseClassCode" = p_code) AND (p_passed IS NULL OR a.passed = p_passed);
  RETURN jsonb_build_object('total', cardinality(ids), 'page', trang, 'pageSize', 50,
    'items', coalesce((SELECT jsonb_agg(public.thi_dong_luot(a) || jsonb_build_object('enrollment',
        (SELECT jsonb_build_object('id', e.id, 'student', jsonb_build_object('user', public.ten_nguoi_dung(s."userId"))) FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" WHERE e.id = a."enrollmentId")) ORDER BY a."startedAt" DESC, a.id DESC)
      FROM public.luot_thi_thu a WHERE a.id = ANY (ids[(trang - 1) * 50 + 1 : trang * 50])), '[]'));
END $function$;

CREATE OR REPLACE FUNCTION public.qt_ket_qua_thi_chi_tiet(p_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a public.luot_thi_thu; dur int; pass int; ans jsonb; base jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT * INTO a FROM public.luot_thi_thu WHERE id = p_id;
  IF a.id IS NULL THEN PERFORM public.loi('Không có bài thi này', 'P0002'); END IF;
  SELECT "durationMinutes", "passScore" INTO dur, pass FROM public.cau_hinh_de_thi WHERE id = a."examConfigId";
  SELECT jsonb_agg(jsonb_build_object('questionId', "questionId", 'selectedAnswerId', "selectedAnswerId", 'isCorrect', "isCorrect") ORDER BY "order") INTO ans FROM public.chi_tiet_bai_thi_thu WHERE "attemptId" = p_id;
  base := public.thi_dong_luot(a) || jsonb_build_object('deadline', public.iso(a."startedAt" + make_interval(mins => dur)));
  IF a."submittedAt" IS NULL THEN
    RETURN base || jsonb_build_object('questions', public.thi_cau_hoi_lam_bai(ARRAY(SELECT (e->>'questionId')::int FROM jsonb_array_elements(ans) e)));
  END IF;
  RETURN base || jsonb_build_object('questions', (SELECT jsonb_agg(q || jsonb_build_object('isCorrect', coalesce((SELECT (e->>'isCorrect')::boolean FROM jsonb_array_elements(ans) e WHERE (e->>'questionId')::int = (q->>'id')::int), (q->>'isCorrect')::boolean))) FROM jsonb_array_elements(public.thi_xem_lai(ans, pass)->'questions') q));
END $function$;

CREATE OR REPLACE FUNCTION public.qt_nhap_cau_hoi(p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r jsonb; mid int; qid int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF jsonb_array_length(p_rows) NOT BETWEEN 1 AND 2000 THEN PERFORM public.loi('Mỗi lần nhập từ 1 đến 2000 câu'); END IF;
  FOR r IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
    IF coalesce(btrim(r->>'content'), '') = '' OR coalesce(btrim(r->>'chapter'), '') = '' OR jsonb_array_length(r->'answers') < 2
      OR coalesce((r->>'correct')::int NOT BETWEEN 0 AND jsonb_array_length(r->'answers') - 1, true)
      OR jsonb_array_length(r->'classes') = 0 OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(r->'classes') h WHERE h NOT IN ('B', 'C1')) THEN
      PERFORM public.loi('File có dòng không hợp lệ'); END IF;
    SELECT id INTO mid FROM public.hoc_phan WHERE lower(title) = lower(r->>'chapter') LIMIT 1;
    IF mid IS NULL THEN INSERT INTO public.hoc_phan (title) VALUES (r->>'chapter') RETURNING id INTO mid; END IF;
    INSERT INTO public.cau_hoi (content, explanation, "imageUrl", "isCritical", "moduleId")
      VALUES (r->>'content', r->>'explanation', r->>'imageUrl', (r->>'isCritical')::boolean, mid) RETURNING id INTO qid;
    INSERT INTO public.cau_hoi_theo_hang SELECT qid, h FROM jsonb_array_elements_text(r->'classes') h;
    INSERT INTO public.dap_an ("questionId", content, "order", "isCorrect") SELECT qid, t.x, t.n - 1, t.n - 1 = (r->>'correct')::int FROM jsonb_array_elements_text(r->'answers') WITH ORDINALITY t(x, n);
  END LOOP;
  PERFORM public.ghi_nhat_ky('IMPORT_QUESTIONS', 'Question', 'csv', jsonb_build_object('count', jsonb_array_length(p_rows)));
  RETURN jsonb_build_object('created', jsonb_array_length(p_rows));
END $function$;

CREATE OR REPLACE FUNCTION public.qt_tai_lieu_xoa(p_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  DELETE FROM public.tai_lieu_hoc_tap WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có tài liệu này', 'P0002'); END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.sua_hoc_phi(p_id integer, p_tuition integer, p_installments jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE old_plan int[]; v_old int;
BEGIN
  IF public.auth_role() <> 'ADMIN' THEN RAISE EXCEPTION 'Chỉ ADMIN được sửa học phí' USING ERRCODE = '42501'; END IF;
  IF jsonb_array_length(p_installments) <> 2 OR p_tuition NOT BETWEEN 1000 AND 1000000000 OR (SELECT bool_or((x ->> 'amount')::int NOT BETWEEN 1000 AND 1000000000 OR coalesce(btrim(x ->> 'dueNote'), '') = '') FROM jsonb_array_elements(p_installments) x) THEN RAISE EXCEPTION 'Học phí phải gồm đúng 2 đợt hợp lệ'; END IF;
  IF (p_installments -> 0 ->> 'amount')::int + (p_installments -> 1 ->> 'amount')::int <> p_tuition THEN RAISE EXCEPTION 'Tổng hai đợt phải bằng học phí'; END IF;
  SELECT tuition INTO v_old FROM public.khoa_hoc WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có gói học này' USING ERRCODE = 'P0002'; END IF;
  SELECT coalesce(array_agg(amount ORDER BY "order"), ARRAY[v_old]) INTO old_plan FROM public.dot_dong_hoc_phi WHERE "courseId" = p_id;
  UPDATE public.ho_so_dang_ky SET "feeSchedule" = old_plan WHERE "courseId" = p_id AND cardinality("feeSchedule") = 0;
  UPDATE public.khoa_hoc SET tuition = p_tuition, "updatedAt" = now() WHERE id = p_id;
  DELETE FROM public.dot_dong_hoc_phi WHERE "courseId" = p_id;
  INSERT INTO public.dot_dong_hoc_phi ("courseId", "order", amount, "dueNote") SELECT p_id, t.o, (t.x ->> 'amount')::int, btrim(t.x ->> 'dueNote') FROM jsonb_array_elements(p_installments) WITH ORDINALITY t(x, o);
  PERFORM public.ghi_nhat_ky('FEE_PLAN_UPDATE', 'Course', p_id::text, jsonb_build_object('tuition', p_tuition, 'previous', to_jsonb(old_plan)));
  RETURN jsonb_build_object('id', p_id);
END $function$;

CREATE OR REPLACE FUNCTION public.tao_ho_so_nguoi_dung(auth_id uuid, p_email text, p_name text, p_role "Role")
 RETURNS nguoi_dung
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u public.nguoi_dung;
BEGIN
  INSERT INTO public.nguoi_dung (email, name, role, "authId") VALUES (p_email, p_name, p_role, auth_id) RETURNING * INTO u;
  IF p_role = 'STUDENT' THEN INSERT INTO public.ho_so_hoc_vien ("userId") VALUES (u.id); END IF;
  IF p_role = 'TEACHER' THEN INSERT INTO public.ho_so_giao_vien ("userId") VALUES (u.id); END IF;
  RETURN u;
END $function$;

CREATE OR REPLACE FUNCTION public.tap_them_danh_sach(p_admin boolean, p_status text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF p_admin THEN PERFORM public.yeu_cau_vai_tro('ADMIN'); ELSE PERFORM public.yeu_cau_da_kich_hoat(); END IF;
  RETURN coalesce((SELECT jsonb_agg(public.json_dat_them(b) ORDER BY CASE WHEN p_admin THEN b.status END, CASE WHEN p_admin THEN b."startsAt" END, b."startsAt" DESC)
    FROM public.dang_ky_tap_them b JOIN public.ghi_danh e ON e.id = b."enrollmentId"
    WHERE public.trong_pham_vi(e) AND (p_status IS NULL OR b.status::text = p_status)), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.tap_them_dat(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_da_kich_hoat();
  b public.dang_ky_tap_them;
  h record;
  gia text;
  admin_rec record;
BEGIN
  b."startsAt" := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
  b.hours := (p->>'hours')::int;
  IF b."startsAt" IS NULL OR b."startsAt" <= (now() AT TIME ZONE 'UTC') THEN PERFORM public.loi('Chỉ đặt được giờ trong tương lai'); END IF;
  IF b.hours IS NULL OR b.hours NOT BETWEEN 1 AND 4 THEN PERFORM public.loi('Số giờ từ 1 đến 4'); END IF;
  IF length(p->>'note') > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;
  SELECT e.id, e.status, c."licenseClassCode" code, c.transmission, u.name student_name
  INTO h
  FROM public.ghi_danh e
  JOIN public.ho_so_hoc_vien s ON s.id = e."studentId"
  JOIN public.nguoi_dung u ON u.id = s."userId"
  JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
  JOIN public.khoa_hoc c ON c.id = r."courseId"
  WHERE e.id = (p->>'enrollmentId')::int AND s."userId" = me;

  IF h.id IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  IF h.status <> 'STUDYING' THEN PERFORM public.loi('Chỉ đặt khi đang học'); END IF;

  SELECT value INTO gia
  FROM public.cau_hinh_he_thong
  WHERE key IN ('extra_practice_fee_' || lower(h.code), 'extra_practice_fee')
  ORDER BY CASE WHEN key = 'extra_practice_fee_' || lower(h.code) THEN 0 ELSE 1 END
  LIMIT 1;
  IF gia IS NULL OR gia !~ '^[1-9][0-9]*$' THEN PERFORM public.loi('Trung tâm chưa cấu hình giá giờ tập thêm', '55000'); END IF;

  b."vehicleId" := (p->>'vehicleId')::int;
  IF b."vehicleId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.xe_tap_lai v WHERE v.id = b."vehicleId" AND v."isActive" AND v."licenseClassCode" = h.code AND v.transmission = h.transmission) THEN
    PERFORM public.loi('Xe không tồn tại, đã ngừng sử dụng hoặc không đúng hạng, loại số');
  END IF;

  INSERT INTO public.dang_ky_tap_them ("enrollmentId", "startsAt", "endsAt", hours, "hourlyRate", amount, "vehicleId", "studentNote")
  VALUES (h.id, b."startsAt", b."startsAt" + make_interval(hours => b.hours), b.hours, gia::int, gia::int * b.hours, b."vehicleId", nullif(btrim(p->>'note'), ''))
  RETURNING * INTO b;

  PERFORM public.ghi_nhat_ky('CREATE_EXTRA_BOOKING', 'ExtraPracticeBooking', b.id::text, jsonb_build_object('hours', b.hours, 'amount', b.amount));

  FOR admin_rec IN SELECT id FROM public.nguoi_dung WHERE role = 'ADMIN' AND "isActive" LOOP
    PERFORM public.gui_thong_bao_he_thong(
      me,
      admin_rec.id,
      format('Đơn đăng ký giờ sa hình thêm: %s', h.student_name),
      format('Học viên %s (Hạng %s) đăng ký tập thêm %s giờ sa hình, tổng tiền %sđ vào lúc %s. Vui lòng duyệt trong mục Lịch thực hành.',
        h.student_name, h.code, b.hours, to_char(b.amount, 'FM999,999,999'),
        to_char(b."startsAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI'))
    );
  END LOOP;

  RETURN public.json_dat_them(b);
END $function$;

CREATE OR REPLACE FUNCTION public.tap_them_duyet(p_id integer, p_status text, p_vehicle integer, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  b public.dang_ky_tap_them;
  e public.ghi_danh;
  l public.lich_thuc_hanh;
  fee int;
  v_student_user_id int;
  v_time_label text;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('APPROVED', 'REJECTED') THEN PERFORM public.loi('Chỉ duyệt hoặc từ chối'); END IF;
  SELECT * INTO b FROM public.dang_ky_tap_them WHERE id = p_id FOR UPDATE;
  IF b.id IS NULL THEN PERFORM public.loi('Không có đơn này', 'P0002'); END IF;
  IF b.status <> 'PENDING' THEN PERFORM public.loi('Đơn không còn ở trạng thái chờ duyệt', '23505'); END IF;

  SELECT * INTO e FROM public.ghi_danh WHERE id = b."enrollmentId";
  SELECT sp."userId" INTO v_student_user_id FROM public.ho_so_hoc_vien sp WHERE sp.id = e."studentId";
  v_time_label := to_char(b."startsAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI');

  IF p_status = 'REJECTED' THEN
    UPDATE public.dang_ky_tap_them
    SET status = 'REJECTED', "reviewedById" = me, "reviewedAt" = now(),
        "reviewNote" = nullif(btrim(p_note), ''), "updatedAt" = now()
    WHERE id = p_id;
    PERFORM public.ghi_nhat_ky('REJECT_EXTRA_BOOKING', 'ExtraPracticeBooking', p_id::text);

    PERFORM public.gui_thong_bao_he_thong(
      me,
      v_student_user_id,
      'Đăng ký chạy thêm giờ sa hình không được duyệt',
      format('Yêu cầu đăng ký tập thêm %s giờ sa hình (%sđ) lúc %s không được Admin duyệt%s.',
        b.hours, to_char(b.amount, 'FM999,999,999'), v_time_label,
        CASE WHEN nullif(btrim(p_note), '') IS NOT NULL THEN '. Lý do: ' || btrim(p_note) ELSE '' END)
    );
    RETURN jsonb_build_object('id', p_id, 'status', p_status, 'teacherBusyWarnings', '[]'::jsonb);
  END IF;

  IF e.status <> 'STUDYING' THEN PERFORM public.loi('Học viên không còn ở trạng thái đang học'); END IF;
  l."enrollmentId" := e.id;
  SELECT "teacherId" INTO l."teacherId" FROM public.phan_cong_giao_vien WHERE "enrollmentId" = e.id AND "endedAt" IS NULL;
  IF l."teacherId" IS NULL THEN PERFORM public.loi('Học viên chưa có giáo viên phụ trách'); END IF;
  l."vehicleId" := coalesce(p_vehicle, b."vehicleId");
  l."startsAt" := b."startsAt";
  l."endsAt" := b."endsAt";
  PERFORM public.kiem_lich_thuc_hanh(l);

  INSERT INTO public.lich_thuc_hanh ("enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, "createdById")
  VALUES (e.id, l."teacherId", l."vehicleId", l."startsAt", l."endsAt", format('Tập sa hình thêm (%s giờ)', b.hours), me)
  RETURNING id INTO l.id;

  INSERT INTO public.phi_phat_sinh ("registrationId", type, amount, description, "createdById")
  VALUES (e."registrationId", 'EXTRA_PRACTICE', b.amount, format('Tập sa hình thêm %s giờ', b.hours), me)
  RETURNING id INTO fee;

  UPDATE public.dang_ky_tap_them
  SET status = 'APPROVED', "teacherId" = l."teacherId", "vehicleId" = l."vehicleId",
      "scheduleId" = l.id, "feeId" = fee, "reviewedById" = me, "reviewedAt" = now(),
      "reviewNote" = nullif(btrim(p_note), ''), "updatedAt" = now()
  WHERE id = p_id;

  PERFORM public.ghi_nhat_ky('APPROVE_EXTRA_BOOKING', 'ExtraPracticeBooking', p_id::text, jsonb_build_object('scheduleId', l.id, 'feeId', fee));

  PERFORM public.gui_thong_bao_he_thong(
    me,
    v_student_user_id,
    'Đăng ký chạy thêm giờ sa hình đã được duyệt',
    format('Yêu cầu tập thêm %s giờ sa hình (%sđ) vào lúc %s đã được Admin duyệt và tự động cập nhật vào Lịch học của bạn.',
      b.hours, to_char(b.amount, 'FM999,999,999'), v_time_label)
  );

  RETURN jsonb_build_object(
    'id', p_id, 'status', 'APPROVED', 'scheduleId', l.id, 'feeId', fee,
    'teacherBusyWarnings', public.giao_vien_ban(l."teacherId", b."startsAt", b."endsAt")
  );
END $function$;

CREATE OR REPLACE FUNCTION public.tap_them_huy(p_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_da_kich_hoat();
BEGIN
  UPDATE public.dang_ky_tap_them b SET status = 'CANCELLED', "updatedAt" = now() FROM public.ghi_danh e, public.ho_so_hoc_vien s
  WHERE b.id = p_id AND b.status = 'PENDING' AND e.id = b."enrollmentId" AND s.id = e."studentId" AND s."userId" = me;
  IF NOT FOUND THEN PERFORM public.loi('Không hủy được đơn này', '23505'); END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.tb_chua_doc()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('count', (SELECT count(*) FROM public.nguoi_nhan_thong_bao WHERE "userId" = public.auth_user_id() AND "readAt" IS NULL))
$function$;

CREATE OR REPLACE FUNCTION public.tb_cua_toi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT');
BEGIN
  RETURN jsonb_build_object('unread', (SELECT count(*) FROM public.nguoi_nhan_thong_bao WHERE "userId" = me AND "readAt" IS NULL),
    'rows', coalesce((SELECT jsonb_agg(x.j ORDER BY x.t DESC) FROM (
      SELECT r."createdAt" t, jsonb_build_object('readAt', public.iso(r."readAt"), 'createdAt', public.iso(r."createdAt"),
        'notification', jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body,
          'createdBy', (SELECT jsonb_build_object('name', u.name, 'role', u.role) FROM public.nguoi_dung u WHERE u.id = n."createdById"))) j
      FROM public.nguoi_nhan_thong_bao r JOIN public.thong_bao n ON n.id = r."notificationId"
      WHERE r."userId" = me ORDER BY r."createdAt" DESC LIMIT 20) x), '[]'));
END $function$;

CREATE OR REPLACE FUNCTION public.tb_da_doc(p_id integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  UPDATE public.nguoi_nhan_thong_bao SET "readAt" = now(), "updatedAt" = now()
  WHERE "userId" = public.auth_user_id() AND "readAt" IS NULL AND (p_id IS NULL OR "notificationId" = p_id)
$function$;

CREATE OR REPLACE FUNCTION public.tb_da_gui()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'TEACHER');
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'createdAt', public.iso(n."createdAt"), 'createdBy', public.ten_nguoi_dung(n."createdById"),
      'recipients', r.tong, 'read', r.doc, 'emailSent', r.gui, 'emailFailed', r.hong) ORDER BY n."createdAt" DESC)
    FROM (SELECT * FROM public.thong_bao WHERE public.auth_role() = 'ADMIN' OR "createdById" = me ORDER BY "createdAt" DESC LIMIT 100) n,
    LATERAL (SELECT count(*) tong, count("readAt") doc, count(*) FILTER (WHERE "emailStatus" = 'SENT') gui, count(*) FILTER (WHERE "emailStatus" = 'FAILED') hong
      FROM public.nguoi_nhan_thong_bao WHERE "notificationId" = n.id) r), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.tb_doi_tuong()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE vai text := public.auth_role();
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER');
  RETURN jsonb_build_object(
    'classes', CASE WHEN vai = 'ADMIN' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'code', code, 'name', name) ORDER BY "startDate" DESC) FROM public.lop_hoc), '[]') ELSE '[]' END,
    'students', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'name', u.name) ORDER BY e.id DESC)
      FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" JOIN public.nguoi_dung u ON u.id = s."userId"
      WHERE CASE WHEN vai = 'ADMIN' THEN e.status = 'STUDYING' ELSE public.la_giao_vien_cua(e.id) END), '[]'));
END $function$;

CREATE OR REPLACE FUNCTION public.tb_gui(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'TEACHER'); role text := public.auth_role(); target text := p->>'target';
  ghi int[]; ds int[]; moi int; mail boolean := coalesce((p->>'email')::boolean, false);
BEGIN
  IF length(coalesce(p->>'title', '')) NOT BETWEEN 3 AND 150 OR length(coalesce(p->>'body', '')) NOT BETWEEN 3 AND 5000 THEN PERFORM public.loi('Tiêu đề từ 3 đến 150 ký tự, nội dung từ 3 đến 5000 ký tự'); END IF;
  IF target IS NULL OR target NOT IN ('ALL', 'ROLE', 'CLASS', 'STUDENTS') THEN PERFORM public.loi('Đối tượng nhận không hợp lệ'); END IF;
  SELECT coalesce(array_agg(DISTINCT x::int), '{}') INTO ghi FROM jsonb_array_elements_text(coalesce(p->'enrollmentIds', '[]')) x;
  IF role = 'TEACHER' THEN
    IF target <> 'STUDENTS' OR ghi = '{}' THEN PERFORM public.loi('Giáo viên chỉ gửi cho học viên mình phụ trách', '42501'); END IF;
    IF EXISTS (SELECT 1 FROM unnest(ghi) i WHERE NOT coalesce(public.la_giao_vien_cua(i), false)) THEN PERFORM public.loi('Có học viên không do bạn phụ trách', '42501'); END IF;
  END IF;
  IF target = 'ROLE' AND p->>'role' IS NULL THEN PERFORM public.loi('Chọn vai trò nhận'); END IF;
  SELECT coalesce(array_agg(u.id), '{}') INTO ds FROM public.nguoi_dung u WHERE u."isActive" AND CASE target
    WHEN 'ALL' THEN true
    WHEN 'ROLE' THEN u.role::text = p->>'role'
    WHEN 'CLASS' THEN EXISTS (SELECT 1 FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" WHERE s."userId" = u.id AND e."classId" = (p->>'classId')::int AND e.status <> 'DROPPED')
    ELSE EXISTS (SELECT 1 FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" WHERE s."userId" = u.id AND e.id = ANY (ghi)) END;
  IF ds = '{}' THEN PERFORM public.loi('Không có người nhận nào'); END IF;
  IF cardinality(ds) > 5000 THEN PERFORM public.loi('Tối đa 5000 người nhận mỗi lần'); END IF;
  INSERT INTO public.thong_bao (title, body, "createdById") VALUES (p->>'title', p->>'body', me) RETURNING id INTO moi;
  INSERT INTO public.nguoi_nhan_thong_bao ("notificationId", "userId", "emailStatus")
    SELECT moi, x, (CASE WHEN mail THEN 'PENDING' ELSE 'SKIPPED' END)::public."EmailStatus" FROM unnest(ds) x;
  PERFORM public.ghi_nhat_ky('SEND_NOTIFICATION', 'Notification', moi::text, jsonb_build_object('target', target, 'recipients', cardinality(ds), 'email', mail));
  RETURN jsonb_build_object('id', moi, 'recipients', cardinality(ds), 'email', CASE WHEN mail THEN 'PENDING' ELSE 'SKIPPED' END);
END $function$;

CREATE OR REPLACE FUNCTION public.teacher_nhap_dat(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  tid int := public.auth_teacher_id();
  s public.phien_chay_dat;
  job int;
  v_note text;
BEGIN
  IF tid IS NULL THEN PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501'); END IF;

  IF NULLIF(p->>'enrollmentId', '') IS NULL THEN PERFORM public.loi('Thiếu thông tin học viên'); END IF;
  s."enrollmentId" := (p->>'enrollmentId')::int;
  s."vehicleId" := NULLIF(p->>'vehicleId', '')::int;
  s."startedAt" := public.doc_gio_vn(p->>'startedAt');
  s."endedAt" := public.doc_gio_vn(p->>'endedAt');

  IF s."startedAt" IS NULL OR s."endedAt" IS NULL OR NULLIF(p->>'distanceKm', '') IS NULL THEN
    PERFORM public.loi('Thiếu thời gian hoặc quãng đường');
  END IF;

  -- Kiểm phân công đang hiệu lực VÀ trạng thái kích hoạt (BR27)
  IF NOT EXISTS (
    SELECT 1 FROM public.phan_cong_giao_vien a
    WHERE a."enrollmentId" = s."enrollmentId" AND a."teacherId" = tid AND a."endedAt" IS NULL
  ) THEN
    PERFORM public.loi('Bạn không phụ trách học viên này hoặc phân công đã kết thúc', '42501');
  END IF;
  IF NOT public.ghi_danh_da_kich_hoat(s."enrollmentId") THEN
    PERFORM public.loi('Học viên chưa đóng đủ Đợt 1 nên chưa thể nhập DAT', '42501');
  END IF;

  -- Kiểm dữ liệu đầu vào
  v_note := NULLIF(btrim(coalesce(p->>'note', '')), '');
  IF length(v_note) > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;

  s."distanceMeters" := round((p->>'distanceKm')::numeric * 1000)::int;
  s."durationSeconds" := CASE
    WHEN NULLIF(p->>'durationMinutes', '') IS NOT NULL THEN round((p->>'durationMinutes')::numeric * 60)::int
    ELSE round(extract(epoch FROM s."endedAt" - s."startedAt"))::int
  END;
  s."nightSeconds" := CASE
    WHEN NULLIF(p->>'nightMinutes', '') IS NOT NULL THEN round((p->>'nightMinutes')::numeric * 60)::int
    ELSE NULL
  END;
  PERFORM public.dat_kiem_gia_tri(s);

  IF s."vehicleId" IS NOT NULL THEN
    PERFORM 1 FROM public.xe_tap_lai WHERE id = s."vehicleId" AND "isActive";
    IF NOT FOUND THEN PERFORM public.loi('Xe không tồn tại hoặc đã ngừng sử dụng'); END IF;
  END IF;

  -- Ghi job -> raw record (chống bấm đúp) -> dat_sessions (VERIFIED ngay) -> audit_logs
  INSERT INTO public.phien_nhap_dat (source, status, "totalRows", "importedRows", "createdById", "finishedAt")
    VALUES ('MANUAL', 'COMPLETED', 1, 1, me, now())
    RETURNING id INTO job;

  BEGIN
    INSERT INTO public.du_lieu_dat_tho ("importJobId", "dedupKey", payload)
      VALUES (
        job,
        md5(concat_ws('|', 'MANUAL', s."enrollmentId", s."startedAt", s."endedAt", s."distanceMeters", s."durationSeconds")),
        jsonb_strip_nulls(jsonb_build_object(
          'enrollmentId', s."enrollmentId",
          'teacherId', tid,
          'vehicleId', s."vehicleId",
          'startedAt', public.iso(s."startedAt"),
          'endedAt', public.iso(s."endedAt"),
          'distanceMeters', s."distanceMeters",
          'durationSeconds', s."durationSeconds",
          'nightSeconds', s."nightSeconds",
          'note', v_note,
          'enteredById', me,
          'origin', 'Giáo viên nhập tay'
        ))
      )
      RETURNING id INTO s."rawRecordId";
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Phiên DAT này đã được nhập trước đó', '23505');
  END;

  BEGIN
    INSERT INTO public.phien_chay_dat (
      "rawRecordId", source, "enrollmentId", "teacherId", "vehicleId",
      "startedAt", "endedAt", "distanceMeters", "durationSeconds", "nightSeconds",
      verification, "verifiedById", "verifiedAt"
    )
      VALUES (
        s."rawRecordId", 'MANUAL', s."enrollmentId", tid, s."vehicleId",
        s."startedAt", s."endedAt", s."distanceMeters", s."durationSeconds", s."nightSeconds",
        'VERIFIED', me, now()
      )
      RETURNING * INTO s;
  EXCEPTION
    WHEN exclusion_violation THEN
      PERFORM public.loi('Trùng khoảng giờ với một phiên DAT đã xác minh của học viên này', '23P01');
    WHEN foreign_key_violation THEN
      PERFORM public.loi('Không tìm thấy ghi danh hoặc xe này');
  END;

  PERFORM public.ghi_nhat_ky(
    'TEACHER_CREATE_DAT_MANUAL',
    'DatSession',
    s.id::text,
    jsonb_strip_nulls(jsonb_build_object(
      'enrollmentId', s."enrollmentId",
      'teacherId', tid,
      'vehicleId', s."vehicleId",
      'distanceMeters', s."distanceMeters",
      'durationSeconds', s."durationSeconds",
      'nightSeconds', s."nightSeconds",
      'note', v_note
    ))
  );

  RETURN jsonb_build_object(
    'id', s.id,
    'source', s.source,
    'verification', s.verification,
    'enrollmentId', s."enrollmentId",
    'teacherId', s."teacherId",
    'vehicleId', s."vehicleId",
    'startedAt', public.iso(s."startedAt"),
    'endedAt', public.iso(s."endedAt"),
    'distanceMeters', s."distanceMeters",
    'durationSeconds', s."durationSeconds",
    'nightSeconds', s."nightSeconds",
    'verifiedById', s."verifiedById",
    'verifiedAt', public.iso(s."verifiedAt"),
    'createdAt', public.iso(s."createdAt"),
    'updatedAt', public.iso(s."updatedAt")
  );
END $function$;

CREATE OR REPLACE FUNCTION public.ten_nguoi_dung(p_id integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('name', name) FROM public.nguoi_dung WHERE id = p_id
$function$;

CREATE OR REPLACE FUNCTION public.th_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE role text := public.auth_role(); kq jsonb;
BEGIN
  IF role = 'STUDENT' THEN PERFORM public.yeu_cau_da_kich_hoat(); ELSE PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER'); END IF;
  SELECT jsonb_agg(CASE WHEN role = 'STUDENT' AND (x.j->'session'->>'visibleToStudent') = 'false'
      THEN jsonb_set(x.j, '{session}', (x.j->'session') || '{"comment":null,"evaluations":[]}') ELSE x.j END ORDER BY x.t DESC)
  INTO kq FROM (
    SELECT public.json_lich_thuc_hanh(l) j, l."startsAt" t FROM public.lich_thuc_hanh l JOIN public.ghi_danh e ON e.id = l."enrollmentId"
    WHERE public.trong_pham_vi(e) AND (role <> 'TEACHER' OR l."teacherId" = public.auth_teacher_id())
    ORDER BY l."startsAt" DESC LIMIT 500) x;
  RETURN coalesce(kq, '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.th_ghi_nhan(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE l public.lich_thuc_hanh := public.lich_cua_giao_vien(p_id); s public.buoi_thuc_hanh;
  bd timestamp := (p->>'startedAt')::timestamptz AT TIME ZONE 'UTC'; kt timestamp := (p->>'endedAt')::timestamptz AT TIME ZONE 'UTC';
  dg jsonb := coalesce(p->'evaluations', '[]');
BEGIN
  IF l.status <> 'CONFIRMED' THEN PERFORM public.loi('Phải xác nhận lịch trước khi ghi nhận buổi học', '23505'); END IF;
  IF p->>'attendance' = 'PRESENT' AND (bd IS NULL OR kt IS NULL) THEN PERFORM public.loi('Có mặt thì phải nhập giờ bắt đầu và kết thúc'); END IF;
  IF kt <= bd THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF jsonb_array_length(dg) > 30 OR length(p->>'content') > 2000 OR length(p->>'comment') > 2000 THEN PERFORM public.loi('Nội dung quá dài'); END IF;
  IF (SELECT count(*) <> count(DISTINCT x->>'skill') FROM jsonb_array_elements(dg) x) THEN PERFORM public.loi('Mỗi kỹ năng chỉ nhận xét một lần'); END IF;
  BEGIN
    INSERT INTO public.buoi_thuc_hanh ("scheduleId", "vehicleId", attendance, "startedAt", "endedAt", content, comment, "recordedById")
      VALUES (p_id, (p->>'vehicleId')::int, (p->>'attendance')::public."Attendance", bd, kt, p->>'content', p->>'comment', public.auth_user_id()) RETURNING * INTO s;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Buổi này đã được ghi nhận', '23505');
    WHEN foreign_key_violation THEN PERFORM public.loi('Xe hoặc dữ liệu liên quan không tồn tại');
  END;
  INSERT INTO public.danh_gia_thuc_hanh ("sessionId", skill, result, comment)
    SELECT s.id, x->>'skill', (x->>'result')::public."SkillResult", x->>'comment' FROM jsonb_array_elements(dg) x;
  PERFORM public.ghi_nhat_ky('RECORD_PRACTICE_SESSION', 'PracticeSession', s.id::text,
    jsonb_build_object('source', 'MANUAL', 'scheduleId', p_id, 'enrollmentId', l."enrollmentId", 'attendance', s.attendance, 'minutes', round(extract(epoch FROM kt - bd) / 60)));
  RETURN public.json_buoi_thuc_hanh(s) || '{"source":"MANUAL"}';
END $function$;

CREATE OR REPLACE FUNCTION public.th_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); l public.lich_thuc_hanh; huy boolean := coalesce(p->>'status' = 'CANCELLED', false);
  doi boolean := p ?| array['vehicleId', 'startsAt', 'endsAt'];
BEGIN
  IF length(p->>'content') > 1000 THEN PERFORM public.loi('Nội dung tối đa 1000 ký tự'); END IF;
  IF p_id IS NULL THEN
    l."enrollmentId" := (p->>'enrollmentId')::int;
    PERFORM 1 FROM public.ghi_danh WHERE id = l."enrollmentId";
    IF NOT FOUND THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
    PERFORM 1 FROM public.ghi_danh WHERE id = l."enrollmentId" AND status = 'STUDYING';
    IF NOT FOUND THEN PERFORM public.loi('Học viên không còn ở trạng thái đang học'); END IF;
    SELECT "teacherId" INTO l."teacherId" FROM public.phan_cong_giao_vien WHERE "enrollmentId" = l."enrollmentId" AND "endedAt" IS NULL;
    IF l."teacherId" IS NULL THEN PERFORM public.loi('Học viên chưa có giáo viên phụ trách'); END IF;
    IF NOT public.ho_so_da_kich_hoat((SELECT "registrationId" FROM public.ghi_danh WHERE id = l."enrollmentId")) THEN
      PERFORM public.loi('Học viên chưa đóng đủ học phí đợt 1, chưa xếp lịch thực hành được'); END IF;
    l."vehicleId" := (p->>'vehicleId')::int;
    l."startsAt" := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
    l."endsAt" := (p->>'endsAt')::timestamptz AT TIME ZONE 'UTC';
    PERFORM public.kiem_lich_thuc_hanh(l);
    INSERT INTO public.lich_thuc_hanh ("enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, "createdById")
      VALUES (l."enrollmentId", l."teacherId", l."vehicleId", l."startsAt", l."endsAt", p->>'content', me) RETURNING * INTO l;
    PERFORM public.ghi_nhat_ky('CREATE_PRACTICE_SCHEDULE', 'PracticeSchedule', l.id::text, p);
    RETURN public.json_lich_thuc_hanh(l) || jsonb_build_object('teacherBusyWarnings', public.giao_vien_ban(l."teacherId", l."startsAt", l."endsAt"));
  END IF;
  SELECT * INTO l FROM public.lich_thuc_hanh WHERE id = p_id FOR UPDATE;
  IF l.id IS NULL THEN PERFORM public.loi('Không có lịch này', 'P0002'); END IF;
  IF l.status = 'CANCELLED' THEN PERFORM public.loi('Lịch đã hủy', '23505'); END IF;
  IF EXISTS (SELECT 1 FROM public.buoi_thuc_hanh WHERE "scheduleId" = p_id) THEN PERFORM public.loi('Lịch đã ghi nhận buổi học, không sửa được', '23505'); END IF;
  IF p ? 'vehicleId' THEN l."vehicleId" := (p->>'vehicleId')::int; END IF;
  l."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', l."startsAt");
  l."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', l."endsAt");
  IF p ? 'content' THEN l.content := p->>'content'; END IF;
  IF huy THEN l.status := 'CANCELLED';
  ELSIF doi THEN
    PERFORM public.kiem_lich_thuc_hanh(l);
    l.status := 'SCHEDULED'; l."confirmedAt" := NULL;
  END IF;
  UPDATE public.lich_thuc_hanh SET "vehicleId" = l."vehicleId", "startsAt" = l."startsAt", "endsAt" = l."endsAt", content = l.content,
    status = l.status, "confirmedAt" = l."confirmedAt", "updatedAt" = now() WHERE id = p_id RETURNING * INTO l;
  PERFORM public.ghi_nhat_ky(CASE WHEN huy THEN 'CANCEL_PRACTICE_SCHEDULE' ELSE 'UPDATE_PRACTICE_SCHEDULE' END, 'PracticeSchedule', p_id::text, p);
  RETURN public.json_lich_thuc_hanh(l);
END $function$;

CREATE OR REPLACE FUNCTION public.th_xac_nhan(p_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE l public.lich_thuc_hanh := public.lich_cua_giao_vien(p_id);
BEGIN
  IF l.status <> 'SCHEDULED' THEN PERFORM public.loi('Lịch đã xác nhận hoặc đã hủy', '23505'); END IF;
  UPDATE public.lich_thuc_hanh SET status = 'CONFIRMED', "confirmedAt" = now(), "updatedAt" = now() WHERE id = p_id;
  PERFORM public.ghi_nhat_ky('CONFIRM_PRACTICE_SCHEDULE', 'PracticeSchedule', p_id::text);
  RETURN jsonb_build_object('id', p_id, 'status', 'CONFIRMED');
END $function$;

CREATE OR REPLACE FUNCTION public.thanh_toan_bien_nhan(p_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p record;
BEGIN
  SELECT * INTO p FROM public.giao_dich_thanh_toan WHERE id = p_id AND status = 'PAID';
  IF NOT FOUND OR NOT public.thanh_toan_duoc_xem(p."registrationId") THEN
    RAISE EXCEPTION '%', CASE WHEN public.auth_role() = 'STUDENT' THEN 'Không có quyền' ELSE 'Không có biên nhận này' END USING ERRCODE = CASE WHEN public.auth_role() = 'STUDENT' THEN '42501' ELSE 'P0002' END;
  END IF;
  RETURN jsonb_build_object('number', 'BN-' || p."orderCode", 'center', (SELECT coalesce(jsonb_object_agg(key, value), '{}') FROM public.cau_hinh_he_thong WHERE key IN ('center_name', 'address', 'hotline')),
    'id', p.id, 'orderCode', p."orderCode", 'installment', p.installment, 'amount', p.amount, 'channel', p.channel, 'status', p.status, 'checkoutUrl', p."checkoutUrl", 'createdAt', public.iso(p."createdAt"), 'paidAt', public.iso(p."paidAt"),
    'recordedBy', (SELECT jsonb_build_object('name', u.name) FROM public.nguoi_dung u WHERE u.id = p."recordedById"), 'transactionRef', p."transactionRef",
    'registration', (SELECT jsonb_build_object('code', r.code, 'fullName', r."fullName", 'course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission)) FROM public.ho_so_dang_ky r JOIN public.khoa_hoc c ON c.id = r."courseId" WHERE r.id = p."registrationId"));
END $function$;

CREATE OR REPLACE FUNCTION public.thanh_toan_cong_no()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(public.thanh_toan_tom_tat(x.id) ORDER BY x."createdAt" DESC) FROM (SELECT id, "createdAt" FROM public.ho_so_dang_ky WHERE status NOT IN ('CANCELLED', 'REJECTED') ORDER BY "createdAt" DESC LIMIT 500) x), '[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.thanh_toan_cua_toi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'STUDENT' THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(public.thanh_toan_tom_tat(r.id) ORDER BY r."createdAt" DESC) FROM public.ho_so_dang_ky r WHERE public.la_hoc_vien_cua(r.id)), '[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.thanh_toan_danh_sach(p_channel text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE rows jsonb;
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT coalesce(jsonb_agg(j ORDER BY ca DESC), '[]'::jsonb) INTO rows FROM (
    SELECT p."createdAt" ca, jsonb_build_object('id', p.id, 'orderCode', p."orderCode", 'installment', p.installment, 'amount', p.amount, 'channel', p.channel, 'status', p.status, 'checkoutUrl', p."checkoutUrl",
        'createdAt', public.iso(p."createdAt"), 'paidAt', public.iso(p."paidAt"), 'recordedBy', (SELECT jsonb_build_object('name', u.name) FROM public.nguoi_dung u WHERE u.id = p."recordedById"),
        'transactionRef', p."transactionRef", 'registration', (SELECT jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName") FROM public.ho_so_dang_ky r WHERE r.id = p."registrationId")) j
      FROM public.giao_dich_thanh_toan p
     WHERE (p_channel IS NULL OR p.channel::text = p_channel) AND (p_status IS NULL OR p.status::text = p_status)
       AND (p_from IS NULL OR p."createdAt" >= (p_from::timestamp - interval '7 hours')) AND (p_to IS NULL OR p."createdAt" <= (p_to::timestamp + interval '1 day' - interval '7 hours' - interval '1 millisecond'))
     ORDER BY p."createdAt" DESC LIMIT 500) s;
  RETURN jsonb_build_object('rows', rows, 'totals', jsonb_build_object(
    'payos', coalesce((SELECT sum((x ->> 'amount')::int) FROM jsonb_array_elements(rows) x WHERE x ->> 'status' = 'PAID' AND x ->> 'channel' = 'PAYOS'), 0),
    'cash', coalesce((SELECT sum((x ->> 'amount')::int) FROM jsonb_array_elements(rows) x WHERE x ->> 'status' = 'PAID' AND x ->> 'channel' = 'CASH'), 0)));
END $function$;

CREATE OR REPLACE FUNCTION public.thanh_toan_goi_phi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'licenseClassCode', c."licenseClassCode", 'transmission', c.transmission, 'tuition', c.tuition,
     'installments', coalesce((SELECT jsonb_agg(jsonb_build_object('order', f."order", 'amount', f.amount, 'dueNote', f."dueNote") ORDER BY f."order") FROM public.dot_dong_hoc_phi f WHERE f."courseId" = c.id), '[]'::jsonb)) ORDER BY c."licenseClassCode", c.transmission) FROM public.khoa_hoc c), '[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.thanh_toan_ho_so(p_reg integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.ho_so_dang_ky WHERE id = p_reg) THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  RETURN public.thanh_toan_tom_tat(p_reg);
END $function$;

CREATE OR REPLACE FUNCTION public.thanh_toan_ke_hoach(p_reg integer)
 RETURNS integer[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE WHEN cardinality(r."feeSchedule") > 0 THEN r."feeSchedule"
              ELSE coalesce((SELECT array_agg(f.amount ORDER BY f."order") FROM public.dot_dong_hoc_phi f WHERE f."courseId" = r."courseId"), '{}') END
  FROM public.ho_so_dang_ky r WHERE r.id = p_reg
$function$;

CREATE OR REPLACE FUNCTION public.thanh_toan_tom_tat(p_reg integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r record; plan int[]; v_paid int; v_total int; v_rest int; items jsonb := '[]'; i int; v_amt int; v_pa int; v_due text; v_first_paid boolean; v_all_unpaid boolean := true;
BEGIN
  SELECT g.id, g.code, g."fullName", g.phone, g.status, c."licenseClassCode", c.transmission, g."courseId" INTO r FROM public.ho_so_dang_ky g JOIN public.khoa_hoc c ON c.id = g."courseId" WHERE g.id = p_reg;
  plan := public.thanh_toan_ke_hoach(p_reg);
  SELECT coalesce(sum(amount), 0) INTO v_paid FROM public.giao_dich_thanh_toan WHERE "registrationId" = p_reg AND status = 'PAID';
  v_total := coalesce((SELECT sum(x) FROM unnest(plan) x), 0); v_rest := v_paid;
  FOR i IN 1 .. coalesce(cardinality(plan), 0) LOOP
    v_amt := plan[i]; v_pa := least(v_rest, v_amt); v_rest := v_rest - v_pa;
    SELECT f."dueNote" INTO v_due FROM public.dot_dong_hoc_phi f WHERE f."courseId" = r."courseId" AND f."order" = i;
    items := items || jsonb_build_array(jsonb_build_object('installment', i, 'amount', v_amt, 'paidAmount', v_pa, 'paid', v_pa >= v_amt, 'dueNote', v_due));
    IF v_pa > 0 THEN v_all_unpaid := false; END IF;
  END LOOP;
  v_first_paid := cardinality(plan) = 0 OR (items -> 0 ->> 'paid')::boolean;
  RETURN jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName", 'phone', r.phone, 'status', r.status,
    'course', jsonb_build_object('licenseClassCode', r."licenseClassCode", 'transmission', r.transmission),
    'total', v_total, 'paid', v_paid, 'debt', greatest(0, v_total - v_paid), 'overpaid', greatest(0, v_paid - v_total), 'items', items,
    'activated', v_first_paid, 'canPayFull', jsonb_array_length(items) > 0 AND v_all_unpaid,
    'payments', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'orderCode', p."orderCode", 'installment', p.installment, 'amount', p.amount, 'channel', p.channel, 'status', p.status,
        'checkoutUrl', p."checkoutUrl", 'createdAt', public.iso(p."createdAt"), 'paidAt', public.iso(p."paidAt"),
        'recordedBy', (SELECT jsonb_build_object('name', u.name) FROM public.nguoi_dung u WHERE u.id = p."recordedById")) ORDER BY p."createdAt" DESC, p.id DESC)
        FROM public.giao_dich_thanh_toan p WHERE p."registrationId" = p_reg), '[]'::jsonb));
END $function$;

CREATE OR REPLACE FUNCTION public.thanh_toan_trang_thai(p_order integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p record;
BEGIN
  SELECT "registrationId", "orderCode", installment, amount, channel, status, "paidAt" INTO p FROM public.giao_dich_thanh_toan WHERE "orderCode" = p_order;
  IF NOT FOUND OR NOT public.thanh_toan_duoc_xem(p."registrationId") THEN
    RAISE EXCEPTION '%', CASE WHEN public.auth_role() = 'STUDENT' THEN 'Không có quyền' ELSE 'Không tìm thấy' END USING ERRCODE = CASE WHEN public.auth_role() = 'STUDENT' THEN '42501' ELSE 'P0002' END;
  END IF;
  RETURN jsonb_build_object('orderCode', p."orderCode", 'installment', p.installment, 'amount', p.amount, 'channel', p.channel, 'status', p.status, 'paidAt', public.iso(p."paidAt"));
END $function$;

CREATE OR REPLACE FUNCTION public.thi_cau_hinh_hien_hanh(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE j jsonb;
BEGIN
  SELECT jsonb_build_object('id', id, 'licenseClassCode', "licenseClassCode", 'effectiveFrom', to_char("effectiveFrom", 'YYYY-MM-DD"T00:00:00.000Z"'),
           'questionCount', "questionCount", 'criticalCount', "criticalCount", 'durationMinutes', "durationMinutes", 'passScore', "passScore") INTO j
    FROM public.cau_hinh_de_thi WHERE "licenseClassCode" = p_code AND "effectiveFrom" <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date ORDER BY "effectiveFrom" DESC LIMIT 1;
  IF j IS NULL THEN RAISE EXCEPTION 'Hạng % chưa có cấu hình đề thi đang hiệu lực', p_code USING ERRCODE = '23505'; END IF;
  RETURN j;
END $function$;

CREATE OR REPLACE FUNCTION public.thi_cau_hoi_lam_bai(p_ids integer[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', q.id,
        'content', q.content,
        'imageUrl', q."imageUrl",
        'isCritical', q."isCritical",
        'answers', (
          SELECT coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content) ORDER BY a."order"), '[]'::jsonb)
          FROM public.dap_an a WHERE a."questionId" = q.id
        )
      ) ORDER BY t.o
    ),
    '[]'::jsonb
  )
  FROM unnest(p_ids) WITH ORDINALITY t(id, o)
  JOIN public.cau_hoi q ON q.id = t.id
$function$;

CREATE OR REPLACE FUNCTION public.thi_dong_luot(a luot_thi_thu)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('id', a.id, 'startedAt', public.iso(a."startedAt"), 'submittedAt', public.iso(a."submittedAt"), 'correctCount', a."correctCount", 'failedCritical', a."failedCritical", 'passed', a.passed,
    'paper', (SELECT jsonb_build_object('number', p.number) FROM public.bo_de_thi p WHERE p.id = a."paperId"),
    'examConfig', (SELECT jsonb_build_object('licenseClassCode', c."licenseClassCode", 'questionCount', c."questionCount", 'passScore', c."passScore", 'durationMinutes', c."durationMinutes") FROM public.cau_hinh_de_thi c WHERE c.id = a."examConfigId"))
$function$;

CREATE OR REPLACE FUNCTION public.thi_lich_su()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN jsonb_build_object(
    'enrollments', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'licenseClassCode', c."licenseClassCode") ORDER BY e.id DESC)
        FROM public.ghi_danh e JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" JOIN public.ho_so_dang_ky r ON r.id = e."registrationId" JOIN public.khoa_hoc c ON c.id = r."courseId"
       WHERE s."userId" = u AND c."licenseClassCode" IN ('B', 'C1')), '[]'::jsonb),
    'attempts', coalesce((SELECT jsonb_agg(public.thi_dong_luot(a) ORDER BY a."startedAt" DESC) FROM public.luot_thi_thu a JOIN public.ghi_danh e ON e.id = a."enrollmentId" JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" WHERE s."userId" = u), '[]'::jsonb));
END $function$;

CREATE OR REPLACE FUNCTION public.thi_rut_cau_hoi(p_config jsonb, p_paper integer)
 RETURNS integer[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_ids int[]; v_crit int[]; v_norm int[]; n_crit int := (p_config ->> 'criticalCount')::int; n_norm int := (p_config ->> 'questionCount')::int - (p_config ->> 'criticalCount')::int;
BEGIN
  IF p_paper IS NOT NULL THEN
    SELECT array_agg(pq."questionId" ORDER BY pq."order") INTO v_ids FROM public.bo_de_thi p JOIN public.cau_hoi_bo_de pq ON pq."paperId" = p.id
     WHERE p.id = p_paper AND p."examConfigId" = (p_config ->> 'id')::int AND p."isActive";
    IF v_ids IS NULL THEN RAISE EXCEPTION 'Bộ đề này không còn dùng cho hạng đã chọn' USING ERRCODE = '23505'; END IF;
    RETURN v_ids;
  END IF;
  SELECT coalesce(array_agg(id), '{}') INTO v_crit FROM (SELECT q.id FROM public.cau_hoi q WHERE q."isActive" AND q."isCritical"
     AND EXISTS (SELECT 1 FROM public.cau_hoi_theo_hang l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_config ->> 'licenseClassCode') ORDER BY random() LIMIT n_crit) a;
  SELECT coalesce(array_agg(id), '{}') INTO v_norm FROM (SELECT q.id FROM public.cau_hoi q WHERE q."isActive" AND NOT q."isCritical"
     AND EXISTS (SELECT 1 FROM public.cau_hoi_theo_hang l WHERE l."questionId" = q.id AND l."licenseClassCode" = p_config ->> 'licenseClassCode') ORDER BY random() LIMIT n_norm) a;
  IF cardinality(v_crit) < n_crit OR cardinality(v_norm) < n_norm THEN RAISE EXCEPTION 'Kho câu hỏi chưa đủ câu (hoặc câu điểm liệt) để tạo đề' USING ERRCODE = '23505'; END IF;
  SELECT array_agg(x ORDER BY random()) INTO v_ids FROM unnest(v_crit || v_norm) x;
  RETURN v_ids;
END $function$;

CREATE OR REPLACE FUNCTION public.thi_tong_quan()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r jsonb := '[]'; h text; cfg jsonb;
BEGIN
  FOREACH h IN ARRAY ARRAY['B', 'C1'] LOOP
    BEGIN cfg := public.thi_cau_hinh_hien_hanh(h); EXCEPTION WHEN unique_violation THEN cfg := NULL; END;
    r := r || jsonb_build_array(jsonb_build_object('licenseClassCode', h, 'config', cfg,
      'papers', CASE WHEN cfg IS NULL THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'number', p.number) ORDER BY p.number)
                  FROM public.bo_de_thi p WHERE p."examConfigId" = (cfg ->> 'id')::int AND p."isActive"), '[]'::jsonb) END,
      'chapters', coalesce((SELECT jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'questionCount', m.n) ORDER BY m."order", m.id) FROM (
                  SELECT lm.id, lm.title, lm."order", count(*) n FROM public.hoc_phan lm JOIN public.cau_hoi q ON q."moduleId" = lm.id AND q."isActive"
                   WHERE EXISTS (SELECT 1 FROM public.cau_hoi_theo_hang l WHERE l."questionId" = q.id AND l."licenseClassCode" = h) GROUP BY lm.id) m), '[]'::jsonb),
      'questionCount', (SELECT count(*) FROM public.cau_hoi q WHERE q."isActive" AND EXISTS (SELECT 1 FROM public.cau_hoi_theo_hang l WHERE l."questionId" = q.id AND l."licenseClassCode" = h)),
      'criticalCount', (SELECT count(*) FROM public.cau_hoi q WHERE q."isActive" AND q."isCritical" AND EXISTS (SELECT 1 FROM public.cau_hoi_theo_hang l WHERE l."questionId" = q.id AND l."licenseClassCode" = h))));
  END LOOP;
  RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.thi_xem_lai(p_picked jsonb, p_pass integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH c AS (
    SELECT p.o, q.id, q.content, q."imageUrl", q."isCritical", q.explanation,
           (SELECT jsonb_agg(jsonb_build_object('id', a.id, 'content', a.content, 'isCorrect', a."isCorrect") ORDER BY a."order") FROM public.dap_an a WHERE a."questionId" = q.id) AS answers,
           CASE WHEN EXISTS (SELECT 1 FROM public.dap_an a WHERE a."questionId" = q.id AND a.id = (p.e ->> 'selectedAnswerId')::int) THEN (p.e ->> 'selectedAnswerId')::int END AS sel,
           (SELECT a.id FROM public.dap_an a WHERE a."questionId" = q.id AND a."isCorrect" LIMIT 1) AS dung
      FROM jsonb_array_elements(p_picked) WITH ORDINALITY p(e, o) JOIN public.cau_hoi q ON q.id = (p.e ->> 'questionId')::int),
  d AS (SELECT *, (sel IS NOT NULL AND sel = dung) AS ok FROM c)
  SELECT jsonb_build_object(
    'correctCount', count(*) FILTER (WHERE ok),
    'failedCritical', coalesce(bool_or("isCritical" AND NOT ok), false),
    'passed', count(*) FILTER (WHERE ok) >= p_pass AND NOT coalesce(bool_or("isCritical" AND NOT ok), false),
    'questions', coalesce(jsonb_agg(jsonb_build_object('id', id, 'content', content, 'imageUrl', "imageUrl", 'isCritical', "isCritical", 'explanation', explanation, 'answers', answers,
        'selectedAnswerId', sel, 'correctAnswerId', dung, 'isCorrect', ok) ORDER BY o), '[]'::jsonb))
  FROM d
$function$;

CREATE OR REPLACE FUNCTION public.thi_xem_luot(p_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat(); a public.luot_thi_thu; dur int; pass int; han timestamp; ans jsonb; xl jsonb;
BEGIN
  SELECT x.* INTO a FROM public.luot_thi_thu x JOIN public.ghi_danh e ON e.id = x."enrollmentId" JOIN public.ho_so_hoc_vien s ON s.id = e."studentId" WHERE x.id = p_id AND s."userId" = u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT "durationMinutes", "passScore" INTO dur, pass FROM public.cau_hinh_de_thi WHERE id = a."examConfigId";
  han := a."startedAt" + make_interval(mins => dur);
  SELECT jsonb_agg(jsonb_build_object('questionId', "questionId", 'selectedAnswerId', "selectedAnswerId", 'isCorrect', "isCorrect") ORDER BY "order") INTO ans FROM public.chi_tiet_bai_thi_thu WHERE "attemptId" = p_id;
  IF a."submittedAt" IS NULL THEN
    RETURN public.thi_dong_luot(a) || jsonb_build_object('deadline', public.iso(han), 'questions', public.thi_cau_hoi_lam_bai(ARRAY(SELECT (e ->> 'questionId')::int FROM jsonb_array_elements(ans) e)));
  END IF;
  xl := public.thi_xem_lai(ans, pass);
  RETURN public.thi_dong_luot(a) || jsonb_build_object('deadline', public.iso(han),
    'questions', (SELECT jsonb_agg(q || jsonb_build_object('isCorrect', coalesce((SELECT (e ->> 'isCorrect')::boolean FROM jsonb_array_elements(ans) e WHERE (e ->> 'questionId')::int = (q ->> 'id')::int), (q ->> 'isCorrect')::boolean))) FROM jsonb_array_elements(xl -> 'questions') q));
END $function$;

CREATE OR REPLACE FUNCTION public.thong_bao_cua_toi(notification_id integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.nguoi_nhan_thong_bao WHERE "notificationId" = notification_id AND "userId" = public.auth_user_id())
$function$;

CREATE OR REPLACE FUNCTION public.thu_quay(p_reg integer, p_option text, p_amount integer, p_method text, p_receipt text DEFAULT NULL::text, p_paid_date date DEFAULT NULL::date, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_status public."RegistrationStatus"; c record; v_paid_at timestamp; v_pay public.giao_dich_thanh_toan;
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF p_method NOT IN ('TIEN_MAT', 'CHUYEN_KHOAN') THEN RAISE EXCEPTION 'Phương thức không hợp lệ'; END IF;
  IF p_amount IS NOT NULL AND p_amount NOT BETWEEN 1000 AND 1000000000 THEN RAISE EXCEPTION 'Số tiền không hợp lệ'; END IF;
  v_paid_at := CASE WHEN p_paid_date IS NULL THEN now() AT TIME ZONE 'UTC' ELSE (p_paid_date::timestamp + interval '5 hours') END; -- 12:00 giờ Việt Nam
  IF v_paid_at > (now() AT TIME ZONE 'UTC') + interval '1 day' THEN RAISE EXCEPTION 'Ngày thu không hợp lệ'; END IF;
  -- Khóa dòng hồ sơ: hai người ghi cùng lúc thì lần sau thấy công nợ mới và bị từ chối nếu vượt
  SELECT status INTO v_status FROM public.ho_so_dang_ky WHERE id = p_reg FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  IF v_status IN ('CANCELLED', 'REJECTED') THEN RAISE EXCEPTION 'Hồ sơ đã hủy hoặc bị từ chối'; END IF;
  SELECT * INTO c FROM public.thanh_toan_tinh_tien(p_reg, coalesce(p_option, 'INSTALLMENT'), p_amount);
  INSERT INTO public.giao_dich_thanh_toan ("registrationId", installment, amount, channel, status, "paidAt", "recordedById", "transactionRef")
    VALUES (p_reg, c.o_installment, c.o_amount, 'CASH', 'PAID', v_paid_at, public.auth_user_id(), nullif(btrim(p_receipt), '')) RETURNING * INTO v_pay;
  PERFORM public.ghi_nhat_ky('RECORD_CASH_PAYMENT', 'Payment', v_pay.id::text, jsonb_build_object('registrationId', p_reg, 'installment', c.o_installment, 'amount', c.o_amount, 'method', p_method,
     'paidAt', public.iso(v_paid_at)) || CASE WHEN p_receipt IS NOT NULL THEN jsonb_build_object('receiptCode', p_receipt) ELSE '{}' END || CASE WHEN p_note IS NOT NULL THEN jsonb_build_object('note', p_note) ELSE '{}' END);
  RETURN jsonb_build_object('id', v_pay.id, 'orderCode', v_pay."orderCode", 'installment', v_pay.installment, 'amount', v_pay.amount, 'channel', v_pay.channel, 'status', v_pay.status,
    'checkoutUrl', v_pay."checkoutUrl", 'createdAt', public.iso(v_pay."createdAt"), 'paidAt', public.iso(v_pay."paidAt"), 'recordedBy', (SELECT jsonb_build_object('name', u.name) FROM public.nguoi_dung u WHERE u.id = v_pay."recordedById"));
END $function$;

CREATE OR REPLACE FUNCTION public.trong_pham_vi(e ghi_danh)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE public.auth_role()
    WHEN 'ADMIN' THEN true
    WHEN 'TEACHER' THEN public.la_giao_vien_cua(e.id)
    WHEN 'STUDENT' THEN EXISTS (SELECT 1 FROM public.ho_so_hoc_vien s WHERE s.id = e."studentId" AND s."userId" = public.auth_user_id())
    ELSE false END
$function$;

CREATE OR REPLACE FUNCTION public.tu_van_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'CONSULTANT');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'fullName', x."fullName", 'phone', x.phone, 'licenseClassCode', x."licenseClass", 'message', x.message, 'handled', x.handled, 'createdAt', public.iso(x."createdAt")) ORDER BY x.handled, x."createdAt" DESC)
    FROM (SELECT * FROM public.yeu_cau_tu_van ORDER BY handled, "createdAt" DESC LIMIT 100) x), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.tu_van_dat_xu_ly(p_id integer, p_handled boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'CONSULTANT');
  IF p_handled IS NULL THEN PERFORM public.loi('Thiếu trạng thái xử lý'); END IF;
  UPDATE public.yeu_cau_tu_van SET handled = p_handled WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có yêu cầu này', 'P0002'); END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.xe_danh_sach()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER');
  RETURN coalesce((SELECT jsonb_agg(public.json_xe(v) ORDER BY v."isActive" DESC, v.plate) FROM public.xe_tap_lai v), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.xe_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v public.xe_tap_lai;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF (p ? 'plate' OR p_id IS NULL) AND coalesce(p->>'plate', '') !~ '^[0-9]{2}[A-Z]{1,2}[0-9]?-[0-9]{3}(\.[0-9]{2}|[0-9])$' THEN PERFORM public.loi('Biển số dạng 51A-123.45, chữ in hoa'); END IF;
  IF (p ? 'licenseClassCode' OR p_id IS NULL) AND coalesce(p->>'licenseClassCode', '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  IF length(p->>'note') > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;
  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.xe_tap_lai (plate, "licenseClassCode", transmission, "isActive", note)
      VALUES (p->>'plate', p->>'licenseClassCode', (p->>'transmission')::public."Transmission", coalesce((p->>'isActive')::boolean, true), p->>'note') RETURNING * INTO v;
    ELSE
      UPDATE public.xe_tap_lai SET
        plate = coalesce(p->>'plate', plate), "licenseClassCode" = coalesce(p->>'licenseClassCode', "licenseClassCode"),
        transmission = coalesce((p->>'transmission')::public."Transmission", transmission), "isActive" = coalesce((p->>'isActive')::boolean, "isActive"),
        note = CASE WHEN p ? 'note' THEN p->>'note' ELSE note END, "updatedAt" = now()
      WHERE id = p_id RETURNING * INTO v;
      IF v.id IS NULL THEN PERFORM public.loi('Không có xe này', 'P0002'); END IF;
    END IF;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Biển số đã có', '23505');
  END;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_VEHICLE' ELSE 'UPDATE_VEHICLE' END, 'Vehicle', v.id::text, p);
  RETURN public.json_xe(v);
END $function$;

CREATE OR REPLACE FUNCTION public.xe_xoa(p_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  -- khóa ngoại là SET NULL nên phải tự chặn, không thì xóa xe làm mất dấu xe của lịch và phiên DAT
  IF EXISTS (SELECT 1 FROM public.lich_thuc_hanh WHERE "vehicleId" = p_id) OR EXISTS (SELECT 1 FROM public.buoi_thuc_hanh WHERE "vehicleId" = p_id)
    OR EXISTS (SELECT 1 FROM public.phien_chay_dat WHERE "vehicleId" = p_id) THEN
    PERFORM public.loi('Xe đã được dùng, hãy chuyển sang ngừng sử dụng', '23505');
  END IF;
  DELETE FROM public.xe_tap_lai WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có xe này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky('DELETE_VEHICLE', 'Vehicle', p_id::text);
END $function$;

CREATE OR REPLACE FUNCTION public.xem_cccd_ma_hoa(reg_id integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v text;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'ADMIN' THEN RAISE EXCEPTION 'Chỉ ADMIN được xem CCCD' USING ERRCODE = '42501'; END IF;
  SELECT "nationalId" INTO v FROM public.ho_so_dang_ky WHERE id = reg_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId") VALUES (public.auth_user_id(), 'VIEW_NATIONAL_ID', 'registrations', reg_id::text);
  RETURN v;
END $function$;

CREATE OR REPLACE FUNCTION public.xem_ngay_sinh(reg_id integer)
 RETURNS date
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT (public.auth_role() IN ('ADMIN', 'CONSULTANT') OR public.la_hoc_vien_cua(reg_id) OR public.la_giao_vien_cua_ho_so(reg_id)) THEN
    RAISE EXCEPTION 'Không có quyền xem ngày sinh' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT "birthDate" FROM public.ho_so_dang_ky WHERE id = reg_id);
END $function$;

CREATE OR REPLACE FUNCTION public.yeu_cau_gv_danh_sach(p_admin boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro(CASE WHEN p_admin THEN 'ADMIN' ELSE 'TEACHER' END);
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', q.id, 'type', q.type, 'status', q.status, 'content', q.content,
      'createdAt', public.iso(q."createdAt"), 'reviewedAt', public.iso(q."reviewedAt"), 'reviewNote', q."reviewNote",
      'enrollment', (SELECT jsonb_build_object('id', e.id,
         'student', (SELECT jsonb_build_object('user', public.ten_nguoi_dung(s."userId")) FROM public.ho_so_hoc_vien s WHERE s.id = e."studentId"),
         'registration', public.json_khoa_cua_ho_so(e."registrationId")) FROM public.ghi_danh e WHERE e.id = q."enrollmentId"),
      'requestedBy', public.ten_nguoi_dung(q."requestedById"), 'reviewedBy', public.ten_nguoi_dung(q."reviewedById"))
      ORDER BY CASE WHEN p_admin THEN q.status END, q."createdAt" DESC)
    FROM public.yeu_cau_giao_vien q WHERE p_admin OR q."requestedById" = me), '[]');
END $function$;

CREATE OR REPLACE FUNCTION public.yeu_cau_gv_duyet(p_id integer, p_approve boolean, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN');
BEGIN
  IF p_approve IS NULL THEN PERFORM public.loi('Thiếu quyết định duyệt'); END IF;
  UPDATE public.yeu_cau_giao_vien SET status = (CASE WHEN p_approve THEN 'APPROVED' ELSE 'REJECTED' END)::public."TeacherRequestStatus",
    "reviewedById" = me, "reviewedAt" = now(), "reviewNote" = nullif(btrim(p_note), ''), "updatedAt" = now() WHERE id = p_id AND status = 'PENDING';
  IF NOT FOUND THEN PERFORM public.loi('Yêu cầu không còn ở trạng thái chờ duyệt', '23505'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_approve THEN 'APPROVE_TEACHER_REQUEST' ELSE 'REJECT_TEACHER_REQUEST' END, 'TeacherRequest', p_id::text);
END $function$;

CREATE OR REPLACE FUNCTION public.yeu_cau_gv_tao(p_enrollment integer, p_type text, p_content text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE me int := public.yeu_cau_vai_tro('TEACHER'); moi int;
BEGIN
  IF NOT coalesce(public.la_giao_vien_cua(p_enrollment), false) THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  IF p_type IS NULL OR p_type NOT IN ('CHANGE_ASSIGNMENT', 'DATA_CORRECTION') THEN PERFORM public.loi('Loại yêu cầu không hợp lệ'); END IF;
  IF length(coalesce(btrim(p_content), '')) NOT BETWEEN 10 AND 1000 THEN PERFORM public.loi('Hãy mô tả yêu cầu từ 10 đến 1000 ký tự'); END IF;
  INSERT INTO public.yeu_cau_giao_vien ("enrollmentId", type, content, "requestedById") VALUES (p_enrollment, p_type::public."TeacherRequestType", btrim(p_content), me) RETURNING id INTO moi;
  PERFORM public.ghi_nhat_ky('TEACHER_REQUEST', 'TeacherRequest', moi::text, jsonb_build_object('enrollmentId', p_enrollment, 'type', p_type));
  RETURN jsonb_build_object('id', moi);
END $function$;

