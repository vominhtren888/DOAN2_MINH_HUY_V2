BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT no_plan();

-- 1. Xác nhận đủ 54 bảng (53 bảng nghiệp vụ + he_thong_khoa nội bộ) ở schema public và tồn tại từng bảng
SELECT is(
  (SELECT count(*)::int FROM pg_tables WHERE schemaname = 'public'),
  54,
  'Schema public có đúng 54 bảng'
);

SELECT has_table('public', tbl, format('Có bảng public.%s', tbl))
FROM unnest(ARRAY[
  'answers', 'audit_logs', 'categories', 'classes', 'consultations',
  'courses', 'dat_adjustment_logs', 'dat_devices', 'dat_import_jobs', 'dat_providers',
  'dat_raw_records', 'dat_requirements', 'dat_sessions', 'enrollments', 'exam_attempt_answers',
  'exam_attempts', 'exam_configs', 'exam_paper_questions', 'exam_papers', 'exam_registrations',
  'exam_sessions', 'extra_practice_bookings', 'faqs', 'fee_installments', 'he_thong_khoa', 'incidental_fees',
  'intakes', 'learning_modules', 'learning_resources', 'lessons', 'license_classes',
  'notification_recipients', 'notifications', 'payments', 'posts', 'practice_evaluations',
  'practice_schedules', 'practice_sessions', 'question_license_classes', 'questions', 'registration_logs',
  'registrations', 'reminder_logs', 'settings', 'student_documents', 'student_lesson_progress',
  'student_profiles', 'teacher_assignments', 'teacher_availabilities', 'teacher_profiles', 'teacher_requests',
  'theory_schedules', 'users', 'vehicles'
]) AS tbl;

-- 2. Xác nhận đủ 28 enum ở schema public và các giá trị cốt lõi (5 vai trò không có STAFF, kết quả thi không có FAILED)
SELECT is(
  (
    SELECT count(*)::int
    FROM pg_type t
    JOIN pg_namespace s ON s.oid = t.typnamespace
    WHERE s.nspname = 'public' AND t.typtype = 'e'
  ),
  28,
  'Schema public có đúng 28 kiểu enum'
);

SELECT enum_has_labels(
  'public',
  'Role',
  ARRAY['ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'],
  'Enum Role có đúng 5 vai trò chuẩn, không có STAFF'
);

SELECT enum_has_labels(
  'public',
  'ExamResult',
  ARRAY['PASSED', 'RETAKE'],
  'Enum ExamResult chỉ gồm PASSED và RETAKE (BR22)'
);

-- 3. Xác nhận 0 bảng public nào tắt RLS và mỗi bảng đều đã có ít nhất 1 policy
SELECT is(
  (SELECT count(*)::int FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity),
  0,
  '0 bảng public nào tắt RLS (100% rowsecurity = true)'
);

-- he_thong_khoa giữ khóa nội bộ: bật RLS và cố ý không có policy để client không đọc được
SELECT is(
  ARRAY(
    SELECT t.tablename::text
    FROM pg_tables t
    WHERE t.schemaname = 'public'
      AND NOT EXISTS (
        SELECT 1 FROM pg_policies p
        WHERE p.schemaname = 'public' AND p.tablename = t.tablename
      )
    ORDER BY 1
  ),
  ARRAY['he_thong_khoa'],
  'Mọi bảng public đều có ít nhất 1 RLS policy, trừ he_thong_khoa (khóa nội bộ)'
);

-- 4. Xác nhận view public.profiles bật security_invoker = true
SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'profiles'
      AND c.relkind = 'v'
      AND coalesce('security_invoker=true' = ANY(c.reloptions), false)
  ),
  'View public.profiles bật security_invoker = true để không vượt RLS'
);

-- 5. Xác nhận cột CCCD mã hóa (Prisma nationalIdEnc -> cột SQL registrations."nationalId") và các cột nhạy cảm đã thu hồi SELECT với authenticated & anon
SELECT ok(
  NOT has_column_privilege('authenticated', 'public.registrations', 'nationalId', 'SELECT'),
  'Đã thu hồi quyền SELECT cột CCCD mã hóa (nationalId / nationalIdEnc) khỏi authenticated'
);

SELECT ok(
  NOT has_column_privilege('anon', 'public.registrations', 'nationalId', 'SELECT'),
  'Đã thu hồi quyền SELECT cột CCCD mã hóa (nationalId / nationalIdEnc) khỏi anon'
);

SELECT ok(
  NOT has_column_privilege('authenticated', 'public.registrations', 'nationalIdHash', 'SELECT'),
  'Đã thu hồi quyền SELECT cột nationalIdHash khỏi authenticated'
);

SELECT ok(
  NOT has_column_privilege('authenticated', 'public.registrations', 'birthDate', 'SELECT'),
  'Đã thu hồi quyền SELECT trực tiếp cột birthDate khỏi authenticated (đọc qua RPC xem_ngay_sinh)'
);

SELECT ok(
  NOT has_column_privilege('authenticated', 'public.users', 'passwordHash', 'SELECT'),
  'Đã thu hồi quyền SELECT cột passwordHash khỏi authenticated'
);

SELECT ok(
  NOT has_column_privilege('authenticated', 'public.payments', 'webhookData', 'SELECT'),
  'Đã thu hồi quyền SELECT cột webhookData khỏi authenticated'
);

-- 6. Xác nhận bảng nhật ký bất biến đã thu hồi quyền sửa/xóa ở tầng GRANT
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.audit_logs', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.audit_logs', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.audit_logs', 'DELETE'),
  'authenticated không được INSERT/UPDATE/DELETE trực tiếp trên audit_logs'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.dat_raw_records', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.dat_raw_records', 'DELETE')
  AND NOT has_table_privilege('authenticated', 'public.dat_adjustment_logs', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.dat_adjustment_logs', 'DELETE'),
  'authenticated không được UPDATE/DELETE trên dat_raw_records và dat_adjustment_logs'
);

SELECT * FROM finish();
ROLLBACK;
