-- Hiệu năng: index cho khóa ngoại hay dùng để lọc/join (RLS, RPC). Chỉ thêm index, không đổi dữ liệu hay quyền.
-- RLS initplan: đã rà pg_policies, mọi lời gọi auth.uid()/auth_role()/auth_user_id()/auth_teacher_id() đã bọc (select ...), không cần sửa policy.
-- Bỏ qua các cột chỉ ghi "ai thao tác" (createdById, verifiedById...) vì không lọc theo chúng.
CREATE INDEX IF NOT EXISTS classes_license_class_idx ON public.classes ("licenseClassCode");
CREATE INDEX IF NOT EXISTS learning_modules_license_class_idx ON public.learning_modules ("licenseClassCode");
CREATE INDEX IF NOT EXISTS vehicles_license_class_idx ON public.vehicles ("licenseClassCode");
CREATE INDEX IF NOT EXISTS consultations_license_class_idx ON public.consultations ("licenseClass");
CREATE INDEX IF NOT EXISTS exam_sessions_license_class_idx ON public.exam_sessions ("licenseClassCode");
CREATE INDEX IF NOT EXISTS exam_attempts_exam_config_idx ON public.exam_attempts ("examConfigId");
CREATE INDEX IF NOT EXISTS exam_attempts_paper_idx ON public.exam_attempts ("paperId");
CREATE INDEX IF NOT EXISTS exam_attempt_answers_selected_answer_idx ON public.exam_attempt_answers ("selectedAnswerId");
CREATE INDEX IF NOT EXISTS practice_sessions_vehicle_idx ON public.practice_sessions ("vehicleId");
CREATE INDEX IF NOT EXISTS dat_devices_vehicle_idx ON public.dat_devices ("vehicleId");
CREATE INDEX IF NOT EXISTS dat_import_jobs_provider_idx ON public.dat_import_jobs ("providerId");
CREATE INDEX IF NOT EXISTS dat_sessions_device_idx ON public.dat_sessions ("deviceId");
CREATE INDEX IF NOT EXISTS dat_sessions_practice_session_idx ON public.dat_sessions ("practiceSessionId");
CREATE INDEX IF NOT EXISTS dat_sessions_teacher_idx ON public.dat_sessions ("teacherId");
CREATE INDEX IF NOT EXISTS extra_practice_bookings_teacher_idx ON public.extra_practice_bookings ("teacherId");
CREATE INDEX IF NOT EXISTS extra_practice_bookings_vehicle_idx ON public.extra_practice_bookings ("vehicleId");
CREATE INDEX IF NOT EXISTS notifications_created_by_idx ON public.notifications ("createdById");
CREATE INDEX IF NOT EXISTS reminder_logs_notification_idx ON public.reminder_logs ("notificationId");
