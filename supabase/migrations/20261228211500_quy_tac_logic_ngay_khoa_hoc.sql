-- Bộ quy tắc logic mốc thời gian áp dụng cho toàn bộ học viên, lớp học và lịch thi:
-- 1. Ngày đăng ký (enrolledAt / registration.createdAt) <= Ngày khai giảng (class.startDate)
-- 2. Ngày khai giảng (class.startDate) < Ngày kết thúc khóa (class.endDate) [mặc định +3 tháng]
-- 3. Ngày kết thúc khóa (class.endDate) <= Ngày thi tốt nghiệp (GRADUATION)
-- 4. Ngày thi sát hạch (LICENSING) = Ngày thi tốt nghiệp (GRADUATION) + 14 ngày (2 tuần)

-- A. Chuẩn hóa dữ liệu hiện có cho toàn bộ lớp học và học viên
UPDATE public.classes
SET "endDate" = ("startDate" + interval '3 months')::date,
    "updatedAt" = now()
WHERE "endDate" IS NULL OR "endDate" <= "startDate";

UPDATE public.enrollments e
SET "enrolledAt" = (cl."startDate" - interval '7 days')::timestamp
FROM public.classes cl
WHERE e."classId" = cl.id
  AND e."enrolledAt"::date > cl."startDate";

UPDATE public.registrations r
SET "createdAt" = (cl."startDate" - interval '7 days')::timestamp
FROM public.enrollments e
JOIN public.classes cl ON cl.id = e."classId"
WHERE e."registrationId" = r.id
  AND r."createdAt"::date > cl."startDate";

-- B. Ràng buộc cứng trên bảng classes: luôn có endDate > startDate
ALTER TABLE public.classes DROP CONSTRAINT IF EXISTS classes_dates_logic_check;
ALTER TABLE public.classes
  ADD CONSTRAINT classes_dates_logic_check CHECK ("endDate" IS NOT NULL AND "endDate" > "startDate");

-- C. Trigger bảo vệ cho toàn bộ bảng enrollments: Ngày đăng ký <= Ngày khai giảng của lớp
CREATE OR REPLACE FUNCTION public.kiem_tra_logic_ngay_ghi_danh()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE cl_start date;
BEGIN
  IF NEW."classId" IS NOT NULL THEN
    SELECT "startDate" INTO cl_start FROM public.classes WHERE id = NEW."classId";
    IF cl_start IS NOT NULL AND NEW."enrolledAt"::date > cl_start THEN
      RAISE EXCEPTION 'Ngày đăng ký (%) phải trước hoặc bằng ngày khai giảng của lớp (%)',
        to_char(NEW."enrolledAt"::date, 'DD/MM/YYYY'), to_char(cl_start, 'DD/MM/YYYY')
        USING ERRCODE = '22000';
    END IF;
  END IF;
  RETURN NEW;
END $function$;

REVOKE ALL ON FUNCTION public.kiem_tra_logic_ngay_ghi_danh() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_enrollments_logic_ngay ON public.enrollments;
CREATE TRIGGER trg_enrollments_logic_ngay
  BEFORE INSERT OR UPDATE OF "classId", "enrolledAt" ON public.enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.kiem_tra_logic_ngay_ghi_danh();

-- D. Cập nhật lop_luu: luôn đảm bảo endDate > startDate (mặc định +3 tháng) và không đẩy startDate về trước ngày đăng ký học viên
CREATE OR REPLACE FUNCTION public.lop_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_code text := upper(btrim(p->>'code'));
  v_name text := btrim(p->>'name');
  v_hang text := p->>'licenseClassCode';
  v_ngay date;
  v_ket_thuc date;
  max_dk date;
  moi int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF coalesce(v_code, '') !~ '^[A-Z0-9-]{2,20}$' THEN PERFORM public.loi('Mã lớp gồm 2 đến 20 chữ, số hoặc gạch nối'); END IF;
  IF coalesce(v_name, '') = '' OR length(v_name) > 100 THEN PERFORM public.loi('Chưa nhập tên lớp'); END IF;
  IF coalesce(v_hang, '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  BEGIN v_ngay := left(p->>'startDate', 10)::date; EXCEPTION WHEN others THEN v_ngay := NULL; END;
  IF v_ngay IS NULL THEN PERFORM public.loi('Ngày khai giảng không hợp lệ'); END IF;

  IF nullif(btrim(coalesce(p->>'endDate', '')), '') IS NOT NULL THEN
    BEGIN v_ket_thuc := left(p->>'endDate', 10)::date; EXCEPTION WHEN others THEN v_ket_thuc := NULL; END;
    IF v_ket_thuc IS NULL OR v_ket_thuc <= v_ngay THEN
      PERFORM public.loi('Ngày kết thúc khóa phải sau ngày khai giảng');
    END IF;
  ELSE
    v_ket_thuc := (v_ngay + interval '3 months')::date;
  END IF;

  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.classes (code, name, "licenseClassCode", "startDate", "endDate")
      VALUES (v_code, v_name, v_hang, v_ngay, v_ket_thuc)
      RETURNING id INTO moi;
    ELSE
      SELECT max("enrolledAt"::date) INTO max_dk FROM public.enrollments WHERE "classId" = p_id;
      IF max_dk IS NOT NULL AND v_ngay < max_dk THEN
        PERFORM public.loi(format('Ngày khai giảng không được trước ngày đăng ký (%s) của học viên trong lớp', to_char(max_dk, 'DD/MM/YYYY')));
      END IF;
      UPDATE public.classes c
      SET code = v_code, name = v_name, "licenseClassCode" = v_hang,
          "startDate" = v_ngay, "endDate" = v_ket_thuc, "updatedAt" = now()
      WHERE c.id = p_id AND (c."licenseClassCode" = v_hang OR NOT EXISTS (SELECT 1 FROM public.enrollments e WHERE e."classId" = c.id))
      RETURNING c.id INTO moi;
      IF moi IS NULL THEN PERFORM public.loi('Không sửa được: lớp không tồn tại, hoặc đã có học viên nên không đổi hạng', '23505'); END IF;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    IF SQLERRM LIKE 'Không sửa được%' THEN RAISE; END IF;
    PERFORM public.loi('Mã lớp đã có', '23505');
  END;
  RETURN jsonb_build_object('id', moi);
END $function$;

-- E. Cập nhật ho_so_ghi_danh: chỉ cho xếp vào lớp có ngày khai giảng >= ngày đăng ký của hồ sơ
CREATE OR REPLACE FUNCTION public.ho_so_ghi_danh(p_id integer, p_class_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE r record; cl record; v_student int;
BEGIN
  IF public.auth_role() <> 'ADMIN' THEN RAISE EXCEPTION 'Chỉ ADMIN được xếp lớp' USING ERRCODE = '42501'; END IF;
  SELECT g.status, g.email, g."createdAt", c."licenseClassCode" INTO r
  FROM public.registrations g JOIN public.courses c ON c.id = g."courseId"
  WHERE g.id = p_id FOR UPDATE OF g;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  IF r.status <> 'APPROVED' THEN RAISE EXCEPTION 'Hồ sơ phải được duyệt trước khi xếp lớp'; END IF;

  SELECT id, "licenseClassCode", "startDate", "endDate" INTO cl
  FROM public.classes WHERE id = p_class_id;
  IF NOT FOUND OR cl."licenseClassCode" <> r."licenseClassCode" THEN
    RAISE EXCEPTION 'Lớp không đúng hạng của hồ sơ';
  END IF;
  IF r."createdAt"::date > cl."startDate" THEN
    RAISE EXCEPTION 'Ngày đăng ký (%) sau ngày khai giảng của lớp (%). Hãy chọn lớp khai giảng từ ngày đăng ký trở đi.',
      to_char(r."createdAt"::date, 'DD/MM/YYYY'), to_char(cl."startDate", 'DD/MM/YYYY');
  END IF;

  SELECT s.id INTO v_student FROM public.student_profiles s JOIN public.users u ON u.id = s."userId" WHERE u.email = r.email AND u.role = 'STUDENT' LIMIT 1;
  IF v_student IS NULL THEN RAISE EXCEPTION 'Tạo tài khoản học viên trước đã'; END IF;
  PERFORM public.ho_so_chuyen(p_id, 'APPROVED', 'ASSIGNED', NULL);
  INSERT INTO public.enrollments ("studentId", "registrationId", "classId", "enrolledAt")
  VALUES (v_student, p_id, p_class_id, r."createdAt");
END $function$;

-- F. Cập nhật kt_them và gv_de_xuat_lich_thi: kiểm tra Ngày thi >= Ngày kết thúc khóa học
CREATE OR REPLACE FUNCTION public.kt_them(p_session integer, p_enrollment integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  s public.exam_sessions;
  h record;
  x public.exam_registrations;
  dk jsonb;
  v_kind_label text;
BEGIN
  SELECT * INTO s FROM public.exam_sessions WHERE id = p_session;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;

  SELECT e.status, e."enrolledAt", r.id reg, r."feeSchedule" lich, r."installment2DueDate" han,
         c."licenseClassCode" code, sp."userId" student_user_id,
         cl."startDate" class_start, cl."endDate" class_end
  INTO h
  FROM public.enrollments e
  JOIN public.student_profiles sp ON sp.id = e."studentId"
  JOIN public.registrations r ON r.id = e."registrationId"
  JOIN public.courses c ON c.id = r."courseId"
  LEFT JOIN public.classes cl ON cl.id = e."classId"
  WHERE e.id = p_enrollment;

  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code <> s."licenseClassCode" THEN PERFORM public.loi('Học viên không đúng hạng của kỳ thi'); END IF;
  IF h.status::text NOT IN ('STUDYING', 'COMPLETED', 'EXAMINING') THEN PERFORM public.loi('Học viên không ở trạng thái được dự thi'); END IF;

  IF h.class_end IS NOT NULL AND s."examDate" < h.class_end THEN
    PERFORM public.loi(format('Ngày thi (%s) phải từ ngày kết thúc khóa học (%s) trở đi.',
      to_char(s."examDate", 'DD/MM/YYYY'), to_char(h.class_end, 'DD/MM/YYYY')));
  END IF;
  IF h.class_start IS NOT NULL AND s."examDate" <= h.class_start THEN
    PERFORM public.loi('Ngày thi phải sau ngày khai giảng khóa học.');
  END IF;

  dk := public.kiem_tra_dieu_kien_enrollment(p_enrollment);
  IF NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên không thể sắp vào lịch thi.');
  END IF;

  IF h.han IS NULL AND cardinality(h.lich) >= 2 THEN
    UPDATE public.registrations SET "installment2DueDate" = s."tuitionDueDate" WHERE id = h.reg;
  END IF;

  BEGIN
    INSERT INTO public.exam_registrations (
      "sessionId", "enrollmentId", status, "approvedById", "approvedAt", "eligibilitySnapshot"
    )
    VALUES (
      p_session, p_enrollment, 'APPROVED'::public."ExamRegStatus", me, now(), dk
    )
    RETURNING * INTO x;
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Học viên đã có trong kỳ thi này', '23505');
  END;

  PERFORM public.ghi_nhat_ky('ADD_EXAM_REGISTRATION', 'ExamRegistration', x.id::text, jsonb_build_object('sessionId', p_session, 'enrollmentId', p_enrollment));

  v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
  PERFORM public.gui_thong_bao_he_thong(
    me,
    h.student_user_id,
    format('Bạn đã được xếp lịch %s hạng %s', lower(v_kind_label), s."licenseClassCode"),
    format('Admin đã xếp lịch %s hạng %s cho bạn vào ngày %s%s. Vui lòng xem chi tiết tại mục Lịch thi.',
      v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'),
      CASE WHEN s.location IS NOT NULL THEN ' tại ' || s.location ELSE '' END)
  );

  RETURN public.json_dang_ky_thi(x);
END $function$;

CREATE OR REPLACE FUNCTION public.gv_de_xuat_lich_thi(p_session integer, p_enrollment integer, p_comment text DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  s public.exam_sessions;
  h record;
  x public.exam_registrations;
  dk jsonb;
  admin_rec record;
  v_kind_label text;
BEGIN
  IF length(coalesce(p_comment, '')) > 1000 THEN PERFORM public.loi('Nhận xét tối đa 1000 ký tự'); END IF;
  IF NOT coalesce(public.la_giao_vien_cua(p_enrollment), false) THEN
    PERFORM public.loi('Bạn chỉ được đề xuất lịch thi cho học viên mình phụ trách', '42501');
  END IF;

  SELECT * INTO s FROM public.exam_sessions WHERE id = p_session;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;

  SELECT e.status, r.id reg, r."feeSchedule" lich, r."installment2DueDate" han,
         c."licenseClassCode" code, u.name student_name,
         cl."startDate" class_start, cl."endDate" class_end
  INTO h
  FROM public.enrollments e
  JOIN public.student_profiles sp ON sp.id = e."studentId"
  JOIN public.users u ON u.id = sp."userId"
  JOIN public.registrations r ON r.id = e."registrationId"
  JOIN public.courses c ON c.id = r."courseId"
  LEFT JOIN public.classes cl ON cl.id = e."classId"
  WHERE e.id = p_enrollment;

  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code <> s."licenseClassCode" THEN PERFORM public.loi('Học viên không đúng hạng của kỳ thi'); END IF;
  IF h.status::text NOT IN ('STUDYING', 'COMPLETED', 'EXAMINING') THEN PERFORM public.loi('Học viên không ở trạng thái được dự thi'); END IF;

  IF h.class_end IS NOT NULL AND s."examDate" < h.class_end THEN
    PERFORM public.loi(format('Ngày thi (%s) phải từ ngày kết thúc khóa học (%s) trở đi.',
      to_char(s."examDate", 'DD/MM/YYYY'), to_char(h.class_end, 'DD/MM/YYYY')));
  END IF;

  dk := public.kiem_tra_dieu_kien_enrollment(p_enrollment);
  IF NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên không được sắp vào lịch thi. Học viên phải tiếp tục ôn tập.');
  END IF;

  IF h.han IS NULL AND cardinality(h.lich) >= 2 THEN
    UPDATE public.registrations SET "installment2DueDate" = s."tuitionDueDate" WHERE id = h.reg;
  END IF;

  BEGIN
    INSERT INTO public.exam_registrations (
      "sessionId", "enrollmentId", status, "teacherReadinessConfirmed",
      "teacherComment", "teacherConfirmedById", "teacherConfirmedAt", "eligibilitySnapshot"
    )
    VALUES (
      p_session, p_enrollment, 'PENDING'::public."ExamRegStatus", true,
      nullif(btrim(p_comment), ''), me, now(), dk
    )
    RETURNING * INTO x;
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Học viên đã được đề xuất vào kỳ thi này', '23505');
  END;

  PERFORM public.ghi_nhat_ky('PROPOSE_EXAM_REGISTRATION', 'ExamRegistration', x.id::text, jsonb_build_object('sessionId', p_session, 'enrollmentId', p_enrollment));

  v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
  FOR admin_rec IN SELECT id FROM public.users WHERE role = 'ADMIN' AND "isActive" LOOP
    PERFORM public.gui_thong_bao_he_thong(
      me,
      admin_rec.id,
      format('Đề xuất lịch thi mới: %s', h.student_name),
      format('Giáo viên đã đề xuất học viên %s (đủ 100%% 3 điều kiện) vào kỳ %s hạng %s ngày %s. Vui lòng vào Lịch thi & Kỳ thi để duyệt.',
        h.student_name, v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'))
    );
  END LOOP;

  RETURN public.json_dang_ky_thi(x);
END $function$;
