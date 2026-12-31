-- ============================================================================
-- Chuẩn hóa toàn bộ hệ thống:
--   - 1 Đợt tuyển sinh ("Đợt tuyển sinh tháng M năm YYYY") -> có nhiều khóa
--   - 1 Khóa -> 1 hạng bằng lái + 1 giáo viên phụ trách DUY NHẤT + 1–10 học viên
--   - Tách sạch các khóa cũ đang trộn 2–3 giáo viên thành các khóa riêng cùng đợt,
--     giữ nguyên 100% giáo viên đang dạy của từng học viên (không mất dữ liệu).
--   - Cập nhật RPC phan_cong() để khóa cứng bất biến 1 khóa = 1 giáo viên.
-- ============================================================================

DO $$
DECLARE
  v_intake_0127_b int;
  v_intake_0127_c1 int;
  v_cls record;
  v_grp record;
  v_rank int;
  v_new_code text;
  v_new_name text;
  v_new_class_id int;
  v_bad_cnt int;
BEGIN
  -- 1. Đảm bảo có Đợt tuyển sinh tháng 1 năm 2027 (B=20, C1=10 -> 30 HV)
  SELECT id INTO v_intake_0127_b
  FROM public.dot_khai_giang
  WHERE "licenseClassCode" = 'B' AND date_trunc('month', "startDate") = timestamp '2027-01-01'
  ORDER BY id LIMIT 1;
  IF v_intake_0127_b IS NULL THEN
    INSERT INTO public.dot_khai_giang ("licenseClassCode", "startDate", capacity, status)
    VALUES ('B', DATE '2027-01-16', 20, 'OPEN'::public."IntakeStatus")
    RETURNING id INTO v_intake_0127_b;
  END IF;

  SELECT id INTO v_intake_0127_c1
  FROM public.dot_khai_giang
  WHERE "licenseClassCode" = 'C1' AND date_trunc('month', "startDate") = timestamp '2027-01-01'
  ORDER BY id LIMIT 1;
  IF v_intake_0127_c1 IS NULL THEN
    INSERT INTO public.dot_khai_giang ("licenseClassCode", "startDate", capacity, status)
    VALUES ('C1', DATE '2027-01-16', 10, 'OPEN'::public."IntakeStatus")
    RETURNING id INTO v_intake_0127_c1;
  END IF;

  -- Chuẩn hóa 2 khóa tháng 1/2027 đang bỏ trống intakeId / teacherId / maxSlots=30
  UPDATE public.lop_hoc
  SET "intakeId" = coalesce("intakeId", v_intake_0127_b),
      "teacherId" = coalesce("teacherId", 15),
      "maxSlots" = 10,
      name = CASE WHEN name LIKE '%12/2026%' THEN 'Khóa 01/2027 - Hạng B Tự động' ELSE name END,
      "updatedAt" = now()
  WHERE id = 20 AND code = 'KTEST-0127';

  UPDATE public.lop_hoc
  SET "intakeId" = coalesce("intakeId", v_intake_0127_b),
      "teacherId" = coalesce("teacherId", 13),
      "maxSlots" = 10,
      "updatedAt" = now()
  WHERE id = 21 AND code = 'K127-B-SS';

  -- 2. Tách từng khóa cũ có >1 giáo viên thành nhiều khóa (1 khóa = 1 GV, <= 10 HV)
  FOR v_cls IN
    SELECT * FROM public.lop_hoc
    WHERE id IN (
      SELECT DISTINCT e."classId"
      FROM public.ghi_danh e
      WHERE e."classId" IS NOT NULL AND e.status <> 'DROPPED'
    )
    ORDER BY "startDate", id
  LOOP
    v_rank := 0;
    FOR v_grp IN
      SELECT pc."teacherId", gv.name AS teacher_name, count(*)::int AS cnt
      FROM public.ghi_danh e
      JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL
      JOIN public.ho_so_giao_vien tp ON tp.id = pc."teacherId"
      JOIN public.nguoi_dung gv ON gv.id = tp."userId"
      WHERE e."classId" = v_cls.id AND e.status <> 'DROPPED'
      GROUP BY pc."teacherId", gv.name
      ORDER BY count(*) DESC, pc."teacherId" ASC
    LOOP
      v_rank := v_rank + 1;
      IF v_rank = 1 THEN
        UPDATE public.lop_hoc
        SET "teacherId" = v_grp."teacherId",
            "maxSlots" = 10,
            "updatedAt" = now()
        WHERE id = v_cls.id;
      ELSE
        v_new_code := v_cls.code || '-' || v_rank::text;
        v_new_name := regexp_replace(v_cls.name, '\s*\(Lớp \d+.*$', '') || format(' (Lớp %s)', v_rank);

        SELECT id INTO v_new_class_id FROM public.lop_hoc WHERE code = v_new_code;
        IF v_new_class_id IS NULL THEN
          INSERT INTO public.lop_hoc (
            code, name, "licenseClassCode", transmission, "maxSlots",
            "intakeId", "teacherId",
            "regOpenDate", "regCloseDate", "startDate", "endDate", status,
            "createdAt", "updatedAt"
          )
          VALUES (
            v_new_code, v_new_name, v_cls."licenseClassCode", v_cls.transmission, 10,
            v_cls."intakeId", v_grp."teacherId",
            v_cls."regOpenDate", v_cls."regCloseDate", v_cls."startDate", v_cls."endDate", v_cls.status,
            now(), now()
          )
          RETURNING id INTO v_new_class_id;
        END IF;

        -- Di chuyển đúng nhóm học viên của giáo viên v_grp."teacherId" sang khóa mới cùng đợt
        UPDATE public.ghi_danh e
        SET "classId" = v_new_class_id,
            "updatedAt" = now()
        FROM public.phan_cong_giao_vien pc
        WHERE pc."enrollmentId" = e.id
          AND pc."endedAt" IS NULL
          AND pc."teacherId" = v_grp."teacherId"
          AND e."classId" = v_cls.id
          AND e.status <> 'DROPPED';
      END IF;
    END LOOP;
  END LOOP;

  -- Đảm bảo mọi khóa đều có maxSlots <= 10
  UPDATE public.lop_hoc SET "maxSlots" = 10, "updatedAt" = now() WHERE "maxSlots" > 10;

  -- 3. Kiểm tra bất biến sau khi sắp xếp lại
  SELECT count(*) INTO v_bad_cnt
  FROM (
    SELECT e."classId"
    FROM public.ghi_danh e
    JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL
    WHERE e."classId" IS NOT NULL AND e.status <> 'DROPPED'
    GROUP BY e."classId"
    HAVING count(DISTINCT pc."teacherId") > 1 OR count(*) > 10
  ) t;

  IF v_bad_cnt > 0 THEN
    RAISE EXCEPTION 'FAIL invariant after reorg: % class(es) still have >1 teacher or >10 students', v_bad_cnt;
  END IF;
END $$;

-- 4. Khóa cứng bất biến 1 khóa = 1 giáo viên phụ trách duy nhất trong public.phan_cong()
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
  v_class_id int;
  v_class_code text;
  v_class_teacher_id int;
  v_class_teacher_name text;
BEGIN
  IF length(p_reason) > 500 THEN PERFORM public.loi('Lý do tối đa 500 ký tự'); END IF;

  SELECT e."classId", cl.code, cl."teacherId", gv_cls.name
  INTO v_class_id, v_class_code, v_class_teacher_id, v_class_teacher_name
  FROM public.ghi_danh e
  LEFT JOIN public.lop_hoc cl ON cl.id = e."classId"
  LEFT JOIN public.ho_so_giao_vien tp_cls ON tp_cls.id = cl."teacherId"
  LEFT JOIN public.nguoi_dung gv_cls ON gv_cls.id = tp_cls."userId"
  WHERE e.id = p_enrollment
  FOR UPDATE OF e;

  IF NOT FOUND THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;

  SELECT u.name
  INTO v_gv_name
  FROM public.ho_so_giao_vien t
  JOIN public.nguoi_dung u ON u.id = t."userId"
  WHERE t.id = p_teacher AND u.role = 'TEACHER' AND u."isActive";

  IF v_gv_name IS NULL THEN
    PERFORM public.loi('Giáo viên không tồn tại hoặc đã bị khóa');
  END IF;

  -- Bắt buộc: 1 khóa chỉ có 1 giáo viên phụ trách duy nhất
  IF v_class_id IS NOT NULL THEN
    IF v_class_teacher_id IS NOT NULL AND v_class_teacher_id <> p_teacher THEN
      PERFORM public.loi(format(
        'Khóa %s chỉ có 1 giáo viên phụ trách duy nhất là %s. Muốn đổi giáo viên, vui lòng cập nhật giáo viên phụ trách của khóa tại Quản lý khóa học (sẽ đồng bộ cho cả khóa).',
        v_class_code, coalesce(v_class_teacher_name, '#' || v_class_teacher_id::text)
      ));
    ELSIF v_class_teacher_id IS NULL THEN
      UPDATE public.lop_hoc SET "teacherId" = p_teacher, "updatedAt" = now() WHERE id = v_class_id;
    END IF;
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
    jsonb_build_object('teacherId', p_teacher, 'from', cu, 'classId', v_class_id)
  );
  RETURN jsonb_build_object('id', moi);
END $function$;
