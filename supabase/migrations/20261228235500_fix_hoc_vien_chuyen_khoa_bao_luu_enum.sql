-- Fix enum TrainingStatus trong RPC hoc_vien_chuyen_khoa_bao_luu (SUSPENDED = Bảo lưu)
CREATE OR REPLACE FUNCTION public.hoc_vien_chuyen_khoa_bao_luu(
  p_enrollment_id integer,
  p_class_id integer DEFAULT NULL,
  p_status text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_admin int := public.yeu_cau_vai_tro('ADMIN');
  v_enr record;
  v_cls record;
  v_cnt int;
  v_new_class int;
  v_new_status text;
BEGIN
  SELECT e.id, e."classId", e.status::text AS status, k."licenseClassCode" AS cls_code, k.transmission AS tx
    INTO v_enr
    FROM public.ghi_danh e
    JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
    JOIN public.khoa_hoc k ON k.id = r."courseId"
    WHERE e.id = p_enrollment_id
    FOR UPDATE OF e;

  IF v_enr.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy ghi danh học viên', 'P0002');
  END IF;

  v_new_class := coalesce(p_class_id, v_enr."classId");
  v_new_status := upper(coalesce(nullif(btrim(p_status), ''), v_enr.status));
  IF v_new_status = 'RESERVED' THEN
    v_new_status := 'SUSPENDED';
  END IF;

  IF v_new_status NOT IN ('STUDYING', 'SUSPENDED', 'EXAMINING', 'COMPLETED', 'LICENSED', 'DROPPED') THEN
    PERFORM public.loi('Trạng thái học viên không hợp lệ');
  END IF;

  IF p_class_id IS NOT NULL AND p_class_id IS DISTINCT FROM v_enr."classId" THEN
    SELECT * INTO v_cls FROM public.lop_hoc WHERE id = p_class_id FOR UPDATE;
    IF v_cls.id IS NULL THEN
      PERFORM public.loi('Khóa học đích không tồn tại', 'P0002');
    END IF;
    IF v_cls.status NOT IN ('OPEN', 'IN_PROGRESS') THEN
      PERFORM public.loi('Khóa học đích đã kết thúc hoặc chưa mở tuyển sinh, không thể thêm học viên');
    END IF;
    IF v_cls."licenseClassCode" <> v_enr.cls_code THEN
      PERFORM public.loi('Khóa học đích phải cùng hạng GPLX với học viên');
    END IF;
    SELECT count(*) INTO v_cnt FROM public.ghi_danh WHERE "classId" = p_class_id AND status NOT IN ('DROPPED');
    IF v_cnt >= v_cls."maxSlots" THEN
      PERFORM public.loi(format('Khóa %s đã đủ chỉ tiêu tối đa (%s/%s học viên)', v_cls.code, v_cnt, v_cls."maxSlots"), '23505');
    END IF;
  END IF;

  UPDATE public.ghi_danh
    SET "classId" = v_new_class,
        status = v_new_status::public."TrainingStatus",
        "updatedAt" = now() AT TIME ZONE 'UTC'
    WHERE id = p_enrollment_id;

  PERFORM public.ghi_nhat_ky(
    'UPDATE_ENROLLMENT_COURSE_STATUS',
    'Enrollment',
    p_enrollment_id::text,
    jsonb_build_object('classId', v_new_class, 'status', v_new_status)
  );

  RETURN jsonb_build_object('id', p_enrollment_id, 'classId', v_new_class, 'status', v_new_status);
END
$$;
