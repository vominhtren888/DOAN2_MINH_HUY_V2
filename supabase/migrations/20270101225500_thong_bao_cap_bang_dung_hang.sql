-- ============================================================================
-- Khi học viên đậu cả Thi tốt nghiệp và Thi sát hạch (LICENSED), gửi thông báo
-- nêu rõ đúng hạng bằng kèm loại hộp số (Hạng B (số sàn), Hạng B (số tự động),
-- Hạng C1 (số sàn)), kiểm tra v_has_passed_grad và xử lý cả nhánh biên khi đậu
-- Tốt nghiệp sau khi đã có Sát hạch PASSED. Trả thêm licenseLabel trong JSON.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.xu_ly_sau_ket_qua_thi(p_reg_id integer, p_actor_id integer, p_licensing_date date DEFAULT NULL::date, p_licensing_location text DEFAULT NULL::text)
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
  v_course_code text := '';
  v_has_passed_grad boolean;
  v_has_passed_lic boolean;
  v_lic_session public.ky_thi;
  v_existing_lic_reg_id int;
  v_new_reg public.dang_ky_du_thi;
  v_auto_scheduled jsonb := null;
  v_expected_lic_date date := null;
  v_target_lic_loc text;
  v_lic_created boolean := false;
  v_lic_updated boolean := false;
  v_notified_others int := 0;
  v_days_gap int := 14;
  v_new_status text;
  v_failed_parts text;
  v_passed_parts text;
  v_retake_kind text := null;
  v_lic_location_text text := '';
  v_rank_code text := '';
  v_tx text := 'MANUAL';
  v_license_label text := '';
  r_other record;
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

  IF s."classId" IS NOT NULL THEN
    SELECT code INTO v_course_code FROM public.lop_hoc WHERE id = s."classId";
  END IF;

  SELECT kh."licenseClassCode", kh.transmission::text
    INTO v_rank_code, v_tx
  FROM public.ho_so_dang_ky hs
  JOIN public.khoa_hoc kh ON kh.id = hs."courseId"
  WHERE hs.id = e."registrationId";

  v_license_label := format(
    'Hạng %s (%s)',
    coalesce(nullif(btrim(coalesce(v_rank_code, '')), ''), s."licenseClassCode"),
    CASE WHEN v_tx = 'AUTO' THEN 'số tự động' ELSE 'số sàn' END
  );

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

  IF s.kind = 'GRADUATION' THEN
    IF x."theoryResult" = 'RETAKE' AND x."saHinhResult" = 'RETAKE' THEN
      v_failed_parts := 'Lý thuyết và Thực hành (Sa hình)';
      v_passed_parts := NULL;
    ELSIF x."theoryResult" = 'RETAKE' THEN
      v_failed_parts := 'Lý thuyết';
      v_passed_parts := CASE WHEN x."saHinhResult" = 'PASSED' THEN 'Thực hành (Sa hình)' ELSE NULL END;
    ELSIF x."saHinhResult" = 'RETAKE' THEN
      v_failed_parts := 'Thực hành (Sa hình)';
      v_passed_parts := CASE WHEN x."theoryResult" = 'PASSED' THEN 'Lý thuyết' ELSE NULL END;
    ELSE
      v_failed_parts := 'Thi tốt nghiệp';
      v_passed_parts := NULL;
    END IF;

    IF x.result = 'RETAKE' THEN
      IF NOT v_has_passed_grad AND NOT v_has_passed_lic THEN
        UPDATE public.dang_ky_du_thi r
        SET result = NULL, "resultNote" = NULL, "updatedAt" = now()
        FROM public.ky_thi k
        WHERE r."sessionId" = k.id
          AND r."enrollmentId" = x."enrollmentId"
          AND k.kind = 'LICENSING'
          AND r.result IS NULL;

        DELETE FROM public.dang_ky_du_thi r
        USING public.ky_thi k
        WHERE r."sessionId" = k.id
          AND r."enrollmentId" = x."enrollmentId"
          AND k.kind = 'GRADUATION'
          AND k."examDate" > s."examDate"
          AND r.result IS NULL
          AND coalesce(r."teacherComment", '') LIKE 'Thi lại %';

        IF e.status::text NOT IN ('LICENSED', 'DROPPED') THEN
          UPDATE public.ghi_danh
          SET status = 'COMPLETED'::public."TrainingStatus",
              "endedAt" = COALESCE("endedAt", now()),
              "retakeClassId" = NULL,
              "retakeKind" = 'GRADUATION'::public."ExamKind",
              "retakeReason" = 'FAILED',
              "retakeAssignedAt" = NULL,
              "updatedAt" = now()
          WHERE id = e.id;
          v_new_status := 'COMPLETED';
          v_retake_kind := 'GRADUATION';
        END IF;

        PERFORM public.gui_thong_bao_he_thong(
          p_actor_id,
          v_student_user_id,
          format('Kết quả Thi tốt nghiệp (%s): Trượt %s — Chờ dời sang khóa mới', to_char(s."examDate", 'DD/MM/YYYY'), v_failed_parts),
          format(
            'Bạn chưa đạt phần %s trong kỳ Thi tốt nghiệp ngày %s nên chưa được dự Thi sát hạch đợt này.%s Khóa hiện tại đã kết thúc (không cần học lại, sang khóa sau chỉ thi lại phần %s). Vui lòng chờ Admin chuyển bạn vào khóa mới.',
            v_failed_parts,
            to_char(s."examDate", 'DD/MM/YYYY'),
            CASE WHEN v_passed_parts IS NOT NULL THEN format(' Phần %s đã Đạt sẽ được bảo lưu.', v_passed_parts) ELSE '' END,
            v_failed_parts
          )
        );
      END IF;

    ELSIF x.result = 'PASSED' THEN
      DELETE FROM public.dang_ky_du_thi r
      USING public.ky_thi k
      WHERE r."sessionId" = k.id
        AND r."enrollmentId" = x."enrollmentId"
        AND k.kind = 'GRADUATION'
        AND k."examDate" > s."examDate"
        AND r.result IS NULL
        AND coalesce(r."teacherComment", '') LIKE 'Thi lại %';

      v_expected_lic_date := coalesce(p_licensing_date, s."examDate" + 14);
      IF v_expected_lic_date <= s."examDate" THEN
        PERFORM public.loi('Ngày Thi sát hạch phải sau ngày Thi tốt nghiệp.');
      END IF;
      v_days_gap := (v_expected_lic_date - s."examDate");
      v_target_lic_loc := coalesce(nullif(btrim(coalesce(p_licensing_location, '')), ''), 'Trung tâm sát hạch lái xe Khang Minh Cà Mau');

      IF s."classId" IS NOT NULL THEN
        SELECT k.* INTO v_lic_session
        FROM public.ky_thi k
        WHERE k.kind = 'LICENSING'
          AND k."classId" = s."classId"
          AND k."examDate" > s."examDate"
        ORDER BY k."examDate" ASC, k.id ASC
        LIMIT 1
        FOR UPDATE;

        IF v_lic_session.id IS NOT NULL THEN
          IF (p_licensing_date IS NOT NULL AND p_licensing_date <> v_lic_session."examDate")
             OR (nullif(btrim(coalesce(p_licensing_location, '')), '') IS NOT NULL
                 AND btrim(p_licensing_location) <> coalesce(v_lic_session.location, '')) THEN
            UPDATE public.ky_thi
            SET "examDate" = v_expected_lic_date,
                "tuitionDueDate" = least("tuitionDueDate", v_expected_lic_date),
                location = v_target_lic_loc,
                "updatedAt" = now()
            WHERE id = v_lic_session.id
            RETURNING * INTO v_lic_session;
            v_lic_updated := true;

            INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after)
            VALUES (
              p_actor_id,
              'UPDATE_EXAM_SESSION',
              'ExamSession',
              v_lic_session.id::text,
              jsonb_build_object('classId', s."classId", 'examDate', v_expected_lic_date, 'location', v_target_lic_loc, 'source', 'CONFIRM_GRADUATION')
            );

            FOR r_other IN
              SELECT DISTINCT sp."userId"
              FROM public.dang_ky_du_thi r
              JOIN public.ghi_danh en ON en.id = r."enrollmentId"
              JOIN public.ho_so_hoc_vien sp ON sp.id = en."studentId"
              WHERE r."sessionId" = v_lic_session.id
                AND r."enrollmentId" <> x."enrollmentId"
                AND r.status = 'APPROVED'
                AND r.result IS NULL
            LOOP
              PERFORM public.gui_thong_bao_he_thong(
                p_actor_id,
                r_other."userId",
                format('Cập nhật lịch Thi sát hạch khóa %s (%s)', coalesce(v_course_code, s."licenseClassCode"), to_char(v_expected_lic_date, 'DD/MM/YYYY')),
                format('Lịch Thi sát hạch của khóa %s đã được Admin cập nhật sang ngày %s tại %s. Vui lòng xem chi tiết tại mục Lịch thi.',
                  coalesce(v_course_code, ''),
                  to_char(v_expected_lic_date, 'DD/MM/YYYY'),
                  v_target_lic_loc)
              );
              v_notified_others := v_notified_others + 1;
            END LOOP;
          END IF;
        ELSE
          INSERT INTO public.ky_thi (
            kind, "licenseClassCode", "classId", "examDate", "tuitionDueDate",
            location, note, "createdById"
          )
          VALUES (
            'LICENSING'::public."ExamKind",
            s."licenseClassCode",
            s."classId",
            v_expected_lic_date,
            v_expected_lic_date,
            v_target_lic_loc,
            format('Tự động tạo từ bước xác nhận Đậu Thi tốt nghiệp khóa %s (cách %s ngày)', coalesce(v_course_code, ''), v_days_gap),
            p_actor_id
          )
          RETURNING * INTO v_lic_session;
          v_lic_created := true;

          INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after)
          VALUES (
            p_actor_id,
            'CREATE_EXAM_SESSION',
            'ExamSession',
            v_lic_session.id::text,
            jsonb_build_object('classId', s."classId", 'kind', 'LICENSING', 'examDate', v_expected_lic_date, 'location', v_target_lic_loc, 'source', 'CONFIRM_GRADUATION')
          );
        END IF;
      ELSE
        SELECT k.* INTO v_lic_session
        FROM public.ky_thi k
        WHERE k.kind = 'LICENSING'
          AND k."classId" IS NULL
          AND k."licenseClassCode" = s."licenseClassCode"
          AND k."examDate" = v_expected_lic_date
        ORDER BY k.id ASC
        LIMIT 1;

        IF v_lic_session.id IS NULL THEN
          INSERT INTO public.ky_thi (
            kind, "licenseClassCode", "classId", "examDate", "tuitionDueDate",
            location, note, "createdById"
          )
          VALUES (
            'LICENSING'::public."ExamKind",
            s."licenseClassCode",
            NULL,
            v_expected_lic_date,
            v_expected_lic_date,
            v_target_lic_loc,
            format('Tự động tạo từ bước xác nhận Đậu Thi tốt nghiệp hạng %s (cách %s ngày)', s."licenseClassCode", v_days_gap),
            p_actor_id
          )
          RETURNING * INTO v_lic_session;
          v_lic_created := true;

          INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after)
          VALUES (
            p_actor_id,
            'CREATE_EXAM_SESSION',
            'ExamSession',
            v_lic_session.id::text,
            jsonb_build_object('classId', NULL, 'kind', 'LICENSING', 'examDate', v_expected_lic_date, 'location', v_target_lic_loc, 'source', 'CONFIRM_GRADUATION')
          );
        END IF;
      END IF;

      IF v_lic_session.id IS NOT NULL THEN
        SELECT r.id INTO v_existing_lic_reg_id
        FROM public.dang_ky_du_thi r
        WHERE r."sessionId" = v_lic_session.id
          AND r."enrollmentId" = x."enrollmentId"
        LIMIT 1;

        IF v_existing_lic_reg_id IS NULL AND NOT v_has_passed_lic THEN
          INSERT INTO public.dang_ky_du_thi (
            "sessionId", "enrollmentId", status, "approvedById", "approvedAt",
            "eligibilitySnapshot", "teacherComment"
          )
          VALUES (
            v_lic_session.id, x."enrollmentId", 'APPROVED'::public."ExamRegStatus",
            p_actor_id, now(), x."eligibilitySnapshot",
            CASE
              WHEN e."retakeClassId" IS NOT NULL OR coalesce(x."teacherComment", '') LIKE 'Thi lại%'
                THEN 'Dự Thi sát hạch sau khi đậu lại Tốt nghiệp cùng khóa mới (không cần học lại)'
              ELSE NULL
            END
          )
          RETURNING * INTO v_new_reg;

          v_auto_scheduled := jsonb_build_object(
            'registrationId', v_new_reg.id,
            'sessionId', v_lic_session.id,
            'kind', v_lic_session.kind,
            'examDate', to_char(v_lic_session."examDate", 'YYYY-MM-DD')
          );
        END IF;

        IF nullif(btrim(coalesce(v_lic_session.location, '')), '') IS NOT NULL THEN
          v_lic_location_text := ' tại ' || btrim(v_lic_session.location);
        END IF;
      END IF;

      IF v_has_passed_lic THEN
        UPDATE public.ghi_danh
        SET status = 'LICENSED'::public."TrainingStatus",
            "endedAt" = COALESCE("endedAt", now()),
            "retakeClassId" = NULL,
            "retakeKind" = NULL,
            "retakeReason" = NULL,
            "retakeAssignedAt" = NULL,
            "updatedAt" = now()
        WHERE id = e.id;
        v_new_status := 'LICENSED';

        PERFORM public.gui_thong_bao_he_thong(
          p_actor_id,
          v_student_user_id,
          format('Chúc mừng! Bạn đã được cấp bằng lái xe %s', v_license_label),
          format(
            'Chúc mừng %s! Bạn đã đậu cả 2 kỳ thi (Thi tốt nghiệp ngày %s và Thi sát hạch). Bạn đã được cấp bằng lái xe %s!',
            coalesce(v_student_name, 'bạn'),
            to_char(s."examDate", 'DD/MM/YYYY'),
            v_license_label
          )
        );
      ELSE
        IF e.status::text NOT IN ('DROPPED') THEN
          UPDATE public.ghi_danh
          SET status = 'EXAMINING'::public."TrainingStatus",
              "retakeClassId" = NULL,
              "retakeKind" = NULL,
              "retakeReason" = NULL,
              "retakeAssignedAt" = NULL,
              "updatedAt" = now()
          WHERE id = e.id;
          v_new_status := 'EXAMINING';
        END IF;

        PERFORM public.gui_thong_bao_he_thong(
          p_actor_id,
          v_student_user_id,
          format('Kết quả Thi tốt nghiệp (%s): ĐẬU — Đợi Thi sát hạch (%s)', to_char(s."examDate", 'DD/MM/YYYY'), to_char(v_expected_lic_date, 'DD/MM/YYYY')),
          format(
            'Chúc mừng %s! Bạn đã ĐẠT cả Lý thuyết và Thực hành (Sa hình) kỳ Thi tốt nghiệp %s ngày %s. Hãy đợi kỳ thi tiếp theo cách đây %s ngày là kỳ Thi sát hạch (%s %s%s). Khi đậu cả 2 kỳ thi (Tốt nghiệp và Sát hạch), bạn sẽ được cấp bằng lái xe %s.',
            coalesce(v_student_name, 'bạn'),
            v_license_label,
            to_char(s."examDate", 'DD/MM/YYYY'),
            v_days_gap,
            CASE WHEN v_lic_session.id IS NOT NULL THEN 'đã xếp lịch ngày' ELSE 'dự kiến ngày' END,
            to_char(v_expected_lic_date, 'DD/MM/YYYY'),
            v_lic_location_text,
            v_license_label
          )
        );
      END IF;

    ELSE
      DELETE FROM public.dang_ky_du_thi r
      USING public.ky_thi k
      WHERE r."sessionId" = k.id
        AND r."enrollmentId" = x."enrollmentId"
        AND k.kind = 'GRADUATION'
        AND k."examDate" > s."examDate"
        AND r.result IS NULL
        AND coalesce(r."teacherComment", '') LIKE 'Thi lại %';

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

  ELSIF s.kind = 'LICENSING' THEN
    IF x."theoryResult" = 'RETAKE' AND x."saHinhResult" = 'RETAKE' THEN
      v_failed_parts := 'Lý thuyết và Thực hành';
      v_passed_parts := NULL;
    ELSIF x."theoryResult" = 'RETAKE' THEN
      v_failed_parts := 'Lý thuyết';
      v_passed_parts := CASE WHEN x."saHinhResult" = 'PASSED' THEN 'Thực hành' ELSE NULL END;
    ELSIF x."saHinhResult" = 'RETAKE' THEN
      v_failed_parts := 'Thực hành';
      v_passed_parts := CASE WHEN x."theoryResult" = 'PASSED' THEN 'Lý thuyết' ELSE NULL END;
    ELSE
      v_failed_parts := 'Thi sát hạch';
      v_passed_parts := NULL;
    END IF;

    IF x.result = 'RETAKE' THEN
      IF NOT v_has_passed_lic THEN
        DELETE FROM public.dang_ky_du_thi r
        USING public.ky_thi k
        WHERE r."sessionId" = k.id
          AND r."enrollmentId" = x."enrollmentId"
          AND k.kind = 'LICENSING'
          AND k."examDate" > s."examDate"
          AND r.result IS NULL
          AND coalesce(r."teacherComment", '') LIKE 'Thi lại %';

        IF e.status::text NOT IN ('DROPPED') THEN
          UPDATE public.ghi_danh
          SET status = 'COMPLETED'::public."TrainingStatus",
              "endedAt" = COALESCE("endedAt", now()),
              "retakeClassId" = NULL,
              "retakeKind" = 'LICENSING'::public."ExamKind",
              "retakeReason" = 'FAILED',
              "retakeAssignedAt" = NULL,
              "updatedAt" = now()
          WHERE id = e.id;
          v_new_status := 'COMPLETED';
          v_retake_kind := 'LICENSING';
        END IF;

        PERFORM public.gui_thong_bao_he_thong(
          p_actor_id,
          v_student_user_id,
          format('Kết quả Thi sát hạch (%s): Trượt %s — Chờ dời sang khóa mới', to_char(s."examDate", 'DD/MM/YYYY'), v_failed_parts),
          format(
            'Bạn chưa đạt phần %s trong kỳ Thi sát hạch ngày %s (kết quả đậu Thi tốt nghiệp vẫn được bảo lưu).%s Bạn không cần học lại; sang khóa sau chỉ thi lại phần %s. Vui lòng chờ Admin chuyển bạn vào khóa mới.',
            v_failed_parts,
            to_char(s."examDate", 'DD/MM/YYYY'),
            CASE WHEN v_passed_parts IS NOT NULL THEN format(' Phần %s đã Đạt sẽ được bảo lưu.', v_passed_parts) ELSE '' END,
            v_failed_parts
          )
        );
      END IF;

    ELSIF x.result = 'PASSED' THEN
      IF v_has_passed_grad THEN
        DELETE FROM public.dang_ky_du_thi r
        USING public.ky_thi k
        WHERE r."sessionId" = k.id
          AND r."enrollmentId" = x."enrollmentId"
          AND k.kind = 'LICENSING'
          AND k."examDate" > s."examDate"
          AND r.result IS NULL
          AND coalesce(r."teacherComment", '') LIKE 'Thi lại %';

        UPDATE public.ghi_danh
        SET status = 'LICENSED'::public."TrainingStatus",
            "endedAt" = COALESCE("endedAt", now()),
            "retakeClassId" = NULL,
            "retakeKind" = NULL,
            "retakeReason" = NULL,
            "retakeAssignedAt" = NULL,
            "updatedAt" = now()
        WHERE id = e.id;
        v_new_status := 'LICENSED';

        PERFORM public.gui_thong_bao_he_thong(
          p_actor_id,
          v_student_user_id,
          format('Chúc mừng! Bạn đã được cấp bằng lái xe %s', v_license_label),
          format(
            'Chúc mừng %s! Bạn đã đậu cả 2 kỳ thi (Thi tốt nghiệp và Thi sát hạch ngày %s). Bạn đã được cấp bằng lái xe %s!',
            coalesce(v_student_name, 'bạn'),
            to_char(s."examDate", 'DD/MM/YYYY'),
            v_license_label
          )
        );
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'enrollmentStatus', v_new_status,
    'expectedLicensingDate', CASE WHEN v_expected_lic_date IS NOT NULL THEN to_char(v_expected_lic_date, 'YYYY-MM-DD') ELSE NULL END,
    'autoScheduled', v_auto_scheduled,
    'retakeKind', v_retake_kind,
    'licenseLabel', v_license_label,
    'licensingSession', CASE WHEN v_lic_session.id IS NOT NULL THEN jsonb_build_object(
      'id', v_lic_session.id,
      'examDate', to_char(v_lic_session."examDate", 'YYYY-MM-DD'),
      'location', v_lic_session.location,
      'daysAfterGrad', v_days_gap,
      'created', v_lic_created,
      'updated', v_lic_updated,
      'notifiedOthers', v_notified_others
    ) ELSE NULL END
  );
END $function$;
