-- ============================================================================
-- Sửa logic xử lý kết quả Thi tốt nghiệp & Thi sát hạch:
--   1. Gửi ĐÚNG 1 thông báo duy nhất từ DB cho MỌI kết quả (kể cả ĐẬU Tốt nghiệp — trước đây bị thiếu;
--      API confirm-result bỏ gọi trùng gui_thong_bao_he_thong).
--   2. Khi tự xếp lịch thi lại cùng khóa sau: lọc ĐÚNG cả HẠNG (licenseClassCode) LẪN HỘP SỐ (transmission)
--      (tránh xếp học viên B số sàn vào kỳ thi riêng của lớp B số tự động).
--   3. Bảo lưu phần đã đạt khi rớt 1 trong 2 phần & ghi rõ trong thông báo gửi học viên.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.xu_ly_sau_ket_qua_thi(p_reg_id integer, p_actor_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  x public.dang_ky_du_thi;
  s public.ky_thi;
  e public.ghi_danh;
  v_student_user_id int;
  v_student_name text;
  v_student_tx public."Transmission";
  v_has_passed_grad boolean;
  v_has_passed_lic boolean;
  v_next_session public.ky_thi;
  v_new_reg public.dang_ky_du_thi;
  v_auto_scheduled jsonb := null;
  v_new_status text;
  v_failed_parts text;
  v_passed_parts text;
  v_carry_theory public."ExamResult";
  v_carry_sahinh public."ExamResult";
  v_retake_comment text;
BEGIN
  SELECT * INTO x FROM public.dang_ky_du_thi WHERE id = p_reg_id;
  IF x.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy đăng ký dự thi', 'P0002');
  END IF;

  SELECT * INTO s FROM public.ky_thi WHERE id = x."sessionId";
  SELECT * INTO e FROM public.ghi_danh WHERE id = x."enrollmentId" FOR UPDATE;
  SELECT sp."userId", u.name INTO v_student_user_id, v_student_name
  FROM public.ho_so_hoc_vien sp
  JOIN public.nguoi_dung u ON u.id = sp."userId"
  WHERE sp.id = e."studentId";

  -- Hộp số (MANUAL / AUTO) của khóa học viên đang học để xếp thi lại không bị nhầm lớp
  SELECT k.transmission INTO v_student_tx
  FROM public.ho_so_dang_ky r
  JOIN public.khoa_hoc k ON k.id = r."courseId"
  WHERE r.id = e."registrationId";

  v_new_status := e.status::text;

  SELECT EXISTS (
    SELECT 1
    FROM public.dang_ky_du_thi r
    JOIN public.ky_thi k ON k.id = r."sessionId"
    WHERE r."enrollmentId" = x."enrollmentId"
      AND r.status = 'APPROVED'
      AND r.result = 'PASSED'
      AND k.kind = 'GRADUATION'
  ) INTO v_has_passed_grad;

  SELECT EXISTS (
    SELECT 1
    FROM public.dang_ky_du_thi r
    JOIN public.ky_thi k ON k.id = r."sessionId"
    WHERE r."enrollmentId" = x."enrollmentId"
      AND r.status = 'APPROVED'
      AND r.result = 'PASSED'
      AND k.kind = 'LICENSING'
  ) INTO v_has_passed_lic;

  -- === TRƯỜNG HỢP 1: THI TỐT NGHIỆP (2 PHẦN: LÝ THUYẾT & SA HÌNH) ===
  IF s.kind = 'GRADUATION' THEN
    IF x."theoryResult" = 'RETAKE' AND x."saHinhResult" = 'RETAKE' THEN
      v_failed_parts := 'Lý thuyết và Sa hình';
      v_passed_parts := NULL;
    ELSIF x."theoryResult" = 'RETAKE' THEN
      v_failed_parts := 'Lý thuyết';
      v_passed_parts := CASE WHEN x."saHinhResult" = 'PASSED' THEN 'Sa hình' ELSE NULL END;
    ELSIF x."saHinhResult" = 'RETAKE' THEN
      v_failed_parts := 'Sa hình';
      v_passed_parts := CASE WHEN x."theoryResult" = 'PASSED' THEN 'Lý thuyết' ELSE NULL END;
    ELSE
      v_failed_parts := 'Thi tốt nghiệp';
      v_passed_parts := NULL;
    END IF;

    IF x.result = 'RETAKE' THEN
      IF NOT v_has_passed_grad AND NOT v_has_passed_lic THEN
        -- Rớt 1 trong 2 phần -> Không được thi sát hạch đợt này
        UPDATE public.dang_ky_du_thi r
        SET result = NULL, "resultNote" = NULL, "updatedAt" = now()
        FROM public.ky_thi k
        WHERE r."sessionId" = k.id
          AND r."enrollmentId" = x."enrollmentId"
          AND k.kind = 'LICENSING'
          AND r.result IS NULL;

        IF e.status::text NOT IN ('LICENSED', 'DROPPED') THEN
          UPDATE public.ghi_danh
          SET status = 'COMPLETED'::public."TrainingStatus",
              "endedAt" = COALESCE("endedAt", now()),
              "updatedAt" = now()
          WHERE id = e.id;
          v_new_status := 'COMPLETED';
        END IF;

        v_carry_theory := CASE WHEN x."theoryResult" = 'PASSED' THEN 'PASSED'::public."ExamResult" ELSE NULL END;
        v_carry_sahinh := CASE WHEN x."saHinhResult" = 'PASSED' THEN 'PASSED'::public."ExamResult" ELSE NULL END;
        v_retake_comment := format('Thi lại phần %s (Tốt nghiệp) cùng khóa sau (chỉ thi lại, không học lại)', v_failed_parts);

        -- Cập nhật bản ghi thi lại tự động (chưa chấm) nếu đã tồn tại
        UPDATE public.dang_ky_du_thi r
        SET "theoryResult" = v_carry_theory,
            "saHinhResult" = v_carry_sahinh,
            "teacherComment" = v_retake_comment,
            "updatedAt" = now()
        FROM public.ky_thi k
        WHERE r."sessionId" = k.id
          AND r."enrollmentId" = x."enrollmentId"
          AND k.kind = 'GRADUATION'
          AND k."examDate" > s."examDate"
          AND r.result IS NULL
          AND coalesce(r."teacherComment", '') LIKE 'Thi lại %cùng khóa sau%';

        -- Tìm kỳ Thi tốt nghiệp kế tiếp CÙNG HẠNG + CÙNG HỘP SỐ (hoặc kỳ chung classId IS NULL)
        SELECT k.* INTO v_next_session
        FROM public.ky_thi k
        LEFT JOIN public.lop_hoc lh ON lh.id = k."classId"
        WHERE k.kind = 'GRADUATION'
          AND k."licenseClassCode" = s."licenseClassCode"
          AND (k."classId" IS NULL OR v_student_tx IS NULL OR lh.transmission = v_student_tx)
          AND k."examDate" > s."examDate"
          AND NOT EXISTS (
            SELECT 1 FROM public.dang_ky_du_thi ex
            WHERE ex."sessionId" = k.id AND ex."enrollmentId" = x."enrollmentId"
          )
        ORDER BY (k."classId" IS NOT NULL) DESC, k."examDate" ASC, k.id ASC
        LIMIT 1;

        IF v_next_session.id IS NOT NULL THEN
          INSERT INTO public.dang_ky_du_thi (
            "sessionId", "enrollmentId", status, "approvedById", "approvedAt",
            "eligibilitySnapshot", "teacherComment", "theoryResult", "saHinhResult"
          )
          VALUES (
            v_next_session.id, x."enrollmentId", 'APPROVED'::public."ExamRegStatus",
            p_actor_id, now(), x."eligibilitySnapshot",
            v_retake_comment, v_carry_theory, v_carry_sahinh
          )
          RETURNING * INTO v_new_reg;

          v_auto_scheduled := jsonb_build_object(
            'registrationId', v_new_reg.id,
            'sessionId', v_next_session.id,
            'kind', v_next_session.kind,
            'examDate', to_char(v_next_session."examDate", 'YYYY-MM-DD'),
            'failedParts', v_failed_parts,
            'carriedPart', v_passed_parts
          );

          PERFORM public.gui_thong_bao_he_thong(
            p_actor_id,
            v_student_user_id,
            format('Kết quả Thi tốt nghiệp (%s): Trượt %s — Đã xếp lịch thi lại', to_char(s."examDate", 'DD/MM/YYYY'), v_failed_parts),
            format(
              'Bạn chưa đạt phần %s trong kỳ Thi tốt nghiệp ngày %s nên chưa được dự Thi sát hạch đợt này.%s Khóa hiện tại đã kết thúc (không cần học lại); bạn đã được xếp thi lại phần %s vào ngày %s cùng khóa sau.',
              v_failed_parts,
              to_char(s."examDate", 'DD/MM/YYYY'),
              CASE WHEN v_passed_parts IS NOT NULL THEN format(' Phần %s đã Đạt sẽ được bảo lưu.', v_passed_parts) ELSE '' END,
              v_failed_parts,
              to_char(v_next_session."examDate", 'DD/MM/YYYY')
            )
          );
        ELSE
          PERFORM public.gui_thong_bao_he_thong(
            p_actor_id,
            v_student_user_id,
            format('Kết quả Thi tốt nghiệp (%s): Trượt %s — Chờ thi lại khóa sau', to_char(s."examDate", 'DD/MM/YYYY'), v_failed_parts),
            format(
              'Bạn chưa đạt phần %s trong kỳ Thi tốt nghiệp ngày %s nên chưa được dự Thi sát hạch đợt này.%s Khóa hiện tại đã kết thúc, bạn không cần học lại mà sẽ được xếp thi lại phần %s cùng khóa sau ngay khi có lịch.',
              v_failed_parts,
              to_char(s."examDate", 'DD/MM/YYYY'),
              CASE WHEN v_passed_parts IS NOT NULL THEN format(' Phần %s đã Đạt sẽ được bảo lưu.', v_passed_parts) ELSE '' END,
              v_failed_parts
            )
          );
        END IF;
      END IF;

    ELSIF x.result = 'PASSED' THEN
      DELETE FROM public.dang_ky_du_thi r
      USING public.ky_thi k
      WHERE r."sessionId" = k.id
        AND r."enrollmentId" = x."enrollmentId"
        AND k.kind = 'GRADUATION'
        AND k."examDate" > s."examDate"
        AND r.result IS NULL
        AND coalesce(r."teacherComment", '') LIKE 'Thi lại %cùng khóa sau%';

      IF v_has_passed_lic THEN
        UPDATE public.ghi_danh
        SET status = 'LICENSED'::public."TrainingStatus",
            "endedAt" = COALESCE("endedAt", now()),
            "updatedAt" = now()
        WHERE id = e.id;
        v_new_status := 'LICENSED';
      ELSIF e.status::text NOT IN ('DROPPED') THEN
        UPDATE public.ghi_danh
        SET status = 'EXAMINING'::public."TrainingStatus",
            "updatedAt" = now()
        WHERE id = e.id;
        v_new_status := 'EXAMINING';
      END IF;

      -- Gửi ĐÚNG 1 thông báo chúc mừng ĐẬU Thi tốt nghiệp (trước đây DB bị thiếu)
      PERFORM public.gui_thong_bao_he_thong(
        p_actor_id,
        v_student_user_id,
        format('Kết quả Thi tốt nghiệp (%s): ĐẬU', to_char(s."examDate", 'DD/MM/YYYY')),
        format(
          'Chúc mừng %s! Bạn đã ĐẠT cả Lý thuyết và Sa hình kỳ Thi tốt nghiệp hạng %s ngày %s. Bạn đủ điều kiện tiếp tục dự Thi sát hạch.',
          coalesce(v_student_name, 'bạn'),
          s."licenseClassCode",
          to_char(s."examDate", 'DD/MM/YYYY')
        )
      );

    ELSE
      DELETE FROM public.dang_ky_du_thi r
      USING public.ky_thi k
      WHERE r."sessionId" = k.id
        AND r."enrollmentId" = x."enrollmentId"
        AND k.kind = 'GRADUATION'
        AND k."examDate" > s."examDate"
        AND r.result IS NULL
        AND coalesce(r."teacherComment", '') LIKE 'Thi lại %cùng khóa sau%';

      IF NOT v_has_passed_grad AND NOT v_has_passed_lic THEN
        UPDATE public.dang_ky_du_thi r
        SET result = NULL, "resultNote" = NULL, "updatedAt" = now()
        FROM public.ky_thi k
        WHERE r."sessionId" = k.id
          AND r."enrollmentId" = x."enrollmentId"
          AND k.kind = 'LICENSING'
          AND r.result IS NULL;
      END IF;
    END IF;

  -- === TRƯỜNG HỢP 2: THI SÁT HẠCH ===
  ELSIF s.kind = 'LICENSING' THEN
    IF x.result = 'RETAKE' THEN
      IF NOT v_has_passed_lic THEN
        IF e.status::text NOT IN ('DROPPED') THEN
          UPDATE public.ghi_danh
          SET status = 'COMPLETED'::public."TrainingStatus",
              "endedAt" = COALESCE("endedAt", now()),
              "updatedAt" = now()
          WHERE id = e.id;
          v_new_status := 'COMPLETED';
        END IF;

        SELECT k.* INTO v_next_session
        FROM public.ky_thi k
        LEFT JOIN public.lop_hoc lh ON lh.id = k."classId"
        WHERE k.kind = 'LICENSING'
          AND k."licenseClassCode" = s."licenseClassCode"
          AND (k."classId" IS NULL OR v_student_tx IS NULL OR lh.transmission = v_student_tx)
          AND k."examDate" > s."examDate"
          AND NOT EXISTS (
            SELECT 1 FROM public.dang_ky_du_thi ex
            WHERE ex."sessionId" = k.id AND ex."enrollmentId" = x."enrollmentId"
          )
        ORDER BY (k."classId" IS NOT NULL) DESC, k."examDate" ASC, k.id ASC
        LIMIT 1;

        IF v_next_session.id IS NOT NULL THEN
          INSERT INTO public.dang_ky_du_thi (
            "sessionId", "enrollmentId", status, "approvedById", "approvedAt",
            "eligibilitySnapshot", "teacherComment"
          )
          VALUES (
            v_next_session.id, x."enrollmentId", 'APPROVED'::public."ExamRegStatus",
            p_actor_id, now(), x."eligibilitySnapshot",
            'Thi lại Sát hạch cùng khóa sau (chỉ thi lại, không học lại)'
          )
          RETURNING * INTO v_new_reg;

          v_auto_scheduled := jsonb_build_object(
            'registrationId', v_new_reg.id,
            'sessionId', v_next_session.id,
            'kind', v_next_session.kind,
            'examDate', to_char(v_next_session."examDate", 'YYYY-MM-DD')
          );

          PERFORM public.gui_thong_bao_he_thong(
            p_actor_id,
            v_student_user_id,
            format('Kết quả Thi sát hạch (%s): Trượt — Đã xếp lịch thi lại', to_char(s."examDate", 'DD/MM/YYYY')),
            format(
              'Bạn chưa đạt kỳ Thi sát hạch ngày %s. Bạn không cần học lại và đã được xếp vào lịch Thi sát hạch chung với khóa sau vào ngày %s.',
              to_char(s."examDate", 'DD/MM/YYYY'),
              to_char(v_next_session."examDate", 'DD/MM/YYYY')
            )
          );
        ELSE
          PERFORM public.gui_thong_bao_he_thong(
            p_actor_id,
            v_student_user_id,
            format('Kết quả Thi sát hạch (%s): Trượt — Chờ lịch thi lại', to_char(s."examDate", 'DD/MM/YYYY')),
            format(
              'Bạn chưa đạt kỳ Thi sát hạch ngày %s. Bạn không cần học lại; trung tâm sẽ xếp bạn vào lịch Thi sát hạch chung với khóa sau ngay khi có lịch.',
              to_char(s."examDate", 'DD/MM/YYYY')
            )
          );
        END IF;
      END IF;

    ELSIF x.result = 'PASSED' THEN
      DELETE FROM public.dang_ky_du_thi r
      USING public.ky_thi k
      WHERE r."sessionId" = k.id
        AND r."enrollmentId" = x."enrollmentId"
        AND k.kind = 'LICENSING'
        AND k."examDate" > s."examDate"
        AND r.result IS NULL
        AND coalesce(r."teacherComment", '') LIKE 'Thi lại Sát hạch cùng khóa sau%';

      UPDATE public.ghi_danh
      SET status = 'LICENSED'::public."TrainingStatus",
          "endedAt" = COALESCE("endedAt", now()),
          "updatedAt" = now()
      WHERE id = e.id;
      v_new_status := 'LICENSED';

      PERFORM public.gui_thong_bao_he_thong(
        p_actor_id,
        v_student_user_id,
        format('Kết quả Thi sát hạch (%s): ĐẬU — Hoàn tất khóa học', to_char(s."examDate", 'DD/MM/YYYY')),
        format(
          'Chúc mừng %s! Bạn đã đậu kỳ Thi sát hạch hạng %s ngày %s. Quá trình đào tạo và sát hạch của bạn đã hoàn tất.',
          coalesce(v_student_name, 'bạn'),
          s."licenseClassCode",
          to_char(s."examDate", 'DD/MM/YYYY')
        )
      );
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'enrollmentStatus', v_new_status,
    'autoScheduled', v_auto_scheduled
  );
END $function$;
