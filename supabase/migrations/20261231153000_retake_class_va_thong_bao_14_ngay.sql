-- ============================================================================
-- Nghiệp vụ xác nhận kết quả thi & dời/ghép học viên trượt sang khóa mới:
--   1. Thêm 3 cột nhẹ trên public.ghi_danh:
--        - "retakeClassId": khóa mới sẽ thi chung (giữ nguyên "classId" gốc để không hỏng lịch sử học/DAT/doanh thu)
--        - "retakeKind":    'GRADUATION' | 'LICENSING' (kỳ cần thi lại)
--        - "retakeAssignedAt": thời điểm Admin ghép vào khóa mới
--   2. Cập nhật xu_ly_sau_ket_qua_thi:
--        - ĐẬU Tốt nghiệp: gửi ĐÚNG 1 thông báo chúc mừng & nhắc đợi kỳ Thi sát hạch cách đây 14 ngày
--          (kèm ngày dự kiến/đã xếp; đậu cả 2 kỳ sẽ được cấp bằng). Nếu kỳ Sát hạch +14 ngày đã tạo thì tự ghép luôn.
--        - ĐẬU Sát hạch (đậu cả 2 kỳ): status='LICENSED', dọn retake*, thông báo rõ "Bạn được cấp bằng!".
--        - TRƯỢT Tốt nghiệp / Sát hạch: giữ khóa gốc, status='COMPLETED', đặt retakeKind, reset retakeClassId=NULL
--          và báo chờ Admin mở khóa mới để thêm vào thi chung (không cần học lại).
--   3. Cập nhật kt_luu: khi Admin tạo kỳ thi mới cho 1 khóa, tự động đưa học viên có retakeClassId = classId & retakeKind = kind
--      vào kỳ thi đó (bảo lưu phần đã đạt nếu là Tốt nghiệp) và gửi thông báo.
--   4. Thêm RPC admin_ghep_thi_lai_vao_khoa (chỉ service_role gọi từ API Admin đã xác thực).
--   5. Backfill retakeKind cho học viên đã trượt trước đó (an toàn, idempotent).
-- ============================================================================

ALTER TABLE public.ghi_danh
  ADD COLUMN IF NOT EXISTS "retakeClassId" integer REFERENCES public.lop_hoc(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "retakeKind" public."ExamKind",
  ADD COLUMN IF NOT EXISTS "retakeAssignedAt" timestamptz;

CREATE INDEX IF NOT EXISTS ghi_danh_retake_class_idx
  ON public.ghi_danh ("retakeClassId", "retakeKind")
  WHERE "retakeClassId" IS NOT NULL;

CREATE INDEX IF NOT EXISTS ghi_danh_retake_kind_idx
  ON public.ghi_danh ("retakeKind")
  WHERE "retakeKind" IS NOT NULL;

-- Backfill retakeKind cho các hồ sơ đã trượt nhưng chưa đậu kỳ tương ứng
WITH latest_grad AS (
  SELECT DISTINCT ON (r."enrollmentId")
    r."enrollmentId", r.result
  FROM public.dang_ky_du_thi r
  JOIN public.ky_thi k ON k.id = r."sessionId"
  WHERE r.status = 'APPROVED' AND k.kind = 'GRADUATION'
  ORDER BY r."enrollmentId", k."examDate" DESC, r.id DESC
),
latest_lic AS (
  SELECT DISTINCT ON (r."enrollmentId")
    r."enrollmentId", r.result
  FROM public.dang_ky_du_thi r
  JOIN public.ky_thi k ON k.id = r."sessionId"
  WHERE r.status = 'APPROVED' AND k.kind = 'LICENSING'
  ORDER BY r."enrollmentId", k."examDate" DESC, r.id DESC
),
passed_grad AS (
  SELECT DISTINCT r."enrollmentId"
  FROM public.dang_ky_du_thi r
  JOIN public.ky_thi k ON k.id = r."sessionId"
  WHERE r.status = 'APPROVED' AND r.result = 'PASSED' AND k.kind = 'GRADUATION'
),
passed_lic AS (
  SELECT DISTINCT r."enrollmentId"
  FROM public.dang_ky_du_thi r
  JOIN public.ky_thi k ON k.id = r."sessionId"
  WHERE r.status = 'APPROVED' AND r.result = 'PASSED' AND k.kind = 'LICENSING'
)
UPDATE public.ghi_danh e
SET "retakeKind" = CASE
    WHEN EXISTS (SELECT 1 FROM passed_grad pg WHERE pg."enrollmentId" = e.id)
     AND NOT EXISTS (SELECT 1 FROM passed_lic pl WHERE pl."enrollmentId" = e.id)
     AND EXISTS (SELECT 1 FROM latest_lic ll WHERE ll."enrollmentId" = e.id AND ll.result = 'RETAKE')
      THEN 'LICENSING'::public."ExamKind"
    WHEN NOT EXISTS (SELECT 1 FROM passed_grad pg WHERE pg."enrollmentId" = e.id)
     AND EXISTS (SELECT 1 FROM latest_grad lg WHERE lg."enrollmentId" = e.id AND lg.result = 'RETAKE')
      THEN 'GRADUATION'::public."ExamKind"
    ELSE NULL
  END
WHERE e.status::text NOT IN ('LICENSED', 'DROPPED')
  AND e."retakeKind" IS NULL
  AND (
    (EXISTS (SELECT 1 FROM passed_grad pg WHERE pg."enrollmentId" = e.id)
      AND NOT EXISTS (SELECT 1 FROM passed_lic pl WHERE pl."enrollmentId" = e.id)
      AND EXISTS (SELECT 1 FROM latest_lic ll WHERE ll."enrollmentId" = e.id AND ll.result = 'RETAKE'))
    OR
    (NOT EXISTS (SELECT 1 FROM passed_grad pg WHERE pg."enrollmentId" = e.id)
      AND EXISTS (SELECT 1 FROM latest_grad lg WHERE lg."enrollmentId" = e.id AND lg.result = 'RETAKE'))
  );

-- ----------------------------------------------------------------------------
-- 1. Cập nhật xu_ly_sau_ket_qua_thi
-- ----------------------------------------------------------------------------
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
  v_lic_session public.ky_thi;
  v_existing_lic_reg_id int;
  v_new_reg public.dang_ky_du_thi;
  v_auto_scheduled jsonb := null;
  v_expected_lic_date date := null;
  v_new_status text;
  v_failed_parts text;
  v_passed_parts text;
  v_retake_kind text := null;
  v_lic_location_text text := '';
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

  -- Hộp số (MANUAL / AUTO) của khóa học viên đang học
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

        -- Dọn đăng ký thi lại tự động chưa chấm nếu có (Admin sẽ chọn khóa mới để thêm vào)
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
            'Bạn chưa đạt phần %s trong kỳ Thi tốt nghiệp ngày %s nên chưa được dự Thi sát hạch đợt này.%s Khóa hiện tại đã kết thúc (không cần học lại). Vui lòng chờ Admin mở khóa mới và thêm bạn vào khóa mới để thi chung kỳ Thi tốt nghiệp.',
            v_failed_parts,
            to_char(s."examDate", 'DD/MM/YYYY'),
            CASE WHEN v_passed_parts IS NOT NULL THEN format(' Phần %s đã Đạt sẽ được bảo lưu.', v_passed_parts) ELSE '' END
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

      v_expected_lic_date := s."examDate" + 14;

      -- Tìm kỳ Thi sát hạch cách đúng 14 ngày (ưu tiên cùng khóa học classId với kỳ Tốt nghiệp vừa đậu)
      SELECT k.* INTO v_lic_session
      FROM public.ky_thi k
      LEFT JOIN public.lop_hoc lh ON lh.id = k."classId"
      WHERE k.kind = 'LICENSING'
        AND k."licenseClassCode" = s."licenseClassCode"
        AND k."examDate" = v_expected_lic_date
        AND (
          (s."classId" IS NOT NULL AND k."classId" = s."classId")
          OR k."classId" IS NULL
          OR v_student_tx IS NULL
          OR lh.transmission = v_student_tx
        )
      ORDER BY (s."classId" IS NOT NULL AND k."classId" = s."classId") DESC,
               (k."classId" IS NOT NULL) DESC,
               k.id ASC
      LIMIT 1;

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
            "retakeAssignedAt" = NULL,
            "updatedAt" = now()
        WHERE id = e.id;
        v_new_status := 'LICENSED';
      ELSIF e.status::text NOT IN ('DROPPED') THEN
        UPDATE public.ghi_danh
        SET status = 'EXAMINING'::public."TrainingStatus",
            "retakeClassId" = NULL,
            "retakeKind" = NULL,
            "retakeAssignedAt" = NULL,
            "updatedAt" = now()
        WHERE id = e.id;
        v_new_status := 'EXAMINING';
      END IF;

      -- Gửi ĐÚNG 1 thông báo ĐẬU Tốt nghiệp -> nhắc đợi Thi sát hạch cách 14 ngày & đậu cả 2 sẽ được cấp bằng
      PERFORM public.gui_thong_bao_he_thong(
        p_actor_id,
        v_student_user_id,
        format('Kết quả Thi tốt nghiệp (%s): ĐẬU — Đợi Thi sát hạch (%s)', to_char(s."examDate", 'DD/MM/YYYY'), to_char(v_expected_lic_date, 'DD/MM/YYYY')),
        format(
          'Chúc mừng %s! Bạn đã ĐẠT cả Lý thuyết và Sa hình kỳ Thi tốt nghiệp hạng %s ngày %s. Hãy đợi kỳ thi tiếp theo cách đây 14 ngày là kỳ Thi sát hạch (%s %s%s). Khi đậu cả 2 kỳ thi (Tốt nghiệp và Sát hạch), bạn sẽ được cấp bằng lái xe hạng %s.',
          coalesce(v_student_name, 'bạn'),
          s."licenseClassCode",
          to_char(s."examDate", 'DD/MM/YYYY'),
          CASE WHEN v_lic_session.id IS NOT NULL THEN 'đã xếp lịch ngày' ELSE 'dự kiến ngày' END,
          to_char(v_expected_lic_date, 'DD/MM/YYYY'),
          v_lic_location_text,
          s."licenseClassCode"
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

  -- === TRƯỜNG HỢP 2: THI SÁT HẠCH ===
  ELSIF s.kind = 'LICENSING' THEN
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
              "retakeAssignedAt" = NULL,
              "updatedAt" = now()
          WHERE id = e.id;
          v_new_status := 'COMPLETED';
          v_retake_kind := 'LICENSING';
        END IF;

        PERFORM public.gui_thong_bao_he_thong(
          p_actor_id,
          v_student_user_id,
          format('Kết quả Thi sát hạch (%s): Trượt — Chờ dời sang khóa mới', to_char(s."examDate", 'DD/MM/YYYY')),
          format(
            'Bạn chưa đạt kỳ Thi sát hạch ngày %s (kết quả đậu Thi tốt nghiệp vẫn được bảo lưu). Bạn không cần học lại; vui lòng chờ Admin mở khóa mới và thêm bạn vào khóa mới để thi lại chung kỳ Thi sát hạch.',
            to_char(s."examDate", 'DD/MM/YYYY')
          )
        );
      END IF;

    ELSIF x.result = 'PASSED' THEN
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
          "retakeAssignedAt" = NULL,
          "updatedAt" = now()
      WHERE id = e.id;
      v_new_status := 'LICENSED';

      PERFORM public.gui_thong_bao_he_thong(
        p_actor_id,
        v_student_user_id,
        format('Kết quả Thi sát hạch (%s): ĐẬU — Bạn được cấp bằng!', to_char(s."examDate", 'DD/MM/YYYY')),
        format(
          'Chúc mừng %s! Bạn đã đậu cả 2 kỳ thi (Thi tốt nghiệp và Thi sát hạch) hạng %s ngày %s. Bạn được cấp bằng lái xe hạng %s! Quá trình đào tạo và sát hạch đã hoàn tất.',
          coalesce(v_student_name, 'bạn'),
          s."licenseClassCode",
          to_char(s."examDate", 'DD/MM/YYYY'),
          s."licenseClassCode"
        )
      );
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'enrollmentStatus', v_new_status,
    'expectedLicensingDate', CASE WHEN v_expected_lic_date IS NOT NULL THEN to_char(v_expected_lic_date, 'YYYY-MM-DD') ELSE NULL END,
    'autoScheduled', v_auto_scheduled,
    'retakeKind', v_retake_kind
  );
END $function$;

-- ----------------------------------------------------------------------------
-- 2. Cập nhật kt_luu: tự động thêm học viên đã ghép retakeClassId khi tạo kỳ thi mới
-- ----------------------------------------------------------------------------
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
  r_retake record;
  r_gv record;
  v_prev_fail record;
  v_carry_theory public."ExamResult";
  v_carry_sahinh public."ExamResult";
  v_failed_parts text;
  v_comment text;
  v_notified_students int := 0;
  v_notified_retake int := 0;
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
    -- Ưu tiên kiểm tra đúng khóa học nếu kỳ này gắn classId và khóa đó đã có kỳ Tốt nghiệp
    IF s."classId" IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.ky_thi g
      WHERE g.kind = 'GRADUATION' AND g."classId" = s."classId"
    ) THEN
      SELECT EXISTS (
        SELECT 1 FROM public.ky_thi g
        WHERE g.kind = 'GRADUATION'
          AND g."classId" = s."classId"
          AND s."examDate" = (g."examDate" + 14)
      ) INTO grad_exists;
      IF NOT grad_exists THEN
        PERFORM public.loi('Ngày Thi sát hạch phải cách ngày Thi tốt nghiệp của khóa này đúng 2 tuần (14 ngày)');
      END IF;
    ELSE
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

      -- Thông báo cho học viên chính khóa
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

      -- Tự động thêm & thông báo cho học viên thi lại đã được Admin ghép vào khóa mới này (chỉ thi chung, không học lại)
      FOR r_retake IN
        SELECT e.id AS enrollment_id, sp."userId" AS user_id
        FROM public.ghi_danh e
        JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
        WHERE e."retakeClassId" = s."classId"
          AND e."retakeKind" = s.kind
          AND e.status::text NOT IN ('LICENSED', 'DROPPED')
          AND NOT EXISTS (
            SELECT 1 FROM public.dang_ky_du_thi ex
            WHERE ex."sessionId" = s.id AND ex."enrollmentId" = e.id
          )
      LOOP
        v_carry_theory := NULL;
        v_carry_sahinh := NULL;
        v_failed_parts := NULL;

        IF s.kind = 'GRADUATION' THEN
          SELECT d."theoryResult", d."saHinhResult" INTO v_prev_fail
          FROM public.dang_ky_du_thi d
          JOIN public.ky_thi k ON k.id = d."sessionId"
          WHERE d."enrollmentId" = r_retake.enrollment_id
            AND d.status = 'APPROVED'
            AND d.result = 'RETAKE'
            AND k.kind = 'GRADUATION'
            AND k."examDate" < s."examDate"
          ORDER BY k."examDate" DESC, d.id DESC
          LIMIT 1;

          IF FOUND THEN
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
          END IF;
          v_comment := format('Thi lại phần %s (Tốt nghiệp) chung khóa %s (chỉ thi chung, không học lại)', coalesce(v_failed_parts, 'Tốt nghiệp'), coalesce(v_course.code, 'mới'));
        ELSE
          v_comment := format('Thi lại Sát hạch chung khóa %s (chỉ thi chung, không học lại)', coalesce(v_course.code, 'mới'));
        END IF;

        INSERT INTO public.dang_ky_du_thi (
          "sessionId", "enrollmentId", status, "approvedById", "approvedAt",
          "teacherComment", "theoryResult", "saHinhResult"
        )
        VALUES (
          s.id, r_retake.enrollment_id, 'APPROVED'::public."ExamRegStatus",
          me, now(), v_comment, v_carry_theory, v_carry_sahinh
        );

        PERFORM public.gui_thong_bao_he_thong(
          me,
          r_retake.user_id,
          format('Lịch thi lại %s chung khóa %s (%s)', v_kind_label, coalesce(v_course.code, ''), v_date_label),
          format('Bạn đã được xếp lịch thi lại %s%s chung với khóa %s vào ngày %s%s (chỉ thi lại, không cần học lại). Vui lòng mở mục Lịch thi để xem chi tiết.',
            lower(v_kind_label),
            CASE WHEN v_failed_parts IS NOT NULL THEN format(' (phần %s)', v_failed_parts) ELSE '' END,
            coalesce(v_course.code, ''),
            v_date_label,
            v_loc_label)
        );
        v_notified_retake := v_notified_retake + 1;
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

  RETURN public.json_ky_thi(s) || jsonb_build_object(
    'notifiedStudents', v_notified_students,
    'notifiedRetakeStudents', v_notified_retake
  );
END
$function$;

-- ----------------------------------------------------------------------------
-- 3. RPC admin_ghep_thi_lai_vao_khoa: Admin thêm học viên trượt vào khóa mới
--    (chế độ CHỈ THI CHUNG, KHÔNG HỌC LẠI)
-- ----------------------------------------------------------------------------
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
  v_last_fail record;
  v_upcoming_session public.ky_thi;
  v_carry_theory public."ExamResult";
  v_carry_sahinh public."ExamResult";
  v_failed_parts text;
  v_kind_label text;
  v_comment text;
  v_assigned int := 0;
  v_scheduled int := 0;
  v_skipped jsonb := '[]'::jsonb;
BEGIN
  IF p_actor_id IS NULL THEN
    PERFORM public.loi('Thiếu thông tin Admin thực hiện');
  END IF;

  SELECT id, code, name, "licenseClassCode", transmission
  INTO v_course
  FROM public.lop_hoc
  WHERE id = p_class_id;

  IF v_course.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy khóa học đích', 'P0002');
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
      v_skipped := v_skipped || jsonb_build_object('enrollmentId', v_enr_id, 'reason', 'Không thể ghép thi lại vào chính khóa gốc');
      CONTINUE;
    END IF;

    SELECT sp."userId", k."licenseClassCode", k.transmission
    INTO v_user_id, v_stu_class_code, v_stu_tx
    FROM public.ho_so_hoc_vien sp
    JOIN public.ho_so_dang_ky r ON r.id = v_e."registrationId"
    JOIN public.khoa_hoc k ON k.id = r."courseId"
    WHERE sp.id = v_e."studentId";

    IF v_stu_class_code <> v_course."licenseClassCode" THEN
      v_skipped := v_skipped || jsonb_build_object('enrollmentId', v_enr_id, 'reason', format('Khác hạng bằng (%s ≠ %s)', v_stu_class_code, v_course."licenseClassCode"));
      CONTINUE;
    END IF;
    IF v_course.transmission IS NOT NULL AND v_stu_tx IS NOT NULL AND v_stu_tx <> v_course.transmission THEN
      v_skipped := v_skipped || jsonb_build_object('enrollmentId', v_enr_id, 'reason', 'Khác hộp số (số sàn / số tự động)');
      CONTINUE;
    END IF;

    -- Xác định kỳ cần thi lại từ retakeKind hoặc lịch sử trượt gần nhất
    v_kind := v_e."retakeKind";
    IF v_kind IS NULL THEN
      IF EXISTS (
        SELECT 1 FROM public.dang_ky_du_thi d JOIN public.ky_thi k ON k.id = d."sessionId"
        WHERE d."enrollmentId" = v_enr_id AND d.status = 'APPROVED' AND d.result = 'PASSED' AND k.kind = 'GRADUATION'
      ) AND EXISTS (
        SELECT 1 FROM public.dang_ky_du_thi d JOIN public.ky_thi k ON k.id = d."sessionId"
        WHERE d."enrollmentId" = v_enr_id AND d.status = 'APPROVED' AND d.result = 'RETAKE' AND k.kind = 'LICENSING'
      ) THEN
        v_kind := 'LICENSING'::public."ExamKind";
      ELSIF EXISTS (
        SELECT 1 FROM public.dang_ky_du_thi d JOIN public.ky_thi k ON k.id = d."sessionId"
        WHERE d."enrollmentId" = v_enr_id AND d.status = 'APPROVED' AND d.result = 'RETAKE' AND k.kind = 'GRADUATION'
      ) THEN
        v_kind := 'GRADUATION'::public."ExamKind";
      END IF;
    END IF;

    IF v_kind IS NULL THEN
      v_skipped := v_skipped || jsonb_build_object('enrollmentId', v_enr_id, 'reason', 'Học viên chưa ở trạng thái chờ thi lại');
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
        "retakeAssignedAt" = now(),
        "updatedAt" = now()
    WHERE id = v_enr_id;

    v_assigned := v_assigned + 1;
    v_kind_label := CASE WHEN v_kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;

    -- Tìm kỳ thi phù hợp của khóa mới (nếu Admin đã tạo kỳ thi cho khóa mới)
    SELECT k.* INTO v_upcoming_session
    FROM public.ky_thi k
    WHERE k."classId" = p_class_id
      AND k.kind = v_kind
      AND (v_last_fail."examDate" IS NULL OR k."examDate" > v_last_fail."examDate")
    ORDER BY k."examDate" ASC, k.id ASC
    LIMIT 1;

    IF v_upcoming_session.id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.dang_ky_du_thi ex
      WHERE ex."sessionId" = v_upcoming_session.id AND ex."enrollmentId" = v_enr_id
    ) THEN
      v_carry_theory := NULL;
      v_carry_sahinh := NULL;
      v_failed_parts := NULL;

      IF v_kind = 'GRADUATION' THEN
        v_carry_theory := CASE WHEN v_last_fail."theoryResult" = 'PASSED' THEN 'PASSED'::public."ExamResult" ELSE NULL END;
        v_carry_sahinh := CASE WHEN v_last_fail."saHinhResult" = 'PASSED' THEN 'PASSED'::public."ExamResult" ELSE NULL END;
        IF v_last_fail."theoryResult" = 'RETAKE' AND v_last_fail."saHinhResult" = 'RETAKE' THEN
          v_failed_parts := 'Lý thuyết và Sa hình';
        ELSIF v_last_fail."theoryResult" = 'RETAKE' THEN
          v_failed_parts := 'Lý thuyết';
        ELSIF v_last_fail."saHinhResult" = 'RETAKE' THEN
          v_failed_parts := 'Sa hình';
        ELSE
          v_failed_parts := 'Tốt nghiệp';
        END IF;
        v_comment := format('Thi lại phần %s (Tốt nghiệp) chung khóa %s (chỉ thi chung, không học lại)', v_failed_parts, v_course.code);
      ELSE
        v_comment := format('Thi lại Sát hạch chung khóa %s (chỉ thi chung, không học lại)', v_course.code);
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
        format('Đã thêm vào khóa %s để thi lại %s (%s)', v_course.code, lower(v_kind_label), to_char(v_upcoming_session."examDate", 'DD/MM/YYYY')),
        format('Admin đã thêm bạn vào khóa %s để thi lại chung kỳ %s%s vào ngày %s%s (chỉ đi thi chung, không cần học lại).',
          v_course.code,
          v_kind_label,
          CASE WHEN v_failed_parts IS NOT NULL THEN format(' (phần %s)', v_failed_parts) ELSE '' END,
          to_char(v_upcoming_session."examDate", 'DD/MM/YYYY'),
          CASE WHEN nullif(btrim(coalesce(v_upcoming_session.location, '')), '') IS NOT NULL THEN ' tại ' || btrim(v_upcoming_session.location) ELSE '' END)
      );
    ELSE
      PERFORM public.gui_thong_bao_he_thong(
        p_actor_id,
        v_user_id,
        format('Đã thêm vào khóa %s để thi lại %s', v_course.code, lower(v_kind_label)),
        format('Admin đã thêm bạn vào khóa %s để thi lại chung kỳ %s (chỉ đi thi chung, không cần học lại). Bạn sẽ nhận thông báo ngày thi ngay khi khóa mở lịch thi.',
          v_course.code,
          v_kind_label)
      );
    END IF;

    INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after)
    VALUES (
      p_actor_id,
      'ASSIGN_RETAKE_TO_COURSE',
      'Enrollment',
      v_enr_id::text,
      jsonb_build_object('retakeClassId', p_class_id, 'retakeClassCode', v_course.code, 'retakeKind', v_kind)
    );
  END LOOP;

  RETURN jsonb_build_object(
    'assignedCount', v_assigned,
    'scheduledCount', v_scheduled,
    'courseCode', v_course.code,
    'skipped', v_skipped
  );
END $function$;

REVOKE ALL ON FUNCTION public.admin_ghep_thi_lai_vao_khoa(integer[], integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_ghep_thi_lai_vao_khoa(integer[], integer, integer) TO service_role;
