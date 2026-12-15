-- Lệnh 2 (giai đoạn 3): hàm trợ giúp, quyền cột, view công khai và policy RLS cho 53 bảng public.
-- Mọi hàm đọc từ bảng users/enrollments... (không tin claim JWT cũ): khóa tài khoản có hiệu lực ngay lượt gọi kế tiếp.

-- ===== 1. Hàm trợ giúp (security definer, search_path rỗng) =====
CREATE FUNCTION public.auth_role() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT role::text FROM public.users WHERE "authId" = auth.uid() AND "isActive"
$$;

-- id số nguyên trong public.users của người đang đăng nhập (null nếu khách hoặc bị khóa)
CREATE FUNCTION public.auth_user_id() RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT id FROM public.users WHERE "authId" = auth.uid() AND "isActive"
$$;

-- BR27: đã thu (PAID, mọi kênh) >= Đợt 1 của hồ sơ chưa hủy/từ chối. Không cache.
CREATE FUNCTION public.ho_so_da_kich_hoat(reg_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.status NOT IN ('CANCELLED', 'REJECTED')
     AND coalesce((SELECT sum(p.amount) FROM public.payments p WHERE p."registrationId" = r.id AND p.status = 'PAID'), 0)
         >= coalesce(r."feeSchedule"[1], (SELECT f.amount FROM public.fee_installments f WHERE f."courseId" = r."courseId" ORDER BY f."order" LIMIT 1), 0)
  FROM public.registrations r WHERE r.id = reg_id
$$;

CREATE FUNCTION public.ghi_danh_da_kich_hoat(enrollment_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(bool_or(public.ho_so_da_kich_hoat(e."registrationId")), false) FROM public.enrollments e WHERE e.id = enrollment_id
$$;

-- Học viên (users.id) có ít nhất một hồ sơ đã đóng đủ Đợt 1
CREATE FUNCTION public.da_kich_hoat(user_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(bool_or(public.ho_so_da_kich_hoat(e."registrationId")), false)
  FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId" WHERE s."userId" = user_id
$$;

CREATE FUNCTION public.la_hoc_vien_cua(registration_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId"
                 WHERE e."registrationId" = registration_id AND s."userId" = public.auth_user_id())
$$;

CREATE FUNCTION public.la_chu_ghi_danh(enrollment_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId"
                 WHERE e.id = enrollment_id AND s."userId" = public.auth_user_id())
$$;

-- Học viên học tập: chủ ghi danh VÀ đã kích hoạt
CREATE FUNCTION public.hoc_vien_hoat_dong(enrollment_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.auth_role() = 'STUDENT' AND public.la_chu_ghi_danh(enrollment_id) AND public.ghi_danh_da_kich_hoat(enrollment_id)
$$;

-- Id hồ sơ giáo viên của người đang đăng nhập
CREATE FUNCTION public.auth_teacher_id() RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.id FROM public.teacher_profiles t WHERE t."userId" = public.auth_user_id()
$$;

-- Giáo viên đang phụ trách (phân công chưa kết thúc) VÀ học viên đã kích hoạt
CREATE FUNCTION public.la_giao_vien_cua(enrollment_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.auth_role() = 'TEACHER'
     AND EXISTS (SELECT 1 FROM public.teacher_assignments a WHERE a."enrollmentId" = enrollment_id AND a."endedAt" IS NULL AND a."teacherId" = public.auth_teacher_id())
     AND public.ghi_danh_da_kich_hoat(enrollment_id)
$$;

CREATE FUNCTION public.la_giao_vien_cua_ho_so(registration_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.enrollments e WHERE e."registrationId" = registration_id AND public.la_giao_vien_cua(e.id))
$$;

-- Giáo viên của học viên này (để học viên đã kích hoạt xem giáo viên mình)
CREATE FUNCTION public.la_giao_vien_cua_toi(teacher_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.teacher_assignments a WHERE a."teacherId" = teacher_id AND a."endedAt" IS NULL AND public.hoc_vien_hoat_dong(a."enrollmentId"))
$$;

-- Buổi thực hành -> ghi danh (cho policy của practice_sessions, practice_evaluations)
CREATE FUNCTION public.ghi_danh_cua_lich(schedule_id int) RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT "enrollmentId" FROM public.practice_schedules WHERE id = schedule_id
$$;
CREATE FUNCTION public.ghi_danh_cua_buoi(session_id int) RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s."enrollmentId" FROM public.practice_sessions p JOIN public.practice_schedules s ON s.id = p."scheduleId" WHERE p.id = session_id
$$;
CREATE FUNCTION public.ghi_danh_cua_luot_thi(attempt_id int) RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT "enrollmentId" FROM public.exam_attempts WHERE id = attempt_id
$$;
CREATE FUNCTION public.thong_bao_cua_toi(notification_id int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.notification_recipients WHERE "notificationId" = notification_id AND "userId" = public.auth_user_id())
$$;

-- Cờ để web chuyển học viên chưa kích hoạt về /student/payments (RLS chỉ trả rỗng)
CREATE FUNCTION public.trang_thai_kich_hoat() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN public.auth_role() = 'STUDENT' THEN public.da_kich_hoat(public.auth_user_id()) ELSE NULL END
$$;

-- ===== 2. Quyền: mặc định không ai có gì, rồi cấp lại cho authenticated (RLS quyết định theo dòng) =====
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
REVOKE EXECUTE ON FUNCTION public.custom_access_token_hook(jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.custom_access_token_hook(jsonb) TO supabase_auth_admin;
-- Hàm trigger không cần gọi từ API
REVOKE EXECUTE ON FUNCTION public.auth_dong_bo_nguoi_dung(), public.auth_dong_bo_khoa(), public.users_chuan_hoa_email() FROM authenticated;
-- Hàm chỉ dành cho Edge Function (service_role)
REVOKE EXECUTE ON FUNCTION public.tao_ho_so_nguoi_dung(uuid, text, text, public."Role"), public.thu_hoi_phien(uuid) FROM authenticated;

-- Quyền theo cột: bỏ cột nhạy cảm khỏi `authenticated` (đọc qua RPC có kiểm vai trò)
CREATE PROCEDURE pg_temp.chi_cap_cot(tbl regclass, cot_bo text[]) LANGUAGE plpgsql AS $$
DECLARE ds text;
BEGIN
  SELECT string_agg(format('%I', attname), ', ') INTO ds FROM pg_attribute
   WHERE attrelid = tbl AND attnum > 0 AND NOT attisdropped AND attname <> ALL (cot_bo);
  EXECUTE format('REVOKE SELECT, INSERT, UPDATE ON %s FROM authenticated', tbl);
  EXECUTE format('GRANT SELECT (%s), INSERT (%s), UPDATE (%s) ON %s TO authenticated', ds, ds, ds, tbl);
END $$;
CALL pg_temp.chi_cap_cot('public.registrations', ARRAY['nationalId', 'nationalIdHash', 'birthDate']); -- CCCD mã hóa, hash, ngày sinh
CALL pg_temp.chi_cap_cot('public.users', ARRAY['passwordHash']);
CALL pg_temp.chi_cap_cot('public.payments', ARRAY['webhookData']);
-- Thông báo: người nhận chỉ đánh dấu đã đọc
REVOKE UPDATE ON public.notification_recipients FROM authenticated;
GRANT UPDATE ("readAt") ON public.notification_recipients TO authenticated;
-- Nhật ký và dữ liệu gốc chỉ thêm, không sửa (đã có trigger); bỏ luôn quyền ở tầng cấp phép
REVOKE UPDATE, DELETE ON public.audit_logs, public.dat_raw_records, public.dat_adjustment_logs FROM authenticated;
REVOKE INSERT ON public.audit_logs FROM authenticated; -- chỉ hàm security definer ghi

-- ===== 3. View công khai cho anon (chạy bằng quyền chủ view, chỉ lộ cột và dòng công khai) =====
CREATE VIEW public.cong_khai_license_classes AS SELECT * FROM public.license_classes;
CREATE VIEW public.cong_khai_courses AS SELECT id, "licenseClassCode", transmission, tuition, description FROM public.courses;
CREATE VIEW public.cong_khai_fee_installments AS SELECT id, "courseId", "order", amount, "dueNote" FROM public.fee_installments;
CREATE VIEW public.cong_khai_dat_requirements AS SELECT "licenseClassCode", transmission, "minKm", "minHours", "requiresNight" FROM public.dat_requirements;
CREATE VIEW public.cong_khai_intakes AS SELECT id, "licenseClassCode", "startDate" FROM public.intakes WHERE status = 'OPEN' AND "startDate" >= current_date;
CREATE VIEW public.cong_khai_categories AS SELECT id, slug, name FROM public.categories;
CREATE VIEW public.cong_khai_posts AS SELECT id, slug, title, summary, content, "imageUrl", "categoryId", "publishedAt" FROM public.posts WHERE "publishedAt" IS NOT NULL AND "publishedAt" <= now();
CREATE VIEW public.cong_khai_faqs AS SELECT id, "group", question, answer, "order" FROM public.faqs;
CREATE VIEW public.cong_khai_settings AS SELECT key, value FROM public.settings
  WHERE key IN ('center_name','address','hotline','working_hours','teacher','intake_schedule','duration','extra_practice_fee','legal_updated_at','email','zalo','facebook','logo_url');
GRANT SELECT ON public.cong_khai_license_classes, public.cong_khai_courses, public.cong_khai_fee_installments, public.cong_khai_dat_requirements,
  public.cong_khai_intakes, public.cong_khai_categories, public.cong_khai_posts, public.cong_khai_faqs, public.cong_khai_settings TO anon, authenticated;
REVOKE ALL ON public.profiles FROM authenticated;
GRANT SELECT ON public.profiles TO authenticated; -- view chỉ đọc (security_invoker: vẫn theo RLS của users)

-- ===== 4. Policy. Mẫu: ADMIN toàn quyền mọi bảng; các vai trò khác theo ma trận V2 + BR24 + BR27 =====
-- (select auth_role()) bọc trong select để Postgres tính một lần mỗi câu lệnh
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('audit_logs', 'dat_raw_records', 'dat_adjustment_logs', 'reminder_logs') LOOP
    EXECUTE format('CREATE POLICY admin_all ON public.%I FOR ALL TO authenticated USING ((select public.auth_role()) = ''ADMIN'') WITH CHECK ((select public.auth_role()) = ''ADMIN'')', t);
  END LOOP;
  -- bảng chỉ thêm: ADMIN đọc và thêm
  FOR t IN SELECT unnest(ARRAY['audit_logs', 'reminder_logs']) LOOP
    EXECUTE format('CREATE POLICY admin_doc ON public.%I FOR SELECT TO authenticated USING ((select public.auth_role()) = ''ADMIN'')', t);
  END LOOP;
  FOR t IN SELECT unnest(ARRAY['dat_raw_records', 'dat_adjustment_logs']) LOOP
    EXECUTE format('CREATE POLICY admin_doc ON public.%I FOR SELECT TO authenticated USING ((select public.auth_role()) = ''ADMIN'')', t);
    EXECUTE format('CREATE POLICY admin_them ON public.%I FOR INSERT TO authenticated WITH CHECK ((select public.auth_role()) = ''ADMIN'')', t);
  END LOOP;
END $$;

-- Dữ liệu tham chiếu: mọi người đã đăng nhập đọc (không có dữ liệu cá nhân)
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT unnest(ARRAY['license_classes', 'courses', 'fee_installments', 'dat_requirements', 'intakes', 'categories', 'faqs', 'exam_configs']) LOOP
    EXECUTE format('CREATE POLICY doc_chung ON public.%I FOR SELECT TO authenticated USING ((select public.auth_role()) IS NOT NULL)', t);
  END LOOP;
END $$;
CREATE POLICY doc_da_dang ON public.posts FOR SELECT TO authenticated USING ((select public.auth_role()) IS NOT NULL AND "publishedAt" IS NOT NULL AND "publishedAt" <= now());
CREATE POLICY consultant_cms ON public.posts FOR ALL TO authenticated USING ((select public.auth_role()) = 'CONSULTANT') WITH CHECK ((select public.auth_role()) = 'CONSULTANT'); -- V2: "theo quyền nếu được cấp"
CREATE POLICY consultant_cms ON public.faqs FOR ALL TO authenticated USING ((select public.auth_role()) = 'CONSULTANT') WITH CHECK ((select public.auth_role()) = 'CONSULTANT');
CREATE POLICY consultant_cms ON public.categories FOR ALL TO authenticated USING ((select public.auth_role()) = 'CONSULTANT') WITH CHECK ((select public.auth_role()) = 'CONSULTANT');
-- settings: chỉ ADMIN đọc bảng gốc; người khác dùng view công khai

-- Lớp, lịch lý thuyết
CREATE POLICY nhan_vien_doc ON public.classes FOR SELECT TO authenticated USING ((select public.auth_role()) IN ('CONSULTANT', 'ACCOUNTANT'));
CREATE POLICY hoc_vien_doc ON public.classes FOR SELECT TO authenticated USING (
  (select public.auth_role()) = 'STUDENT' AND EXISTS (SELECT 1 FROM public.enrollments e WHERE e."classId" = classes.id AND public.hoc_vien_hoat_dong(e.id)));
CREATE POLICY giao_vien_doc ON public.classes FOR SELECT TO authenticated USING (
  (select public.auth_role()) = 'TEACHER' AND EXISTS (SELECT 1 FROM public.enrollments e WHERE e."classId" = classes.id AND public.la_giao_vien_cua(e.id)));
CREATE POLICY giao_vien_doc ON public.theory_schedules FOR SELECT TO authenticated USING ((select public.auth_role()) = 'TEACHER' AND "teacherId" = (select public.auth_teacher_id()));
CREATE POLICY hoc_vien_doc ON public.theory_schedules FOR SELECT TO authenticated USING (
  (select public.auth_role()) = 'STUDENT' AND EXISTS (SELECT 1 FROM public.enrollments e WHERE e."classId" = theory_schedules."classId" AND public.hoc_vien_hoat_dong(e.id)));

-- Học liệu: học viên đã kích hoạt học nội dung đã xuất bản; giáo viên theo dõi
CREATE POLICY giao_vien_doc ON public.learning_modules FOR SELECT TO authenticated USING ((select public.auth_role()) = 'TEACHER');
CREATE POLICY giao_vien_doc ON public.lessons FOR SELECT TO authenticated USING ((select public.auth_role()) = 'TEACHER');
CREATE POLICY giao_vien_doc ON public.learning_resources FOR SELECT TO authenticated USING ((select public.auth_role()) = 'TEACHER');
CREATE POLICY hoc_vien_doc ON public.learning_modules FOR SELECT TO authenticated USING ((select public.auth_role()) = 'STUDENT' AND "isPublished" AND public.da_kich_hoat((select public.auth_user_id())));
CREATE POLICY hoc_vien_doc ON public.lessons FOR SELECT TO authenticated USING ((select public.auth_role()) = 'STUDENT' AND "isPublished" AND public.da_kich_hoat((select public.auth_user_id())));
CREATE POLICY hoc_vien_doc ON public.learning_resources FOR SELECT TO authenticated USING (
  (select public.auth_role()) = 'STUDENT' AND public.da_kich_hoat((select public.auth_user_id()))
  AND EXISTS (SELECT 1 FROM public.lessons l WHERE l.id = learning_resources."lessonId" AND l."isPublished"));
-- Câu hỏi, đáp án, đề: chỉ ADMIN đọc trực tiếp. Học viên luyện/thi qua RPC chấm ở server (giai đoạn 5), không nhận cờ isCorrect

-- Tiến độ học
CREATE POLICY hoc_vien_xem ON public.student_lesson_progress FOR SELECT TO authenticated USING (public.hoc_vien_hoat_dong("enrollmentId"));
CREATE POLICY hoc_vien_them ON public.student_lesson_progress FOR INSERT TO authenticated WITH CHECK (public.hoc_vien_hoat_dong("enrollmentId"));
CREATE POLICY hoc_vien_sua ON public.student_lesson_progress FOR UPDATE TO authenticated USING (public.hoc_vien_hoat_dong("enrollmentId")) WITH CHECK (public.hoc_vien_hoat_dong("enrollmentId"));
CREATE POLICY giao_vien_doc ON public.student_lesson_progress FOR SELECT TO authenticated USING (public.la_giao_vien_cua("enrollmentId"));

-- Thi thử (ghi qua RPC ở giai đoạn 5)
CREATE POLICY hoc_vien_xem ON public.exam_attempts FOR SELECT TO authenticated USING (public.hoc_vien_hoat_dong("enrollmentId"));
CREATE POLICY giao_vien_doc ON public.exam_attempts FOR SELECT TO authenticated USING (public.la_giao_vien_cua("enrollmentId"));
CREATE POLICY hoc_vien_xem ON public.exam_attempt_answers FOR SELECT TO authenticated USING (public.hoc_vien_hoat_dong(public.ghi_danh_cua_luot_thi("attemptId")));
CREATE POLICY giao_vien_doc ON public.exam_attempt_answers FOR SELECT TO authenticated USING (public.la_giao_vien_cua(public.ghi_danh_cua_luot_thi("attemptId")));

-- Kỳ thi
CREATE POLICY doc_ky_thi ON public.exam_sessions FOR SELECT TO authenticated USING (
  (select public.auth_role()) IN ('TEACHER', 'ACCOUNTANT')
  OR ((select public.auth_role()) = 'STUDENT' AND public.da_kich_hoat((select public.auth_user_id()))));
CREATE POLICY hoc_vien_xem ON public.exam_registrations FOR SELECT TO authenticated USING (public.hoc_vien_hoat_dong("enrollmentId"));
CREATE POLICY giao_vien_doc ON public.exam_registrations FOR SELECT TO authenticated USING (public.la_giao_vien_cua("enrollmentId"));

-- Tài khoản và hồ sơ cá nhân
CREATE POLICY chinh_chu ON public.users FOR SELECT TO authenticated USING ("authId" = (select auth.uid()));
CREATE POLICY giao_vien_doc_hoc_vien ON public.users FOR SELECT TO authenticated USING (
  (select public.auth_role()) = 'TEACHER' AND EXISTS (SELECT 1 FROM public.student_profiles s JOIN public.enrollments e ON e."studentId" = s.id
    WHERE s."userId" = users.id AND public.la_giao_vien_cua(e.id)));
CREATE POLICY hoc_vien_doc_giao_vien ON public.users FOR SELECT TO authenticated USING (
  (select public.auth_role()) = 'STUDENT' AND EXISTS (SELECT 1 FROM public.teacher_profiles t WHERE t."userId" = users.id AND public.la_giao_vien_cua_toi(t.id)));
CREATE POLICY chinh_chu ON public.student_profiles FOR SELECT TO authenticated USING ("userId" = (select public.auth_user_id()));
CREATE POLICY giao_vien_doc ON public.student_profiles FOR SELECT TO authenticated USING (
  (select public.auth_role()) = 'TEACHER' AND EXISTS (SELECT 1 FROM public.enrollments e WHERE e."studentId" = student_profiles.id AND public.la_giao_vien_cua(e.id)));
CREATE POLICY chinh_chu ON public.teacher_profiles FOR SELECT TO authenticated USING ("userId" = (select public.auth_user_id()));
CREATE POLICY hoc_vien_doc ON public.teacher_profiles FOR SELECT TO authenticated USING (public.la_giao_vien_cua_toi(id));

-- Ghi danh và phân công
CREATE POLICY hoc_vien_xem ON public.enrollments FOR SELECT TO authenticated USING (public.hoc_vien_hoat_dong(id));
CREATE POLICY giao_vien_doc ON public.enrollments FOR SELECT TO authenticated USING (public.la_giao_vien_cua(id));
CREATE POLICY giao_vien_doc ON public.teacher_assignments FOR SELECT TO authenticated USING ((select public.auth_role()) = 'TEACHER' AND "teacherId" = (select public.auth_teacher_id()));
CREATE POLICY hoc_vien_doc ON public.teacher_assignments FOR SELECT TO authenticated USING (public.hoc_vien_hoat_dong("enrollmentId"));
CREATE POLICY giao_vien_toan_quyen ON public.teacher_availabilities FOR ALL TO authenticated
  USING ((select public.auth_role()) = 'TEACHER' AND "teacherId" = (select public.auth_teacher_id()))
  WITH CHECK ((select public.auth_role()) = 'TEACHER' AND "teacherId" = (select public.auth_teacher_id()));
CREATE POLICY hoc_vien_doc ON public.teacher_availabilities FOR SELECT TO authenticated USING (public.la_giao_vien_cua_toi("teacherId"));
CREATE POLICY giao_vien_xem ON public.teacher_requests FOR SELECT TO authenticated USING ((select public.auth_role()) = 'TEACHER' AND "requestedById" = (select public.auth_user_id()));
CREATE POLICY giao_vien_gui ON public.teacher_requests FOR INSERT TO authenticated WITH CHECK (
  "requestedById" = (select public.auth_user_id()) AND status = 'PENDING' AND public.la_giao_vien_cua("enrollmentId"));

-- Thực hành
CREATE POLICY hoc_vien_xem ON public.practice_schedules FOR SELECT TO authenticated USING (public.hoc_vien_hoat_dong("enrollmentId"));
CREATE POLICY giao_vien_doc ON public.practice_schedules FOR SELECT TO authenticated USING (public.la_giao_vien_cua("enrollmentId") AND "teacherId" = (select public.auth_teacher_id()));
CREATE POLICY hoc_vien_xem ON public.practice_sessions FOR SELECT TO authenticated USING ("visibleToStudent" AND public.hoc_vien_hoat_dong(public.ghi_danh_cua_lich("scheduleId")));
CREATE POLICY giao_vien_toan_quyen ON public.practice_sessions FOR ALL TO authenticated
  USING (public.la_giao_vien_cua(public.ghi_danh_cua_lich("scheduleId")))
  WITH CHECK (public.la_giao_vien_cua(public.ghi_danh_cua_lich("scheduleId")));
CREATE POLICY hoc_vien_xem ON public.practice_evaluations FOR SELECT TO authenticated USING (
  public.hoc_vien_hoat_dong(public.ghi_danh_cua_buoi("sessionId"))
  AND EXISTS (SELECT 1 FROM public.practice_sessions p WHERE p.id = practice_evaluations."sessionId" AND p."visibleToStudent"));
CREATE POLICY giao_vien_toan_quyen ON public.practice_evaluations FOR ALL TO authenticated
  USING (public.la_giao_vien_cua(public.ghi_danh_cua_buoi("sessionId")))
  WITH CHECK (public.la_giao_vien_cua(public.ghi_danh_cua_buoi("sessionId")));
CREATE POLICY hoc_vien_xem ON public.extra_practice_bookings FOR SELECT TO authenticated USING (public.hoc_vien_hoat_dong("enrollmentId"));
CREATE POLICY hoc_vien_dat ON public.extra_practice_bookings FOR INSERT TO authenticated WITH CHECK (public.hoc_vien_hoat_dong("enrollmentId") AND status = 'PENDING');
CREATE POLICY giao_vien_doc ON public.extra_practice_bookings FOR SELECT TO authenticated USING (public.la_giao_vien_cua("enrollmentId"));
CREATE POLICY hoc_vien_hoac_gv_doc ON public.vehicles FOR SELECT TO authenticated USING (
  (select public.auth_role()) = 'TEACHER' OR ((select public.auth_role()) = 'STUDENT' AND public.da_kich_hoat((select public.auth_user_id()))));

-- DAT: ADMIN quản lý; giáo viên và học viên chỉ đọc dữ liệu của mình
CREATE POLICY hoc_vien_xem ON public.dat_sessions FOR SELECT TO authenticated USING (public.hoc_vien_hoat_dong("enrollmentId"));
CREATE POLICY giao_vien_doc ON public.dat_sessions FOR SELECT TO authenticated USING (public.la_giao_vien_cua("enrollmentId"));

-- Hồ sơ đăng ký (CCCD, ngày sinh đã bị thu hồi quyền cột). Tư vấn: tuyển sinh; Kế toán: phần cần thu phí
CREATE POLICY nhan_vien_doc ON public.registrations FOR SELECT TO authenticated USING ((select public.auth_role()) IN ('CONSULTANT', 'ACCOUNTANT'));
CREATE POLICY tu_van_sua ON public.registrations FOR UPDATE TO authenticated USING ((select public.auth_role()) = 'CONSULTANT') WITH CHECK ((select public.auth_role()) = 'CONSULTANT');
CREATE POLICY hoc_vien_xem ON public.registrations FOR SELECT TO authenticated USING (public.la_hoc_vien_cua(id));
CREATE POLICY giao_vien_doc ON public.registrations FOR SELECT TO authenticated USING (public.la_giao_vien_cua_ho_so(id));
CREATE POLICY tu_van_doc ON public.registration_logs FOR SELECT TO authenticated USING ((select public.auth_role()) = 'CONSULTANT');
CREATE POLICY tu_van_them ON public.registration_logs FOR INSERT TO authenticated WITH CHECK ((select public.auth_role()) = 'CONSULTANT' AND "changedById" = (select public.auth_user_id()));
CREATE POLICY tu_van_xu_ly ON public.consultations FOR ALL TO authenticated USING ((select public.auth_role()) = 'CONSULTANT') WITH CHECK ((select public.auth_role()) = 'CONSULTANT');
CREATE POLICY hoc_vien_xem ON public.student_documents FOR SELECT TO authenticated USING (EXISTS (
  SELECT 1 FROM public.enrollments e WHERE e."registrationId" = student_documents."registrationId" AND public.hoc_vien_hoat_dong(e.id)));
CREATE POLICY tu_van_xu_ly ON public.student_documents FOR ALL TO authenticated USING ((select public.auth_role()) = 'CONSULTANT') WITH CHECK ((select public.auth_role()) = 'CONSULTANT');

-- Học phí: Kế toán quản lý; học viên xem của mình (kể cả chưa kích hoạt, để còn đóng Đợt 1); Tư vấn và Giáo viên không thấy
CREATE POLICY ke_toan_doc ON public.payments FOR SELECT TO authenticated USING ((select public.auth_role()) = 'ACCOUNTANT');
CREATE POLICY hoc_vien_xem ON public.payments FOR SELECT TO authenticated USING (public.la_hoc_vien_cua("registrationId"));
CREATE POLICY ke_toan_quan_ly ON public.incidental_fees FOR ALL TO authenticated USING ((select public.auth_role()) = 'ACCOUNTANT') WITH CHECK ((select public.auth_role()) = 'ACCOUNTANT');
CREATE POLICY hoc_vien_xem ON public.incidental_fees FOR SELECT TO authenticated USING (public.la_hoc_vien_cua("registrationId"));

-- Thông báo
CREATE POLICY nguoi_nhan_xem ON public.notification_recipients FOR SELECT TO authenticated USING ("userId" = (select public.auth_user_id()));
CREATE POLICY nguoi_nhan_doc_xong ON public.notification_recipients FOR UPDATE TO authenticated USING ("userId" = (select public.auth_user_id())) WITH CHECK ("userId" = (select public.auth_user_id()));
CREATE POLICY nguoi_nhan_xem ON public.notifications FOR SELECT TO authenticated USING (public.thong_bao_cua_toi(id) OR "createdById" = (select public.auth_user_id()));

-- ===== 5. RPC đọc dữ liệu cá nhân (BR24) =====
-- Chỉ ADMIN xem CCCD đã mã hóa; mỗi lần xem ghi audit_logs. Giải mã làm ở Edge Function (khóa ở Supabase secrets).
CREATE FUNCTION public.xem_cccd_ma_hoa(reg_id int) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v text;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'ADMIN' THEN RAISE EXCEPTION 'Chỉ ADMIN được xem CCCD' USING ERRCODE = '42501'; END IF;
  SELECT "nationalId" INTO v FROM public.registrations WHERE id = reg_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.audit_logs ("actorId", action, entity, "entityId") VALUES (public.auth_user_id(), 'VIEW_NATIONAL_ID', 'registrations', reg_id::text);
  RETURN v;
END $$;

-- Ngày sinh: ADMIN, Tư vấn, giáo viên phụ trách (đã kích hoạt), chính học viên. Kế toán không thấy.
CREATE FUNCTION public.xem_ngay_sinh(reg_id int) RETURNS date LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT (public.auth_role() IN ('ADMIN', 'CONSULTANT') OR public.la_hoc_vien_cua(reg_id) OR public.la_giao_vien_cua_ho_so(reg_id)) THEN
    RAISE EXCEPTION 'Không có quyền xem ngày sinh' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT "birthDate" FROM public.registrations WHERE id = reg_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.xem_cccd_ma_hoa(int), public.xem_ngay_sinh(int) FROM PUBLIC, anon;
