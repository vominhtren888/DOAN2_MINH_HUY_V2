-- ============================================================================
-- Siết chặt ràng buộc: Khóa sau phải trùng hạng bằng & hộp số với khóa trước
--   1. Cập nhật admin_ghep_thi_lai_vao_khoa:
--        - Đối chiếu hạng & hộp số khóa trước (ưu tiên lop_hoc gốc e."classId", fallback khoa_hoc).
--        - Dùng IS DISTINCT FROM (không bỏ qua NULL).
--        - Trả thông báo lỗi tiếng Việt rõ ràng khi khác hạng hoặc khác hộp số.
--   2. Cập nhật admin_doi_chua_du_dieu_kien_khoa_sau:
--        - Dùng cùng chuẩn kiểm tra chặt chẽ & thông báo lỗi rõ ràng.
--   3. Cập nhật kt_them:
--        - Kiểm tra cả transmission khi kỳ thi gắn với lớp học cụ thể (ky_thi.classId).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_doi_chua_du_dieu_kien_khoa_sau(
  p_reg_id integer,
  p_actor_id integer,
  p_target_class_id integer DEFAULT NULL,
  p_note text DEFAULT NULL
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  x public.dang_ky_du_thi;
  s public.ky_thi;
  e public.ghi_danh;
  v_course record;
  v_elig jsonb;
  v_missing text[] := ARRAY[]::text[];
  v_missing_text text;
  v_user_id int;
  v_stu_class_code text;
  v_stu_tx public."Transmission";
  v_target_code text := NULL;
  v_note text;
BEGIN
  IF p_actor_id IS NULL THEN
    PERFORM public.loi('Thiếu thông tin Admin thực hiện');
  END IF;

  SELECT * INTO x FROM public.dang_ky_du_thi WHERE id = p_reg_id FOR UPDATE;
  IF x.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ dự thi này', 'P0002');
  END IF;
  IF x.result IS NOT NULL THEN
    PERFORM public.loi('Hồ sơ này đã được ghi kết quả Đậu/Trượt, không thể dời theo diện chưa đủ điều kiện.');
  END IF;

  SELECT * INTO s FROM public.ky_thi WHERE id = x."sessionId";
  SELECT * INTO e FROM public.ghi_danh WHERE id = x."enrollmentId" FOR UPDATE;

  SELECT sp."userId",
         coalesce(cl_old."licenseClassCode", k."licenseClassCode"),
         coalesce(cl_old.transmission, k.transmission)
  INTO v_user_id, v_stu_class_code, v_stu_tx
  FROM public.ho_so_hoc_vien sp
  JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
  JOIN public.khoa_hoc k ON k.id = r."courseId"
  LEFT JOIN public.lop_hoc cl_old ON cl_old.id = e."classId"
  WHERE sp.id = e."studentId";

  v_elig := public.kiem_tra_dieu_kien_enrollment(e.id);
  IF coalesce((v_elig->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên đã đạt đủ 100% cả 4 điều kiện dự thi. Vui lòng điểm danh Đã thi và nhập kết quả bình thường.');
  END IF;

  IF NOT coalesce((v_elig->'theory'->>'ok')::boolean, false) THEN
    v_missing := array_append(v_missing, format('Lý thuyết (%s/%s đề đạt)', coalesce(v_elig->'theory'->>'done', '0'), coalesce(v_elig->'theory'->>'total', '20')));
  END IF;
  IF NOT coalesce((v_elig->'dat'->>'kmOk')::boolean, false) THEN
    v_missing := array_append(v_missing, format('DAT quãng đường (%s/%s km)', coalesce(v_elig->'dat'->>'km', '0'), coalesce(v_elig->'dat'->>'minKm', '0')));
  END IF;
  IF NOT coalesce((v_elig->'dat'->>'nightOk')::boolean, false) THEN
    v_missing := array_append(v_missing, format('DAT ban đêm (%s/%s giờ)', coalesce(v_elig->'dat'->>'nightHours', '0'), coalesce(v_elig->'dat'->>'minNightHours', '2')));
  END IF;
  IF NOT coalesce((v_elig->'saHinh'->>'ok')::boolean, false) THEN
    v_missing := array_append(v_missing, format('Sa hình (%s/%s giờ)', coalesce(v_elig->'saHinh'->>'hours', '0'), coalesce(v_elig->'saHinh'->>'minHours', '2')));
  END IF;
  v_missing_text := array_to_string(v_missing, ', ');

  IF p_target_class_id IS NOT NULL THEN
    IF e."classId" = p_target_class_id THEN
      PERFORM public.loi('Không thể dời học viên vào chính khóa gốc.');
    END IF;
    SELECT id, code, name, "licenseClassCode", transmission
    INTO v_course
    FROM public.lop_hoc
    WHERE id = p_target_class_id;
    IF v_course.id IS NULL THEN
      PERFORM public.loi('Không tìm thấy khóa học đích.', 'P0002');
    END IF;
    IF v_course."licenseClassCode" IS DISTINCT FROM v_stu_class_code
       OR v_course.transmission IS DISTINCT FROM v_stu_tx THEN
      PERFORM public.loi(format(
        'Sai hạng khóa học: Học viên thuộc khóa trước hạng %s (%s), không thể chuyển vào khóa %s hạng %s (%s). Khóa sau bắt buộc phải trùng hạng bằng và hộp số với khóa trước.',
        coalesce(v_stu_class_code, '?'),
        CASE WHEN v_stu_tx = 'AUTO' THEN 'số tự động' WHEN v_stu_tx = 'MANUAL' THEN 'số sàn' ELSE 'chưa rõ' END,
        v_course.code,
        coalesce(v_course."licenseClassCode", '?'),
        CASE WHEN v_course.transmission = 'AUTO' THEN 'số tự động' WHEN v_course.transmission = 'MANUAL' THEN 'số sàn' ELSE 'chưa rõ' END
      ));
    END IF;
    v_target_code := v_course.code;
  END IF;

  v_note := format('Chưa đủ 100%% 4 điều kiện dự thi (%s) — dời qua khóa sau%s',
    v_missing_text,
    CASE WHEN nullif(btrim(coalesce(p_note, '')), '') IS NOT NULL THEN ' · ' || btrim(p_note) ELSE '' END);

  UPDATE public.dang_ky_du_thi
  SET status = 'REJECTED'::public."ExamRegStatus",
      attended = false,
      "resultNote" = v_note,
      "resultRecordedById" = p_actor_id,
      "updatedAt" = now()
  WHERE id = p_reg_id;

  IF s.kind = 'GRADUATION' THEN
    UPDATE public.dang_ky_du_thi r
    SET status = 'REJECTED'::public."ExamRegStatus",
        attended = false,
        "resultNote" = 'Hoãn Thi sát hạch do chưa đủ 100% 4 điều kiện dự Thi tốt nghiệp — dời qua khóa sau',
        "updatedAt" = now()
    FROM public.ky_thi k
    WHERE r."sessionId" = k.id
      AND r."enrollmentId" = e.id
      AND k.kind = 'LICENSING'
      AND k."examDate" >= s."examDate"
      AND r.result IS NULL
      AND r.status IN ('PENDING', 'APPROVED');
  END IF;

  IF e.status::text NOT IN ('LICENSED', 'DROPPED') THEN
    UPDATE public.ghi_danh
    SET status = 'COMPLETED'::public."TrainingStatus",
        "endedAt" = COALESCE("endedAt", now()),
        "retakeKind" = s.kind,
        "retakeReason" = 'INELIGIBLE',
        "retakeClassId" = p_target_class_id,
        "retakeAssignedAt" = CASE WHEN p_target_class_id IS NOT NULL THEN now() ELSE NULL END,
        "updatedAt" = now()
    WHERE id = e.id;
  END IF;

  PERFORM public.gui_thong_bao_he_thong(
    p_actor_id,
    v_user_id,
    format('Hoãn %s (%s): Chưa đủ 100%% 4 điều kiện — Dời khóa sau',
      CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END,
      to_char(s."examDate", 'DD/MM/YYYY')),
    format('Bạn chưa hoàn thành 100%% cả 4 điều kiện dự thi (còn thiếu: %s) nên chưa được dự kỳ %s ngày %s. Hồ sơ đã được chuyển sang diện dời khóa sau%s — vui lòng hoàn thành đủ 4 điều kiện để dự thi ở khóa tiếp theo.',
      v_missing_text,
      CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END,
      to_char(s."examDate", 'DD/MM/YYYY'),
      CASE WHEN v_target_code IS NOT NULL THEN format(' (khóa %s)', v_target_code) ELSE '' END)
  );

  INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after)
  VALUES (
    p_actor_id,
    'ADMIN_DEFER_INELIGIBLE_EXAM',
    'ExamRegistration',
    p_reg_id::text,
    jsonb_build_object(
      'enrollmentId', e.id,
      'missing', v_missing,
      'targetClassId', p_target_class_id,
      'targetClassCode', v_target_code
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'enrollmentId', e.id,
    'retakeKind', s.kind,
    'retakeReason', 'INELIGIBLE',
    'missingText', v_missing_text,
    'targetClassCode', v_target_code
  );
END $function$;

CREATE OR REPLACE FUNCTION public.admin_ghep_thi_lai_vao_khoa(
  p_enrollment_ids integer[],
  p_class_id integer,
  p_actor_id integer
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_course record;
  v_enr_id int;
  v_e public.ghi_danh;
  v_user_id int;
  v_stu_class_code text;
  v_stu_tx public."Transmission";
  v_kind public."ExamKind";
  v_reason text;
  v_last_fail record;
  v_upcoming_session public.ky_thi;
  v_carry_theory public."ExamResult";
  v_carry_sahinh public."ExamResult";
  v_failed_parts text;
  v_practice_word text;
  v_kind_label text;
  v_comment text;
  v_assigned int := 0;
  v_scheduled int := 0;
  v_skipped jsonb := '[]'::jsonb;
BEGIN
  IF p_actor_id IS NULL THEN
    PERFORM public.loi('Thiếu thông tin Admin thực hiện');
  END IF;

  SELECT id, code, name, "licenseClassCode", transmission, status
  INTO v_course
  FROM public.lop_hoc
  WHERE id = p_class_id;

  IF v_course.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy khóa học đích', 'P0002');
  END IF;
  IF v_course.status::text NOT IN ('OPEN', 'UPCOMING', 'IN_PROGRESS') THEN
    PERFORM public.loi('Chỉ chuyển được học viên vào khóa mới mở hoặc đang học hiện tại.');
  END IF;

  IF p_enrollment_ids IS NULL OR cardinality(p_enrollment_ids) = 0 THEN
    RETURN jsonb_build_object('assignedCount', 0, 'scheduledCount', 0, 'skipped', '[]'::jsonb, 'courseCode', v_course.code);
  END IF;

  FOREACH v_enr_id IN ARRAY p_enrollment_ids LOOP
    SELECT * INTO v_e FROM public.ghi_danh WHERE id = v_enr_id FOR UPDATE;
    IF v_e.id IS NULL THEN
      v_skipped := v_skipped || jsonb_build_object('enrollmentId', v_enr_id, 'reason', 'Không tìm thấy ghi danh');
      CONTINUE;
    END IF;
    IF v_e.status::text IN ('LICENSED', 'DROPPED') THEN
      v_skipped := v_skipped || jsonb_build_object('enrollmentId', v_enr_id, 'reason', 'Học viên đã cấp bằng hoặc đã nghỉ học');
      CONTINUE;
    END IF;
    IF v_e."classId" = p_class_id THEN
      v_skipped := v_skipped || jsonb_build_object('enrollmentId', v_enr_id, 'reason', 'Không thể chuyển vào chính khóa gốc');
      CONTINUE;
    END IF;

    SELECT sp."userId",
           coalesce(cl_old."licenseClassCode", k."licenseClassCode"),
           coalesce(cl_old.transmission, k.transmission)
    INTO v_user_id, v_stu_class_code, v_stu_tx
    FROM public.ho_so_hoc_vien sp
    JOIN public.ho_so_dang_ky r ON r.id = v_e."registrationId"
    JOIN public.khoa_hoc k ON k.id = r."courseId"
    LEFT JOIN public.lop_hoc cl_old ON cl_old.id = v_e."classId"
    WHERE sp.id = v_e."studentId";

    IF v_course."licenseClassCode" IS DISTINCT FROM v_stu_class_code
       OR v_course.transmission IS DISTINCT FROM v_stu_tx THEN
      v_skipped := v_skipped || jsonb_build_object(
        'enrollmentId', v_enr_id,
        'reason', format(
          'Sai hạng khóa học: Học viên thuộc khóa trước hạng %s (%s), không thể chuyển vào khóa %s hạng %s (%s). Khóa sau bắt buộc phải trùng hạng bằng và hộp số với khóa trước.',
          coalesce(v_stu_class_code, '?'),
          CASE WHEN v_stu_tx = 'AUTO' THEN 'số tự động' WHEN v_stu_tx = 'MANUAL' THEN 'số sàn' ELSE 'chưa rõ' END,
          v_course.code,
          coalesce(v_course."licenseClassCode", '?'),
          CASE WHEN v_course.transmission = 'AUTO' THEN 'số tự động' WHEN v_course.transmission = 'MANUAL' THEN 'số sàn' ELSE 'chưa rõ' END
        )
      );
      CONTINUE;
    END IF;

    v_kind := v_e."retakeKind";
    v_reason := coalesce(v_e."retakeReason", 'FAILED');
    IF v_kind IS NULL THEN
      IF EXISTS (
        SELECT 1 FROM public.dang_ky_du_thi d JOIN public.ky_thi k ON k.id = d."sessionId"
        WHERE d."enrollmentId" = v_enr_id AND d.status = 'APPROVED' AND d.result = 'PASSED' AND k.kind = 'GRADUATION'
      ) AND EXISTS (
        SELECT 1 FROM public.dang_ky_du_thi d JOIN public.ky_thi k ON k.id = d."sessionId"
        WHERE d."enrollmentId" = v_enr_id AND d.status = 'APPROVED' AND d.result = 'RETAKE' AND k.kind = 'LICENSING'
      ) THEN
        v_kind := 'LICENSING'::public."ExamKind";
        v_reason := 'FAILED';
      ELSIF EXISTS (
        SELECT 1 FROM public.dang_ky_du_thi d JOIN public.ky_thi k ON k.id = d."sessionId"
        WHERE d."enrollmentId" = v_enr_id AND d.status = 'APPROVED' AND d.result = 'RETAKE' AND k.kind = 'GRADUATION'
      ) THEN
        v_kind := 'GRADUATION'::public."ExamKind";
        v_reason := 'FAILED';
      END IF;
    END IF;

    IF v_kind IS NULL THEN
      v_skipped := v_skipped || jsonb_build_object('enrollmentId', v_enr_id, 'reason', 'Học viên chưa ở trạng thái chờ dời/thi lại');
      CONTINUE;
    END IF;

    SELECT d."theoryResult", d."saHinhResult", k."examDate"
    INTO v_last_fail
    FROM public.dang_ky_du_thi d
    JOIN public.ky_thi k ON k.id = d."sessionId"
    WHERE d."enrollmentId" = v_enr_id
      AND d.status = 'APPROVED'
      AND d.result = 'RETAKE'
      AND k.kind = v_kind
    ORDER BY k."examDate" DESC, d.id DESC
    LIMIT 1;

    UPDATE public.ghi_danh
    SET "retakeClassId" = p_class_id,
        "retakeKind" = v_kind,
        "retakeReason" = v_reason,
        "retakeAssignedAt" = now(),
        "updatedAt" = now()
    WHERE id = v_enr_id;

    v_assigned := v_assigned + 1;
    v_kind_label := CASE WHEN v_kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
    v_practice_word := CASE WHEN v_kind = 'GRADUATION' THEN 'Thực hành (Sa hình)' ELSE 'Thực hành' END;

    SELECT k.* INTO v_upcoming_session
    FROM public.ky_thi k
    WHERE k."classId" = p_class_id
      AND k.kind = v_kind
      AND (v_reason = 'INELIGIBLE' OR v_last_fail."examDate" IS NULL OR k."examDate" > v_last_fail."examDate")
    ORDER BY k."examDate" ASC, k.id ASC
    LIMIT 1;

    IF v_upcoming_session.id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.dang_ky_du_thi ex
      WHERE ex."sessionId" = v_upcoming_session.id AND ex."enrollmentId" = v_enr_id
    ) THEN
      v_carry_theory := NULL;
      v_carry_sahinh := NULL;
      v_failed_parts := NULL;

      IF v_reason = 'INELIGIBLE' THEN
        v_comment := format('Dời thi %s chung khóa %s do chưa đủ 4 điều kiện (cần hoàn thành 100%% trước ngày thi)', lower(v_kind_label), v_course.code);
      ELSE
        v_carry_theory := CASE WHEN v_last_fail."theoryResult" = 'PASSED' THEN 'PASSED'::public."ExamResult" ELSE NULL END;
        v_carry_sahinh := CASE WHEN v_last_fail."saHinhResult" = 'PASSED' THEN 'PASSED'::public."ExamResult" ELSE NULL END;
        IF v_last_fail."theoryResult" = 'RETAKE' AND v_last_fail."saHinhResult" = 'RETAKE' THEN
          v_failed_parts := format('Lý thuyết và %s', v_practice_word);
        ELSIF v_last_fail."theoryResult" = 'RETAKE' THEN
          v_failed_parts := 'Lý thuyết';
        ELSIF v_last_fail."saHinhResult" = 'RETAKE' THEN
          v_failed_parts := v_practice_word;
        ELSE
          v_failed_parts := v_kind_label;
        END IF;
        v_comment := format('Thi lại phần %s (%s) chung khóa %s (chỉ thi lại phần rớt, không học lại)',
          v_failed_parts, v_kind_label, v_course.code);
      END IF;

      INSERT INTO public.dang_ky_du_thi (
        "sessionId", "enrollmentId", status, "approvedById", "approvedAt",
        "teacherComment", "theoryResult", "saHinhResult"
      )
      VALUES (
        v_upcoming_session.id, v_enr_id, 'APPROVED'::public."ExamRegStatus",
        p_actor_id, now(), v_comment, v_carry_theory, v_carry_sahinh
      );

      v_scheduled := v_scheduled + 1;

      PERFORM public.gui_thong_bao_he_thong(
        p_actor_id,
        v_user_id,
        format('Đã chuyển vào khóa %s (%s %s)', v_course.code,
          CASE WHEN v_reason = 'INELIGIBLE' THEN 'dời thi' ELSE 'thi lại' END,
          to_char(v_upcoming_session."examDate", 'DD/MM/YYYY')),
        CASE
          WHEN v_reason = 'INELIGIBLE' THEN
            format('Admin đã chuyển bạn vào khóa %s để dự kỳ %s ngày %s%s. Vui lòng hoàn thành đủ 100%% 4 điều kiện trước ngày thi.',
              v_course.code, v_kind_label, to_char(v_upcoming_session."examDate", 'DD/MM/YYYY'),
              CASE WHEN nullif(btrim(coalesce(v_upcoming_session.location, '')), '') IS NOT NULL THEN ' tại ' || btrim(v_upcoming_session.location) ELSE '' END)
          ELSE
            format('Admin đã chuyển bạn vào khóa %s để thi lại chung kỳ %s%s vào ngày %s%s (rớt phần nào thi lại phần đó, không cần học lại).',
              v_course.code, v_kind_label,
              CASE WHEN v_failed_parts IS NOT NULL THEN format(' (phần %s)', v_failed_parts) ELSE '' END,
              to_char(v_upcoming_session."examDate", 'DD/MM/YYYY'),
              CASE WHEN nullif(btrim(coalesce(v_upcoming_session.location, '')), '') IS NOT NULL THEN ' tại ' || btrim(v_upcoming_session.location) ELSE '' END)
        END
      );
    ELSE
      PERFORM public.gui_thong_bao_he_thong(
        p_actor_id,
        v_user_id,
        format('Đã chuyển vào khóa %s để %s %s', v_course.code,
          CASE WHEN v_reason = 'INELIGIBLE' THEN 'dời thi' ELSE 'thi lại' END,
          lower(v_kind_label)),
        CASE
          WHEN v_reason = 'INELIGIBLE' THEN
            format('Admin đã chuyển bạn vào khóa %s để dự kỳ %s. Vui lòng hoàn thành đủ 100%% 4 điều kiện trước ngày thi của khóa mới.', v_course.code, v_kind_label)
          ELSE
            format('Admin đã chuyển bạn vào khóa %s để thi lại chung kỳ %s (rớt phần nào thi lại phần đó, không cần học lại). Bạn sẽ nhận thông báo ngày thi ngay khi khóa mở lịch thi.', v_course.code, v_kind_label)
        END
      );
    END IF;

    INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after)
    VALUES (
      p_actor_id,
      'ASSIGN_RETAKE_TO_COURSE',
      'Enrollment',
      v_enr_id::text,
      jsonb_build_object('retakeClassId', p_class_id, 'retakeClassCode', v_course.code, 'retakeKind', v_kind, 'retakeReason', v_reason)
    );
  END LOOP;

  RETURN jsonb_build_object(
    'assignedCount', v_assigned,
    'scheduledCount', v_scheduled,
    'courseCode', v_course.code,
    'skipped', v_skipped
  );
END $function$;

CREATE OR REPLACE FUNCTION public.kt_them(p_session integer, p_enrollment integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  s public.ky_thi;
  h record;
  x public.dang_ky_du_thi;
  dk jsonb;
  v_session_tx public."Transmission";
  v_session_class_code text;
  v_kind_label text;
  v_passed_grad boolean;
  v_passed_lic boolean;
  v_latest_grad record;
  v_prev_fail record;
  v_is_retake boolean := false;
  v_comment text := NULL;
  v_carry_theory public."ExamResult" := NULL;
  v_carry_sahinh public."ExamResult" := NULL;
  v_failed_parts text;
BEGIN
  SELECT * INTO s FROM public.ky_thi WHERE id = p_session;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;

  SELECT e.status, e."enrolledAt", r.id reg, r."feeSchedule" lich, r."installment2DueDate" han,
         coalesce(cl."licenseClassCode", c."licenseClassCode") code,
         coalesce(cl.transmission, c.transmission) tx,
         sp."userId" student_user_id,
         cl."startDate" class_start, cl."endDate" class_end
  INTO h
  FROM public.ghi_danh e
  JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
  JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
  JOIN public.khoa_hoc c ON c.id = r."courseId"
  LEFT JOIN public.lop_hoc cl ON cl.id = e."classId"
  WHERE e.id = p_enrollment;

  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code IS DISTINCT FROM s."licenseClassCode" THEN
    PERFORM public.loi(format(
      'Sai hạng khóa học: Học viên thuộc hạng %s (%s), không thể xếp vào kỳ thi hạng %s.',
      coalesce(h.code, '?'),
      CASE WHEN h.tx = 'AUTO' THEN 'số tự động' WHEN h.tx = 'MANUAL' THEN 'số sàn' ELSE 'chưa rõ' END,
      coalesce(s."licenseClassCode", '?')
    ));
  END IF;

  IF s."classId" IS NOT NULL THEN
    SELECT code, transmission INTO v_session_class_code, v_session_tx
    FROM public.lop_hoc WHERE id = s."classId";
    IF v_session_tx IS DISTINCT FROM h.tx THEN
      PERFORM public.loi(format(
        'Sai hộp số: Học viên thuộc hạng %s (%s), không thể xếp vào kỳ thi của khóa %s (%s). Khóa sau bắt buộc trùng hạng bằng và hộp số với khóa trước.',
        coalesce(h.code, '?'),
        CASE WHEN h.tx = 'AUTO' THEN 'số tự động' WHEN h.tx = 'MANUAL' THEN 'số sàn' ELSE 'chưa rõ' END,
        coalesce(v_session_class_code, '?'),
        CASE WHEN v_session_tx = 'AUTO' THEN 'số tự động' WHEN v_session_tx = 'MANUAL' THEN 'số sàn' ELSE 'chưa rõ' END
      ));
    END IF;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.dang_ky_du_thi d JOIN public.ky_thi k ON k.id = d."sessionId"
    WHERE d."enrollmentId" = p_enrollment AND d.status = 'APPROVED' AND d.result = 'PASSED' AND k.kind = 'LICENSING'
  ) INTO v_passed_lic;

  IF h.status::text = 'LICENSED' OR v_passed_lic THEN
    PERFORM public.loi('Học viên đã đậu Thi sát hạch và hoàn tất khóa học, không cần xếp thêm lịch thi.');
  END IF;
  IF h.status::text NOT IN ('STUDYING', 'COMPLETED', 'EXAMINING') THEN
    PERFORM public.loi('Học viên không ở trạng thái được dự thi');
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.dang_ky_du_thi d JOIN public.ky_thi k ON k.id = d."sessionId"
    WHERE d."enrollmentId" = p_enrollment AND d.status = 'APPROVED' AND d.result = 'PASSED' AND k.kind = 'GRADUATION'
  ) INTO v_passed_grad;

  IF s.kind = 'GRADUATION' AND v_passed_grad THEN
    PERFORM public.loi('Học viên đã đậu Thi tốt nghiệp, không cần xếp thi lại phần Tốt nghiệp.');
  END IF;

  IF s.kind = 'LICENSING' AND NOT v_passed_grad THEN
    SELECT d.result, k."examDate"
    INTO v_latest_grad
    FROM public.dang_ky_du_thi d
    JOIN public.ky_thi k ON k.id = d."sessionId"
    WHERE d."enrollmentId" = p_enrollment
      AND d.status = 'APPROVED'
      AND k.kind = 'GRADUATION'
    ORDER BY k."examDate" DESC, d.id DESC
    LIMIT 1;

    IF v_latest_grad.result = 'RETAKE' THEN
      PERFORM public.loi('Học viên đã trượt Thi tốt nghiệp nên không được dự Thi sát hạch. Vui lòng xếp lịch thi lại Tốt nghiệp cùng khóa sau (chỉ thi lại, không học lại).');
    END IF;
    IF v_latest_grad."examDate" IS NULL OR v_latest_grad."examDate" >= s."examDate" THEN
      PERFORM public.loi('Học viên cần có lịch Thi tốt nghiệp trước ngày sát hạch hoặc đã đậu Thi tốt nghiệp mới được xếp Thi sát hạch.');
    END IF;
  END IF;

  SELECT d."theoryResult", d."saHinhResult"
  INTO v_prev_fail
  FROM public.dang_ky_du_thi d
  JOIN public.ky_thi k ON k.id = d."sessionId"
  WHERE d."enrollmentId" = p_enrollment
    AND d.status = 'APPROVED'
    AND d.result = 'RETAKE'
    AND k.kind = s.kind
    AND k."examDate" < s."examDate"
  ORDER BY k."examDate" DESC, d.id DESC
  LIMIT 1;

  v_is_retake := FOUND;

  IF NOT v_is_retake THEN
    IF h.class_end IS NOT NULL AND s."examDate" < h.class_end THEN
      PERFORM public.loi(format('Ngày thi (%s) phải từ ngày kết thúc khóa học (%s) trở đi.',
        to_char(s."examDate", 'DD/MM/YYYY'), to_char(h.class_end, 'DD/MM/YYYY')));
    END IF;
    IF h.class_start IS NOT NULL AND s."examDate" <= h.class_start THEN
      PERFORM public.loi('Ngày thi phải sau ngày khai giảng khóa học.');
    END IF;
  END IF;

  dk := public.kiem_tra_dieu_kien_enrollment(p_enrollment);
  IF NOT v_is_retake AND NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên không thể sắp vào lịch thi.');
  END IF;

  IF h.han IS NULL AND cardinality(h.lich) >= 2 THEN
    UPDATE public.ho_so_dang_ky SET "installment2DueDate" = s."tuitionDueDate" WHERE id = h.reg;
  END IF;

  v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Tốt nghiệp' ELSE 'Sát hạch' END;
  IF v_is_retake THEN
    IF s.kind = 'GRADUATION' THEN
      v_carry_theory := CASE WHEN v_prev_fail."theoryResult" = 'PASSED' THEN 'PASSED'::public."ExamResult" ELSE NULL END;
      v_carry_sahinh := CASE WHEN v_prev_fail."saHinhResult" = 'PASSED' THEN 'PASSED'::public."ExamResult" ELSE NULL END;
      IF v_prev_fail."theoryResult" = 'RETAKE' AND v_prev_fail."saHinhResult" = 'RETAKE' THEN
        v_failed_parts := 'Lý thuyết và Sa hình';
      ELSIF v_prev_fail."theoryResult" = 'RETAKE' THEN
        v_failed_parts := 'Lý thuyết';
      ELSIF v_prev_fail."saHinhResult" = 'RETAKE' THEN
        v_failed_parts := 'Sa hình';
      ELSE
        v_failed_parts := 'Tốt nghiệp';
      END IF;
      v_comment := format('Thi lại phần %s (Tốt nghiệp) cùng khóa sau (chỉ thi lại, không học lại)', v_failed_parts);
    ELSE
      v_comment := 'Thi lại Sát hạch cùng khóa sau (chỉ thi lại, không học lại)';
    END IF;
  END IF;

  BEGIN
    INSERT INTO public.dang_ky_du_thi (
      "sessionId", "enrollmentId", status, "approvedById", "approvedAt",
      "eligibilitySnapshot", "teacherComment", "theoryResult", "saHinhResult"
    )
    VALUES (
      p_session, p_enrollment, 'APPROVED'::public."ExamRegStatus", me, now(),
      dk, v_comment, v_carry_theory, v_carry_sahinh
    )
    RETURNING * INTO x;
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Học viên đã có trong kỳ thi này', '23505');
  END;

  IF h.status::text = 'STUDYING' THEN
    UPDATE public.ghi_danh SET status = 'EXAMINING'::public."TrainingStatus", "updatedAt" = now() WHERE id = p_enrollment;
  END IF;

  PERFORM public.ghi_nhat_ky('ADD_EXAM_REGISTRATION', 'ExamRegistration', x.id::text,
    jsonb_build_object('sessionId', p_session, 'enrollmentId', p_enrollment, 'isRetake', v_is_retake));

  IF v_is_retake THEN
    PERFORM public.gui_thong_bao_he_thong(
      me,
      h.student_user_id,
      format('Đã xếp lịch thi lại %s hạng %s cùng khóa sau', coalesce(v_failed_parts, v_kind_label), s."licenseClassCode"),
      format('Admin đã xếp lịch thi lại %s hạng %s cho bạn vào ngày %s%s (chỉ thi lại phần đã trượt, không cần học lại). Vui lòng xem chi tiết tại mục Lịch thi.',
        coalesce(v_failed_parts, lower(v_kind_label)), s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'),
        CASE WHEN s.location IS NOT NULL THEN ' tại ' || s.location ELSE '' END)
    );
  ELSE
    PERFORM public.gui_thong_bao_he_thong(
      me,
      h.student_user_id,
      format('Bạn đã được xếp lịch thi %s hạng %s', lower(v_kind_label), s."licenseClassCode"),
      format('Admin đã xếp lịch Thi %s hạng %s cho bạn vào ngày %s%s. Vui lòng xem chi tiết tại mục Lịch thi.',
        lower(v_kind_label), s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'),
        CASE WHEN s.location IS NOT NULL THEN ' tại ' || s.location ELSE '' END)
    );
  END IF;

  RETURN public.json_dang_ky_thi(x);
END $function$;
