-- ============================================================================
-- Chuẩn hóa nghiệp vụ Đợt tuyển sinh (~30 HV) -> Khóa học (<=10 HV, 1 hạng, 1 GV phụ trách)
-- -> Phân công giáo viên (ràng buộc đúng chuyên môn hạng & hộp số).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.gv_khop_chuyen_mon(
  p_note text,
  p_class_code text,
  p_tx public."Transmission"
)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE
  s text := lower(coalesce(p_note, ''));
BEGIN
  IF p_class_code = 'C1' THEN
    RETURN s LIKE '%c1%' AND (
      (p_tx = 'MANUAL' AND s NOT LIKE '%tự động%' AND s NOT LIKE '%tu dong%' AND s NOT LIKE '%auto%')
      OR (p_tx = 'AUTO' AND (s LIKE '%tự động%' OR s LIKE '%tu dong%' OR s LIKE '%auto%'))
    );
  ELSIF p_class_code = 'B' THEN
    IF s LIKE '%c1%' AND s NOT LIKE '%hạng b%' AND s NOT LIKE '%hang b%' THEN
      RETURN false;
    END IF;
    IF p_tx = 'AUTO' THEN
      RETURN s LIKE '%tự động%' OR s LIKE '%tu dong%' OR s LIKE '%auto%';
    ELSIF p_tx = 'MANUAL' THEN
      RETURN s LIKE '%số sàn%' OR s LIKE '%so san%' OR s LIKE '%manual%';
    END IF;
  END IF;
  RETURN false;
END $function$;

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
  v_gv_note text;
  v_lic text;
  v_tx public."Transmission";
BEGIN
  IF length(p_reason) > 500 THEN PERFORM public.loi('Lý do tối đa 500 ký tự'); END IF;

  PERFORM 1 FROM public.ghi_danh WHERE id = p_enrollment FOR UPDATE;
  IF NOT FOUND THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;

  SELECT u.name, t.note
  INTO v_gv_name, v_gv_note
  FROM public.ho_so_giao_vien t
  JOIN public.nguoi_dung u ON u.id = t."userId"
  WHERE t.id = p_teacher AND u.role = 'TEACHER' AND u."isActive";

  IF v_gv_name IS NULL THEN
    PERFORM public.loi('Giáo viên không tồn tại hoặc đã bị khóa');
  END IF;

  SELECT coalesce(cl."licenseClassCode", k."licenseClassCode"),
         coalesce(cl.transmission, k.transmission)
  INTO v_lic, v_tx
  FROM public.ghi_danh e
  JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
  JOIN public.khoa_hoc k ON k.id = r."courseId"
  LEFT JOIN public.lop_hoc cl ON cl.id = e."classId"
  WHERE e.id = p_enrollment;

  IF NOT public.gv_khop_chuyen_mon(v_gv_note, v_lic, v_tx) THEN
    PERFORM public.loi(format(
      'Sai chuyên môn giáo viên: %s (%s) không phụ trách hạng %s (%s). Vui lòng chọn giáo viên đúng hạng & hộp số.',
      v_gv_name,
      coalesce(nullif(btrim(v_gv_note), ''), 'chưa rõ chuyên môn'),
      coalesce(v_lic, '?'),
      CASE WHEN v_tx = 'AUTO' THEN 'số tự động' WHEN v_tx = 'MANUAL' THEN 'số sàn' ELSE 'chưa rõ' END
    ));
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

CREATE OR REPLACE FUNCTION public.khoa_mo_tu_dong_thang(p_year integer, p_month integer, p_slots integer DEFAULT 9)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_admin int := public.yeu_cau_vai_tro('ADMIN');
  v_open date;
  v_close date;
  v_start date;
  v_end date;
  v_prefix text;
  v_created jsonb := '[]'::jsonb;
  v_rec record;
  v_id int;
  v_intake_b int;
  v_intake_c1 int;
  v_intake_id int;
  v_teacher_id int;
BEGIN
  IF p_year < 2025 OR p_year > 2035 OR p_month < 1 OR p_month > 12 THEN
    PERFORM public.loi('Tháng hoặc năm không hợp lệ');
  END IF;
  IF coalesce(p_slots, 9) < 1 OR coalesce(p_slots, 9) > 10 THEN
    PERFORM public.loi('Chỉ tiêu mỗi khóa phải từ 1 đến 10 học viên (chuẩn dưới 10 HV/khóa, ~30 HV/đợt tuyển sinh).');
  END IF;

  v_open := make_date(p_year, p_month, 1);
  v_close := make_date(p_year, p_month, 15);
  v_start := make_date(p_year, p_month, 16);
  v_end := (v_start + interval '3 months')::date;
  v_prefix := format('K%s%s', right(p_year::text, 2), lpad(p_month::text, 2, '0'));

  -- Đảm bảo đợt tuyển sinh tháng (~30 HV: B=20, C1=10)
  SELECT id INTO v_intake_b FROM public.dot_khai_giang
  WHERE "licenseClassCode" = 'B' AND date_trunc('month', "startDate") = date_trunc('month', v_start::timestamp)
  ORDER BY id LIMIT 1;
  IF v_intake_b IS NULL THEN
    INSERT INTO public.dot_khai_giang ("licenseClassCode", "startDate", capacity, status)
    VALUES ('B', v_start, 20, 'OPEN'::public."IntakeStatus")
    RETURNING id INTO v_intake_b;
  END IF;

  SELECT id INTO v_intake_c1 FROM public.dot_khai_giang
  WHERE "licenseClassCode" = 'C1' AND date_trunc('month', "startDate") = date_trunc('month', v_start::timestamp)
  ORDER BY id LIMIT 1;
  IF v_intake_c1 IS NULL THEN
    INSERT INTO public.dot_khai_giang ("licenseClassCode", "startDate", capacity, status)
    VALUES ('C1', v_start, 10, 'OPEN'::public."IntakeStatus")
    RETURNING id INTO v_intake_c1;
  END IF;

  FOR v_rec IN
    SELECT * FROM (VALUES
      (v_prefix || '-B-AUTO', format('Khóa %s/%s - Hạng B Tự động', lpad(p_month::text, 2, '0'), p_year), 'B', 'AUTO'::public."Transmission"),
      (v_prefix || '-B-MANUAL', format('Khóa %s/%s - Hạng B Số sàn', lpad(p_month::text, 2, '0'), p_year), 'B', 'MANUAL'::public."Transmission"),
      (v_prefix || '-C1-MANUAL', format('Khóa %s/%s - Hạng C1 Số sàn', lpad(p_month::text, 2, '0'), p_year), 'C1', 'MANUAL'::public."Transmission")
    ) AS t(code, name, cls, tx)
  LOOP
    v_intake_id := CASE WHEN v_rec.cls = 'C1' THEN v_intake_c1 ELSE v_intake_b END;

    SELECT tp.id INTO v_teacher_id
    FROM public.ho_so_giao_vien tp
    JOIN public.nguoi_dung u ON u.id = tp."userId"
    WHERE u."isActive" AND u.role = 'TEACHER'
      AND public.gv_khop_chuyen_mon(tp.note, v_rec.cls, v_rec.tx)
    ORDER BY tp.id
    LIMIT 1;

    INSERT INTO public.lop_hoc (
      code, name, "licenseClassCode", transmission, "maxSlots",
      "intakeId", "teacherId",
      "regOpenDate", "regCloseDate", "startDate", "endDate", status, "createdAt", "updatedAt"
    )
    VALUES (
      v_rec.code, v_rec.name, v_rec.cls, v_rec.tx, coalesce(p_slots, 9),
      v_intake_id, v_teacher_id,
      v_open, v_close, v_start, v_end, 'OPEN', now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
    )
    ON CONFLICT (code) DO NOTHING
    RETURNING id INTO v_id;

    IF v_id IS NOT NULL THEN
      v_created := v_created || jsonb_build_array(jsonb_build_object(
        'id', v_id, 'code', v_rec.code, 'name', v_rec.name, 'intakeId', v_intake_id, 'teacherId', v_teacher_id
      ));
    END IF;
  END LOOP;

  PERFORM public.ghi_nhat_ky('AUTO_OPEN_MONTHLY_COURSES', 'Class', format('%s-%s', p_year, p_month), v_created);
  RETURN jsonb_build_object('created', v_created, 'regOpenDate', v_open, 'regCloseDate', v_close, 'startDate', v_start, 'endDate', v_end);
END $function$;
