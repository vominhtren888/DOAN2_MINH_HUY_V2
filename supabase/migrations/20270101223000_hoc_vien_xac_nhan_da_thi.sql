-- ============================================================================
-- Học viên tự xác nhận "Tôi đã thi xong" đúng ngày thi
-- 1. Thêm cột studentConfirmedAt vào public.dang_ky_du_thi để phân biệt rõ
--    học viên tự báo đã thi xong (kèm thời gian) với Admin đánh dấu thủ công.
-- 2. Cập nhật public.json_dang_ky_thi và public.kt_cua_toi để trả thêm
--    attended và studentConfirmedAt cho phía Học viên.
-- ============================================================================

ALTER TABLE public.dang_ky_du_thi
  ADD COLUMN IF NOT EXISTS "studentConfirmedAt" timestamp without time zone;

CREATE OR REPLACE FUNCTION public.json_dang_ky_thi(x public.dang_ky_du_thi)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'id', x.id,
    'enrollmentId', x."enrollmentId",
    'status', x.status,
    'attended', x.attended,
    'studentConfirmedAt', public.iso(x."studentConfirmedAt"),
    'teacherReadinessConfirmed', x."teacherReadinessConfirmed",
    'teacherComment', x."teacherComment",
    'teacherConfirmedAt', public.iso(x."teacherConfirmedAt"),
    'simulationScore', x."simulationScore"::float8,
    'approvedAt', public.iso(x."approvedAt"),
    'result', x.result,
    'theoryResult', x."theoryResult",
    'saHinhResult', x."saHinhResult",
    'resultNote', x."resultNote",
    'session', (
      SELECT jsonb_build_object(
        'id', s.id,
        'kind', s.kind,
        'licenseClassCode', s."licenseClassCode",
        'examDate', public.iso(s."examDate"::timestamp),
        'tuitionDueDate', public.iso(s."tuitionDueDate"::timestamp),
        'location', s.location
      )
      FROM public.ky_thi s
      WHERE s.id = x."sessionId"
    ),
    'enrollment', (
      SELECT jsonb_build_object('student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId")))
      FROM public.ghi_danh e
      JOIN public.ho_so_hoc_vien p ON p.id = e."studentId"
      WHERE e.id = x."enrollmentId"
    ),
    'eligibility', public.dieu_kien_du_thi(x)
  )
$function$;

CREATE OR REPLACE FUNCTION public.kt_cua_toi()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_role text := public.auth_role();
BEGIN
  IF v_role = 'STUDENT' THEN
    PERFORM public.yeu_cau_da_kich_hoat();
  ELSE
    PERFORM public.yeu_cau_vai_tro('TEACHER');
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(item ORDER BY exam_date DESC, sort_id DESC)
    FROM (
      -- 1. Các đăng ký dự thi chính thức trong dang_ky_du_thi
      SELECT
        s."examDate" AS exam_date,
        x.id AS sort_id,
        public.json_dang_ky_thi(x) AS item
      FROM public.dang_ky_du_thi x
      JOIN public.ky_thi s ON s.id = x."sessionId"
      JOIN public.ghi_danh e ON e.id = x."enrollmentId"
      WHERE public.trong_pham_vi(e)

      UNION ALL

      -- 2. Các kỳ thi được Admin tạo theo khóa học (ky_thi.classId = ghi_danh.classId)
      -- dành cho học viên của khóa đó dù chưa tạo bản ghi dang_ky_du_thi riêng lẻ
      SELECT
        s."examDate" AS exam_date,
        -((s.id * 100000) + e.id) AS sort_id,
        jsonb_build_object(
          'id', -((s.id * 100000) + e.id),
          'enrollmentId', e.id,
          'status', 'APPROVED',
          'attended', false,
          'studentConfirmedAt', null,
          'teacherReadinessConfirmed', false,
          'teacherComment', null,
          'teacherConfirmedAt', null,
          'simulationScore', null,
          'approvedAt', public.iso(s."createdAt"),
          'result', null,
          'theoryResult', null,
          'saHinhResult', null,
          'resultNote', null,
          'session', jsonb_build_object(
            'id', s.id,
            'kind', s.kind,
            'licenseClassCode', s."licenseClassCode",
            'classId', s."classId",
            'course', (
              SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name)
              FROM public.lop_hoc c
              WHERE c.id = s."classId"
            ),
            'examDate', public.iso(s."examDate"::timestamp),
            'tuitionDueDate', public.iso(s."tuitionDueDate"::timestamp),
            'location', s.location,
            'note', s.note
          ),
          'enrollment', jsonb_build_object(
            'student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))
          ),
          'eligibility', null
        ) AS item
      FROM public.ky_thi s
      JOIN public.ghi_danh e ON e."classId" = s."classId"
      JOIN public.ho_so_hoc_vien p ON p.id = e."studentId"
      WHERE v_role = 'STUDENT'
        AND s."classId" IS NOT NULL
        AND e.status IN ('STUDYING', 'EXAMINING')
        AND public.trong_pham_vi(e)
        AND NOT EXISTS (
          SELECT 1
          FROM public.dang_ky_du_thi x
          WHERE x."sessionId" = s.id AND x."enrollmentId" = e.id
        )
    ) combined
  ), '[]'::jsonb);
END
$function$;
