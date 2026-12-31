-- ============================================================================
-- Cập nhật quy tắc giáo viên: Không phân biệt chuyên môn hạng bằng.
-- Tất cả giáo viên đều có thể giảng dạy và phụ trách B số sàn, B tự động và C1.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.gv_khop_chuyen_mon(
  p_note text,
  p_class_code text,
  p_tx public."Transmission"
)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT true;
$function$;

CREATE OR REPLACE FUNCTION public.phan_cong(p_enrollment integer, p_teacher integer, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  cu int;
  moi int;
  v_gv_name text;
BEGIN
  IF length(p_reason) > 500 THEN PERFORM public.loi('Lý do tối đa 500 ký tự'); END IF;

  PERFORM 1 FROM public.ghi_danh WHERE id = p_enrollment FOR UPDATE;
  IF NOT FOUND THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;

  SELECT u.name
  INTO v_gv_name
  FROM public.ho_so_giao_vien t
  JOIN public.nguoi_dung u ON u.id = t."userId"
  WHERE t.id = p_teacher AND u.role = 'TEACHER' AND u."isActive";

  IF v_gv_name IS NULL THEN
    PERFORM public.loi('Giáo viên không tồn tại hoặc đã bị khóa');
  END IF;

  SELECT "teacherId" INTO cu FROM public.phan_cong_giao_vien WHERE "enrollmentId" = p_enrollment AND "endedAt" IS NULL;
  IF cu = p_teacher THEN PERFORM public.loi('Học viên đang do giáo viên này phụ trách', '23505'); END IF;

  UPDATE public.phan_cong_giao_vien SET "endedAt" = now(), "updatedAt" = now() WHERE "enrollmentId" = p_enrollment AND "endedAt" IS NULL;
  INSERT INTO public.phan_cong_giao_vien ("enrollmentId", "teacherId", "assignedById", reason)
  VALUES (p_enrollment, p_teacher, me, p_reason)
  RETURNING id INTO moi;

  PERFORM public.ghi_nhat_ky(
    CASE WHEN cu IS NULL THEN 'ASSIGN_TEACHER' ELSE 'CHANGE_TEACHER' END,
    'Enrollment',
    p_enrollment::text,
    jsonb_build_object('teacherId', p_teacher, 'from', cu)
  );
  RETURN jsonb_build_object('id', moi);
END $function$;

UPDATE public.ho_so_giao_vien
SET note = 'Dạy tất cả hạng (B số sàn, B tự động, C1)',
    "updatedAt" = now()
WHERE note IS NULL
   OR note ILIKE 'Phụ trách hạng%';
