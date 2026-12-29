-- ============================================================================
-- NÂNG CẤP TOÀN DIỆN QUẢN TRỊ:
-- 1. Học phí 1 đợt duy nhất 2.000đ (PayOS & thu quầy)
-- 2. Khóa học chuẩn hóa: mã khóa, hạng + hộp số, chỉ tiêu (maxSlots), 4 mốc ngày (01–15, khai giảng, kết thúc 3 tháng) & 4 trạng thái
-- 3. RPC tự động mở khóa hàng tháng, chia đều phân công giáo viên theo khóa, chuyển khóa / bảo lưu học viên
-- ============================================================================

-- 1. HỌC PHÍ 1 ĐỢT DUY NHẤT = 2.000đ
UPDATE public.khoa_hoc
SET tuition = 2000,
    description = 'Học phí đóng 1 đợt duy nhất (2.000đ)',
    "updatedAt" = now() AT TIME ZONE 'UTC';

DELETE FROM public.dot_dong_hoc_phi WHERE "order" > 1;

UPDATE public.dot_dong_hoc_phi
SET amount = 2000,
    "dueNote" = 'Đóng 1 đợt duy nhất khi nhập học',
    "updatedAt" = now() AT TIME ZONE 'UTC'
WHERE "order" = 1;

UPDATE public.ho_so_dang_ky
SET "feeSchedule" = ARRAY[2000],
    "installment2DueDate" = NULL,
    "updatedAt" = now() AT TIME ZONE 'UTC';

-- Giữ tối đa 1 giao dịch PAID = 2.000đ cho mỗi hồ sơ đã đóng (tránh đóng thừa khi chuyển từ 2 đợt sang 1 đợt)
WITH ranked_paid AS (
  SELECT id,
         row_number() OVER (PARTITION BY "registrationId" ORDER BY "paidAt" ASC NULLS LAST, id ASC) AS rn
  FROM public.giao_dich_thanh_toan
  WHERE status = 'PAID'
)
UPDATE public.giao_dich_thanh_toan g
SET status = 'CANCELLED'::public."PaymentStatus",
    "updatedAt" = now() AT TIME ZONE 'UTC'
FROM ranked_paid r
WHERE g.id = r.id AND r.rn > 1;

UPDATE public.giao_dich_thanh_toan
SET amount = 2000,
    installment = 1,
    "updatedAt" = now() AT TIME ZONE 'UTC'
WHERE status = 'PAID';

-- 2. MỞ RỘNG BẢNG lop_hoc THÀNH KHÓA HỌC CHUẨN HÓA (4 MỐC NGÀY + CHỈ TIÊU + 4 TRẠNG THÁI)
ALTER TABLE public.lop_hoc
  ADD COLUMN IF NOT EXISTS transmission public."Transmission" NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN IF NOT EXISTS "maxSlots" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS "regOpenDate" DATE,
  ADD COLUMN IF NOT EXISTS "regCloseDate" DATE,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'OPEN';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lop_hoc_max_slots_chk') THEN
    ALTER TABLE public.lop_hoc ADD CONSTRAINT lop_hoc_max_slots_chk CHECK ("maxSlots" > 0 AND "maxSlots" <= 500);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lop_hoc_status_chk') THEN
    ALTER TABLE public.lop_hoc ADD CONSTRAINT lop_hoc_status_chk CHECK (status IN ('UPCOMING', 'OPEN', 'IN_PROGRESS', 'COMPLETED'));
  END IF;
END $$;

UPDATE public.lop_hoc
SET transmission = CASE WHEN code ILIKE '%AUTO%' THEN 'AUTO'::public."Transmission" ELSE 'MANUAL'::public."Transmission" END,
    "regOpenDate" = coalesce("regOpenDate", date_trunc('month', "startDate")::date),
    "regCloseDate" = coalesce("regCloseDate", (date_trunc('month', "startDate") + interval '14 days')::date),
    "endDate" = coalesce("endDate", ("startDate" + interval '3 months')::date),
    status = CASE
      WHEN coalesce("endDate", ("startDate" + interval '3 months')::date) < DATE '2026-06-01' THEN 'COMPLETED'
      WHEN "startDate" <= DATE '2026-12-28' THEN 'IN_PROGRESS'
      WHEN "startDate" <= DATE '2027-02-01' THEN 'OPEN'
      ELSE 'UPCOMING'
    END,
    "updatedAt" = now() AT TIME ZONE 'UTC';

-- 3. RPC TỰ ĐỘNG MỞ BỘ 3 KHÓA HỌC THÁNG (NGÀY 01 ĐẾN 15 HÀNG THÁNG, ĐÀO TẠO 3 THÁNG)
CREATE OR REPLACE FUNCTION public.khoa_mo_tu_dong_thang(p_year int, p_month int, p_slots int DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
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
BEGIN
  IF p_year < 2025 OR p_year > 2035 OR p_month < 1 OR p_month > 12 THEN
    PERFORM public.loi('Tháng hoặc năm không hợp lệ');
  END IF;
  IF coalesce(p_slots, 30) < 1 OR coalesce(p_slots, 30) > 500 THEN
    PERFORM public.loi('Chỉ tiêu học viên phải từ 1 đến 500');
  END IF;

  v_open := make_date(p_year, p_month, 1);
  v_close := make_date(p_year, p_month, 15);
  v_start := make_date(p_year, p_month, 16);
  v_end := (v_start + interval '3 months')::date;
  v_prefix := format('K%s%s', right(p_year::text, 2), lpad(p_month::text, 2, '0'));

  FOR v_rec IN
    SELECT * FROM (VALUES
      (v_prefix || '-B-AUTO', format('Khóa %s/%s - Hạng B Tự động', lpad(p_month::text, 2, '0'), p_year), 'B', 'AUTO'::public."Transmission"),
      (v_prefix || '-B-MANUAL', format('Khóa %s/%s - Hạng B Số sàn', lpad(p_month::text, 2, '0'), p_year), 'B', 'MANUAL'::public."Transmission"),
      (v_prefix || '-C1-MANUAL', format('Khóa %s/%s - Hạng C1 Số sàn', lpad(p_month::text, 2, '0'), p_year), 'C1', 'MANUAL'::public."Transmission")
    ) AS t(code, name, cls, tx)
  LOOP
    INSERT INTO public.lop_hoc (
      code, name, "licenseClassCode", transmission, "maxSlots",
      "regOpenDate", "regCloseDate", "startDate", "endDate", status, "createdAt", "updatedAt"
    )
    VALUES (
      v_rec.code, v_rec.name, v_rec.cls, v_rec.tx, coalesce(p_slots, 30),
      v_open, v_close, v_start, v_end, 'OPEN', now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
    )
    ON CONFLICT (code) DO NOTHING
    RETURNING id INTO v_id;

    IF v_id IS NOT NULL THEN
      v_created := v_created || jsonb_build_array(jsonb_build_object('id', v_id, 'code', v_rec.code, 'name', v_rec.name));
    END IF;
  END LOOP;

  PERFORM public.ghi_nhat_ky('AUTO_OPEN_MONTHLY_COURSES', 'Class', format('%s-%s', p_year, p_month), v_created);
  RETURN jsonb_build_object('created', v_created, 'regOpenDate', v_open, 'regCloseDate', v_close, 'startDate', v_start, 'endDate', v_end);
END
$$;

-- 4. RPC CHIA ĐỀU PHÂN CÔNG GIÁO VIÊN THEO KHÓA (VD 30 HV / 5 GV = 6 HV/GV)
CREATE OR REPLACE FUNCTION public.phan_cong_chia_deu_theo_khoa(
  p_class_id integer,
  p_teacher_ids integer[] DEFAULT NULL,
  p_only_unassigned boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_admin int := public.yeu_cau_vai_tro('ADMIN');
  v_teachers int[];
  v_tcount int;
  v_enr record;
  v_idx int := 0;
  v_target_tid int;
  v_current_tid int;
  v_assigned int := 0;
  v_unchanged int := 0;
  v_class_code text;
BEGIN
  SELECT code INTO v_class_code FROM public.lop_hoc WHERE id = p_class_id;
  IF v_class_code IS NULL THEN
    PERFORM public.loi('Không tìm thấy khóa học này', 'P0002');
  END IF;

  IF p_teacher_ids IS NOT NULL AND cardinality(p_teacher_ids) > 0 THEN
    SELECT array_agg(t.id ORDER BY t.id)
      INTO v_teachers
      FROM public.ho_so_giao_vien t
      JOIN public.nguoi_dung u ON u.id = t."userId"
      WHERE t.id = ANY (p_teacher_ids) AND u.role = 'TEACHER' AND u."isActive" = true;
  ELSE
    SELECT array_agg(t.id ORDER BY t.id)
      INTO v_teachers
      FROM public.ho_so_giao_vien t
      JOIN public.nguoi_dung u ON u.id = t."userId"
      WHERE u.role = 'TEACHER' AND u."isActive" = true;
  END IF;

  v_tcount := coalesce(cardinality(v_teachers), 0);
  IF v_tcount = 0 THEN
    PERFORM public.loi('Không có giáo viên đang hoạt động nào để phân công');
  END IF;

  FOR v_enr IN
    SELECT e.id
    FROM public.ghi_danh e
    WHERE e."classId" = p_class_id
      AND e.status = 'STUDYING'
      AND (NOT p_only_unassigned OR NOT EXISTS (
        SELECT 1 FROM public.phan_cong_giao_vien a WHERE a."enrollmentId" = e.id AND a."endedAt" IS NULL
      ))
    ORDER BY e.id ASC
  LOOP
    v_target_tid := v_teachers[(v_idx % v_tcount) + 1];
    v_idx := v_idx + 1;

    SELECT "teacherId" INTO v_current_tid
      FROM public.phan_cong_giao_vien
      WHERE "enrollmentId" = v_enr.id AND "endedAt" IS NULL
      LIMIT 1;

    IF v_current_tid = v_target_tid THEN
      v_unchanged := v_unchanged + 1;
      CONTINUE;
    END IF;

    UPDATE public.phan_cong_giao_vien
      SET "endedAt" = now() AT TIME ZONE 'UTC',
          "updatedAt" = now() AT TIME ZONE 'UTC'
      WHERE "enrollmentId" = v_enr.id AND "endedAt" IS NULL;

    INSERT INTO public.phan_cong_giao_vien ("enrollmentId", "teacherId", "assignedById", reason, "createdAt", "updatedAt")
    VALUES (
      v_enr.id, v_target_tid, v_admin,
      format('Chia đều tự động theo khóa %s', v_class_code),
      now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
    );
    v_assigned := v_assigned + 1;
  END LOOP;

  PERFORM public.ghi_nhat_ky(
    'AUTO_ASSIGN_BY_COURSE',
    'Class',
    p_class_id::text,
    jsonb_build_object('classCode', v_class_code, 'teachers', v_teachers, 'assigned', v_assigned, 'unchanged', v_unchanged)
  );

  RETURN jsonb_build_object(
    'classId', p_class_id,
    'classCode', v_class_code,
    'teacherCount', v_tcount,
    'assigned', v_assigned,
    'unchanged', v_unchanged,
    'totalProcessed', v_idx
  );
END
$$;

-- 5. RPC CHUYỂN KHÓA / BẢO LƯU HỌC VIÊN TRONG KHÓA (CHẶN NẾU KHÓA ĐÓNG HOẶC ĐỦ CHỈ TIÊU)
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

  IF v_new_status NOT IN ('STUDYING', 'RESERVED', 'GRADUATED', 'DROPPED') THEN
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

GRANT EXECUTE ON FUNCTION public.khoa_mo_tu_dong_thang(int, int, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.phan_cong_chia_deu_theo_khoa(integer, integer[], boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hoc_vien_chuyen_khoa_bao_luu(integer, integer, text) TO authenticated;
