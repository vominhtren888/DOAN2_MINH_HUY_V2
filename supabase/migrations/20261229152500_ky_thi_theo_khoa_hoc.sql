ALTER TABLE public.ky_thi
  ADD COLUMN IF NOT EXISTS "classId" integer REFERENCES public.lop_hoc(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.json_ky_thi(s public.ky_thi)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT to_jsonb(s) || jsonb_build_object(
    'examDate', public.iso(s."examDate"::timestamp),
    'tuitionDueDate', public.iso(s."tuitionDueDate"::timestamp),
    'createdAt', public.iso(s."createdAt"),
    'updatedAt', public.iso(s."updatedAt"),
    'classId', s."classId",
    'course', (SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name) FROM public.lop_hoc c WHERE c.id = s."classId")
  )
$function$;

CREATE OR REPLACE FUNCTION public.kt_luu(p_id integer, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  s public.ky_thi;
  v_course record;
  grad_exists boolean;
  has_any_grad boolean;
  v_kind_label text;
  v_date_label text;
  v_loc_label text;
  r_stu record;
  r_gv record;
  v_notified_students int := 0;
BEGIN
  IF p_id IS NOT NULL THEN
    SELECT * INTO s FROM public.ky_thi WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;
  END IF;

  s.kind := coalesce((p->>'kind')::public."ExamKind", s.kind);
  IF p ? 'classId' AND nullif(btrim(coalesce(p->>'classId', '')), '') IS NOT NULL THEN
    SELECT id, code, name, "licenseClassCode" INTO v_course
    FROM public.lop_hoc
    WHERE id = (p->>'classId')::int;
    IF v_course.id IS NULL THEN
      PERFORM public.loi('Không tìm thấy khóa học được chọn', 'P0002');
    END IF;
    s."classId" := v_course.id;
    s."licenseClassCode" := v_course."licenseClassCode";
  ELSE
    s."licenseClassCode" := coalesce(p->>'licenseClassCode', s."licenseClassCode");
  END IF;

  s."examDate" := coalesce(left(p->>'examDate', 10)::date, s."examDate");
  s."tuitionDueDate" := coalesce(left(nullif(btrim(coalesce(p->>'tuitionDueDate', '')), ''), 10)::date, s."tuitionDueDate", s."examDate");

  IF p ? 'location' THEN s.location := p->>'location'; END IF;
  IF p ? 'note' THEN s.note := p->>'note'; END IF;
  IF s.kind IS NULL OR s."examDate" IS NULL THEN
    PERFORM public.loi('Thiếu loại kỳ thi hoặc ngày thi');
  END IF;
  IF coalesce(s."licenseClassCode", '') NOT IN ('B', 'C1') THEN
    PERFORM public.loi('Chỉ có hạng B và C1');
  END IF;
  IF s."tuitionDueDate" > s."examDate" THEN
    s."tuitionDueDate" := s."examDate";
  END IF;
  IF length(s.location) > 300 OR length(s.note) > 1000 THEN
    PERFORM public.loi('Nội dung quá dài');
  END IF;

  IF s.kind = 'LICENSING' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.ky_thi g
      WHERE g.kind = 'GRADUATION' AND g."licenseClassCode" = s."licenseClassCode"
    ) INTO has_any_grad;
    IF NOT has_any_grad THEN
      PERFORM public.loi('Cần tạo kỳ Thi tốt nghiệp cho hạng này trước; Thi sát hạch phải cách Thi tốt nghiệp đúng 2 tuần (14 ngày)');
    END IF;
    SELECT EXISTS (
      SELECT 1 FROM public.ky_thi g
      WHERE g.kind = 'GRADUATION'
        AND g."licenseClassCode" = s."licenseClassCode"
        AND s."examDate" = (g."examDate" + 14)
    ) INTO grad_exists;
    IF NOT grad_exists THEN
      PERFORM public.loi('Ngày Thi sát hạch phải cách ngày Thi tốt nghiệp cùng hạng đúng 2 tuần (14 ngày)');
    END IF;
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.ky_thi (kind, "licenseClassCode", "classId", "examDate", "tuitionDueDate", location, note, "createdById")
    VALUES (s.kind, s."licenseClassCode", s."classId", s."examDate", s."tuitionDueDate", nullif(btrim(s.location), ''), nullif(btrim(s.note), ''), me)
    RETURNING * INTO s;
    PERFORM public.ghi_nhat_ky('CREATE_EXAM_SESSION', 'ExamSession', s.id::text, jsonb_build_object('classId', s."classId", 'kind', s.kind));

    IF s."classId" IS NOT NULL THEN
      SELECT id, code, name INTO v_course FROM public.lop_hoc WHERE id = s."classId";
      v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
      v_date_label := to_char(s."examDate", 'DD/MM/YYYY');
      v_loc_label := CASE WHEN nullif(btrim(coalesce(s.location, '')), '') IS NOT NULL THEN ' tại ' || btrim(s.location) ELSE '' END;

      FOR r_stu IN
        SELECT DISTINCT sp."userId"
        FROM public.ghi_danh e
        JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
        WHERE e."classId" = s."classId"
          AND e.status IN ('STUDYING', 'EXAMINING')
      LOOP
        PERFORM public.gui_thong_bao_he_thong(
          me,
          r_stu."userId",
          format('Lịch %s — Khóa %s', v_kind_label, coalesce(v_course.code, '')),
          format('Trung tâm đã tạo kỳ %s cho khóa %s vào ngày %s%s. Vui lòng mở mục Lịch thi để xem chi tiết.',
            v_kind_label, coalesce(v_course.code, ''), v_date_label, v_loc_label)
        );
        v_notified_students := v_notified_students + 1;
      END LOOP;

      FOR r_gv IN
        SELECT DISTINCT gv."userId"
        FROM public.ho_so_giao_vien gv
        WHERE gv.id IN (
          SELECT pc."teacherId"
          FROM public.phan_cong_giao_vien pc
          JOIN public.ghi_danh e ON e.id = pc."enrollmentId"
          WHERE e."classId" = s."classId" AND pc."endedAt" IS NULL
          UNION
          SELECT lt."teacherId"
          FROM public.lich_ly_thuyet lt
          WHERE lt."classId" = s."classId" AND lt.status <> 'CANCELLED'
        )
      LOOP
        PERFORM public.gui_thong_bao_he_thong(
          me,
          r_gv."userId",
          format('Lịch %s khóa %s (%s)', v_kind_label, coalesce(v_course.code, ''), v_date_label),
          format('Khóa %s bạn phụ trách có lịch %s vào ngày %s%s. Lịch thi đã được hiển thị trên trang Thời khóa biểu của bạn.',
            coalesce(v_course.code, ''), v_kind_label, v_date_label, v_loc_label)
        );
      END LOOP;
    END IF;
  ELSE
    UPDATE public.ky_thi
    SET kind = s.kind, "licenseClassCode" = s."licenseClassCode", "classId" = s."classId",
        "examDate" = s."examDate", "tuitionDueDate" = s."tuitionDueDate",
        location = nullif(btrim(s.location), ''), note = nullif(btrim(s.note), ''), "updatedAt" = now()
    WHERE id = p_id RETURNING * INTO s;
    PERFORM public.ghi_nhat_ky('UPDATE_EXAM_SESSION', 'ExamSession', s.id::text, jsonb_build_object('classId', s."classId"));
  END IF;

  RETURN public.json_ky_thi(s) || jsonb_build_object('notifiedStudents', v_notified_students);
END
$function$;
