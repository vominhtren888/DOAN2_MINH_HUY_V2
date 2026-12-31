-- ============================================================================
-- Sửa lỗi học viên không thấy Khóa mới sau khi Admin chuyển/dời khóa:
--   1. Mở rộng RLS hoc_vien_doc trên public.lop_hoc cho phép học viên đọc cả
--      khóa gốc (e."classId") lẫn khóa mới được chuyển/dời vào (e."retakeClassId").
--   2. Bổ sung retakeClass, retakeKind, retakeReason, retakeAssignedAt vào
--      public.hv_tong_quan() để /student/courses và /student/dashboard hiển thị
--      chính xác cả Khóa mới (hiện tại) lẫn Khóa cũ (bảo lưu lịch sử).
-- ============================================================================

DROP POLICY IF EXISTS hoc_vien_doc ON public.lop_hoc;
CREATE POLICY hoc_vien_doc ON public.lop_hoc
  FOR SELECT TO authenticated
  USING (
    (SELECT public.auth_role()) = 'STUDENT'
    AND EXISTS (
      SELECT 1
      FROM public.ghi_danh e
      WHERE (e."classId" = lop_hoc.id OR e."retakeClassId" = lop_hoc.id)
        AND public.hoc_vien_hoat_dong(e.id)
    )
  );

CREATE OR REPLACE FUNCTION public.hv_tong_quan()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id', e.id,
      'status', e.status,
      'enrolledAt', public.iso(e."enrolledAt"),
      'class', (
        SELECT jsonb_build_object(
          'code', k.code,
          'name', k.name,
          'startDate', to_char(k."startDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
          'endDate', to_char(k."endDate", 'YYYY-MM-DD"T00:00:00.000Z"')
        )
        FROM public.lop_hoc k WHERE k.id = e."classId"
      ),
      'retakeClass', (
        SELECT jsonb_build_object(
          'id', rk.id,
          'code', rk.code,
          'name', rk.name,
          'startDate', to_char(rk."startDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
          'endDate', to_char(rk."endDate", 'YYYY-MM-DD"T00:00:00.000Z"'),
          'status', rk.status
        )
        FROM public.lop_hoc rk WHERE rk.id = e."retakeClassId"
      ),
      'retakeKind', e."retakeKind",
      'retakeReason', e."retakeReason",
      'retakeAssignedAt', CASE WHEN e."retakeAssignedAt" IS NULL THEN NULL ELSE public.iso(e."retakeAssignedAt" AT TIME ZONE 'UTC') END,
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
    FROM public.ghi_danh e
    JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
    JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
    JOIN public.khoa_hoc c ON c.id = r."courseId"
    WHERE sp."userId" = u), '[]'::jsonb);
END $function$;
