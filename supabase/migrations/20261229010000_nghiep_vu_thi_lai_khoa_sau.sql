-- Nghiệp vụ kết quả thi & thi lại cùng khóa sau (chỉ thi lại phần đã trượt, không học lại):
-- 1. Trượt Thi tốt nghiệp -> không được thi Sát hạch, kết thúc khóa hiện tại (COMPLETED), xếp thi lại Tốt nghiệp cùng khóa sau (không học lại).
-- 2. Đậu Thi tốt nghiệp -> mở khóa & tiếp tục dự Thi sát hạch (EXAMINING).
-- 3. Rớt Thi sát hạch -> kết thúc khóa hiện tại (COMPLETED), vào lịch thi sát hạch chung với khóa sau (không học lại).
-- 4. Đậu Thi sát hạch -> kết thúc hoàn toàn (LICENSED - Đã cấp bằng).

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
  v_has_passed_grad boolean;
  v_has_passed_lic boolean;
  v_next_session public.ky_thi;
  v_new_reg public.dang_ky_du_thi;
  v_auto_scheduled jsonb := null;
  v_new_status text;
BEGIN
  SELECT * INTO x FROM public.dang_ky_du_thi WHERE id = p_reg_id;
  IF x.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy đăng ký dự thi', 'P0002');
  END IF;

  SELECT * INTO s FROM public.ky_thi WHERE id = x."sessionId";
  SELECT * INTO e FROM public.ghi_danh WHERE id = x."enrollmentId" FOR UPDATE;
  SELECT sp."userId" INTO v_student_user_id FROM public.ho_so_hoc_vien sp WHERE sp.id = e."studentId";

  v_new_status := e.status::text;

  -- Kiểm tra học viên đã đậu Tốt nghiệp / Sát hạch ở bất kỳ kỳ thi APPROVED nào chưa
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

  -- === TRƯỜNG HỢP 1: THI TỐT NGHIỆP ===
  IF s.kind = 'GRADUATION' THEN
    IF x.result = 'RETAKE' THEN
      IF NOT v_has_passed_grad THEN
        -- Không được thi sát hạch: xóa kết quả sát hạch (nếu có)
        UPDATE public.dang_ky_du_thi r
        SET result = NULL, "resultNote" = NULL, "updatedAt" = now()
        FROM public.ky_thi k
        WHERE r."sessionId" = k.id
          AND r."enrollmentId" = x."enrollmentId"
          AND k.kind = 'LICENSING';

        -- Kết thúc khóa hiện tại (không cần học lại cùng khóa sau)
        IF e.status::text NOT IN ('LICENSED', 'DROPPED') THEN
          UPDATE public.ghi_danh
          SET status = 'COMPLETED'::public."TrainingStatus",
              "endedAt" = COALESCE("endedAt", now()),
              "updatedAt" = now()
          WHERE id = e.id;
          v_new_status := 'COMPLETED';
        END IF;

        -- Nếu đã có kỳ Thi tốt nghiệp khóa sau (cùng hạng, ngày thi sau đợt vừa trượt) -> tự động xếp lịch thi lại
        SELECT k.* INTO v_next_session
        FROM public.ky_thi k
        WHERE k.kind = 'GRADUATION'
          AND k."licenseClassCode" = s."licenseClassCode"
          AND k."examDate" > s."examDate"
          AND NOT EXISTS (
            SELECT 1 FROM public.dang_ky_du_thi ex
            WHERE ex."sessionId" = k.id AND ex."enrollmentId" = x."enrollmentId"
          )
        ORDER BY k."examDate" ASC, k.id ASC
        LIMIT 1;

        IF v_next_session.id IS NOT NULL THEN
          INSERT INTO public.dang_ky_du_thi (
            "sessionId", "enrollmentId", status, "approvedById", "approvedAt",
            "eligibilitySnapshot", "teacherComment"
          )
          VALUES (
            v_next_session.id, x."enrollmentId", 'APPROVED'::public."ExamRegStatus",
            p_actor_id, now(), x."eligibilitySnapshot",
            'Thi lại Tốt nghiệp cùng khóa sau (chỉ thi lại, không học lại)'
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
            'Kết quả Thi tốt nghiệp: Chưa đạt — Đã xếp lịch thi lại khóa sau',
            format(
              'Bạn chưa đạt kỳ Thi tốt nghiệp ngày %s nên không được dự Thi sát hạch đợt này. Khóa học hiện tại đã kết thúc (không cần học lại), bạn đã được xếp lịch thi lại Thi tốt nghiệp vào ngày %s cùng khóa sau.',
              to_char(s."examDate", 'DD/MM/YYYY'),
              to_char(v_next_session."examDate", 'DD/MM/YYYY')
            )
          );
        ELSE
          PERFORM public.gui_thong_bao_he_thong(
            p_actor_id,
            v_student_user_id,
            'Kết quả Thi tốt nghiệp: Chưa đạt — Chờ thi lại cùng khóa sau',
            format(
              'Bạn chưa đạt kỳ Thi tốt nghiệp ngày %s nên không được dự Thi sát hạch đợt này. Khóa học hiện tại đã kết thúc, bạn không cần học lại mà chỉ chờ trung tâm xếp lịch thi lại phần Thi tốt nghiệp vào khóa sau.',
              to_char(s."examDate", 'DD/MM/YYYY')
            )
          );
        END IF;
      END IF;

    ELSIF x.result = 'PASSED' THEN
      -- Dọn bản ghi thi lại Tốt nghiệp tự động (nếu trước đó lỡ bấm Trượt rồi đổi lại Đậu)
      DELETE FROM public.dang_ky_du_thi r
      USING public.ky_thi k
      WHERE r."sessionId" = k.id
        AND r."enrollmentId" = x."enrollmentId"
        AND k.kind = 'GRADUATION'
        AND k."examDate" > s."examDate"
        AND r.result IS NULL
        AND coalesce(r."teacherComment", '') LIKE 'Thi lại Tốt nghiệp cùng khóa sau%';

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
    END IF;

  -- === TRƯỜNG HỢP 2: THI SÁT HẠCH ===
  ELSIF s.kind = 'LICENSING' THEN
    IF x.result = 'RETAKE' THEN
      IF NOT v_has_passed_lic THEN
        -- Kết thúc khóa học gốc, không cần học lại, vào lịch thi sát hạch chung với khóa sau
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
        WHERE k.kind = 'LICENSING'
          AND k."licenseClassCode" = s."licenseClassCode"
          AND k."examDate" > s."examDate"
          AND NOT EXISTS (
            SELECT 1 FROM public.dang_ky_du_thi ex
            WHERE ex."sessionId" = k.id AND ex."enrollmentId" = x."enrollmentId"
          )
        ORDER BY k."examDate" ASC, k.id ASC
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
            'Kết quả Thi sát hạch: Chưa đạt — Đã xếp lịch thi lại cùng khóa sau',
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
            'Kết quả Thi sát hạch: Chưa đạt — Chờ lịch thi chung với khóa sau',
            format(
              'Bạn chưa đạt kỳ Thi sát hạch ngày %s. Bạn không cần học lại; trung tâm sẽ xếp bạn vào lịch Thi sát hạch chung với khóa sau ngay khi có lịch.',
              to_char(s."examDate", 'DD/MM/YYYY')
            )
          );
        END IF;
      END IF;

    ELSIF x.result = 'PASSED' THEN
      -- Dọn bản ghi thi lại Sát hạch tự động (nếu trước đó lỡ bấm Trượt rồi đổi lại Đậu)
      DELETE FROM public.dang_ky_du_thi r
      USING public.ky_thi k
      WHERE r."sessionId" = k.id
        AND r."enrollmentId" = x."enrollmentId"
        AND k.kind = 'LICENSING'
        AND k."examDate" > s."examDate"
        AND r.result IS NULL
        AND coalesce(r."teacherComment", '') LIKE 'Thi lại Sát hạch cùng khóa sau%';

      -- Đậu sát hạch -> Kết thúc (Đã cấp bằng)
      UPDATE public.ghi_danh
      SET status = 'LICENSED'::public."TrainingStatus",
          "endedAt" = COALESCE("endedAt", now()),
          "updatedAt" = now()
      WHERE id = e.id;
      v_new_status := 'LICENSED';

      PERFORM public.gui_thong_bao_he_thong(
        p_actor_id,
        v_student_user_id,
        'Chúc mừng đậu Thi sát hạch — Hoàn tất khóa học',
        format(
          'Chúc mừng bạn đã đậu kỳ Thi sát hạch hạng %s ngày %s! Quá trình đào tạo và sát hạch của bạn đã hoàn tất.',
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

REVOKE ALL ON FUNCTION public.xu_ly_sau_ket_qua_thi(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xu_ly_sau_ket_qua_thi(integer, integer) TO service_role;

-- Cập nhật kt_ket_qua: kiểm tra ràng buộc đậu Tốt nghiệp trước khi chấm Sát hạch + đồng bộ trạng thái & thi lại khóa sau
CREATE OR REPLACE FUNCTION public.kt_ket_qua(p_id integer, p_result text, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  x public.dang_ky_du_thi;
  s public.ky_thi;
  v_passed_grad boolean;
BEGIN
  IF p_result IS NULL THEN PERFORM public.loi('Thiếu kết quả'); END IF;

  SELECT * INTO x FROM public.dang_ky_du_thi WHERE id = p_id AND status = 'APPROVED' FOR UPDATE;
  IF x.id IS NULL THEN PERFORM public.loi('Chỉ nhập kết quả cho học viên đã được duyệt dự thi', '23505'); END IF;

  SELECT * INTO s FROM public.ky_thi WHERE id = x."sessionId";
  IF s.kind = 'LICENSING' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.dang_ky_du_thi r
      JOIN public.ky_thi k ON k.id = r."sessionId"
      WHERE r."enrollmentId" = x."enrollmentId"
        AND r.status = 'APPROVED'
        AND r.result = 'PASSED'
        AND k.kind = 'GRADUATION'
    ) INTO v_passed_grad;
    IF NOT v_passed_grad THEN
      PERFORM public.loi('Học viên chưa đậu Thi tốt nghiệp nên không được dự Thi sát hạch.');
    END IF;
  END IF;

  UPDATE public.dang_ky_du_thi
  SET result = p_result::public."ExamResult",
      "resultNote" = nullif(btrim(p_note), ''),
      "resultRecordedById" = me,
      "updatedAt" = now()
  WHERE id = p_id
  RETURNING * INTO x;

  PERFORM public.ghi_nhat_ky('SET_EXAM_RESULT', 'ExamRegistration', p_id::text, jsonb_build_object('result', p_result));
  PERFORM public.xu_ly_sau_ket_qua_thi(x.id, me);

  RETURN public.json_dang_ky_thi(x);
END $function$;

-- Cập nhật kt_duyet: kiểm tra bắt buộc đậu Tốt nghiệp khi duyệt Thi sát hạch ngay trong DB
CREATE OR REPLACE FUNCTION public.kt_duyet(p_id integer, p_approve boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  x public.dang_ky_du_thi;
  s public.ky_thi;
  dk jsonb;
  v_student_user_id int;
  v_kind_label text;
  v_passed_grad boolean;
BEGIN
  IF p_approve IS NULL THEN PERFORM public.loi('Thiếu quyết định duyệt'); END IF;
  SELECT * INTO x FROM public.dang_ky_du_thi WHERE id = p_id FOR UPDATE;
  IF x.id IS NULL THEN PERFORM public.loi('Không có đăng ký dự thi này', 'P0002'); END IF;
  IF x.status <> 'PENDING' THEN PERFORM public.loi('Đăng ký không còn ở trạng thái chờ duyệt', '23505'); END IF;

  SELECT * INTO s FROM public.ky_thi WHERE id = x."sessionId";

  IF p_approve AND s.kind = 'LICENSING' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.dang_ky_du_thi r
      JOIN public.ky_thi k ON k.id = r."sessionId"
      WHERE r."enrollmentId" = x."enrollmentId"
        AND r.status = 'APPROVED'
        AND r.result = 'PASSED'
        AND k.kind = 'GRADUATION'
    ) INTO v_passed_grad;
    IF NOT v_passed_grad THEN
      PERFORM public.loi('Học viên chưa đậu Thi tốt nghiệp, không thể duyệt dự Thi sát hạch.');
    END IF;
  END IF;

  dk := public.dieu_kien_du_thi(x);
  IF p_approve AND NOT coalesce((dk->>'allMet')::boolean, false) THEN
    PERFORM public.loi('Học viên chưa đạt 100% cả 3 tiến độ (Lý thuyết 20/20 đề đạt, DAT 100% km + 2 giờ ban đêm, Sa hình 2 giờ) nên chưa thể duyệt lịch thi');
  END IF;

  UPDATE public.dang_ky_du_thi
  SET status = (CASE WHEN p_approve THEN 'APPROVED' ELSE 'REJECTED' END)::public."ExamRegStatus",
      "eligibilitySnapshot" = dk, "approvedById" = me, "approvedAt" = now(), "updatedAt" = now()
  WHERE id = p_id RETURNING * INTO x;

  PERFORM public.ghi_nhat_ky(CASE WHEN p_approve THEN 'APPROVE_EXAM_REGISTRATION' ELSE 'REJECT_EXAM_REGISTRATION' END, 'ExamRegistration', p_id::text);

  SELECT sp."userId" INTO v_student_user_id
  FROM public.ghi_danh e JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
  WHERE e.id = x."enrollmentId";

  v_kind_label := CASE WHEN s.kind = 'GRADUATION' THEN 'Thi tốt nghiệp' ELSE 'Thi sát hạch' END;
  IF p_approve THEN
    PERFORM public.gui_thong_bao_he_thong(
      me,
      v_student_user_id,
      format('Lịch %s hạng %s đã được duyệt', lower(v_kind_label), s."licenseClassCode"),
      format('Admin đã duyệt lịch %s hạng %s cho bạn vào ngày %s%s. Vui lòng xem chi tiết tại mục Lịch thi.',
        v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'),
        CASE WHEN s.location IS NOT NULL THEN ' tại ' || s.location ELSE '' END)
    );
  ELSE
    PERFORM public.gui_thong_bao_he_thong(
      me,
      v_student_user_id,
      format('Đề xuất %s hạng %s không được duyệt', lower(v_kind_label), s."licenseClassCode"),
      format('Đề xuất lịch %s hạng %s ngày %s chưa được Admin duyệt. Vui lòng liên hệ giáo viên hoặc trung tâm để biết thêm chi tiết.',
        v_kind_label, s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'))
    );
  END IF;

  RETURN public.json_dang_ky_thi(x);
END $function$;

-- Cập nhật kt_them:
-- - Chặn xếp thi nếu học viên đã đậu Sát hạch (LICENSED)
-- - Chặn xếp Thi tốt nghiệp nếu đã đậu Tốt nghiệp
-- - Chặn xếp Thi sát hạch nếu đã trượt Tốt nghiệp (chưa đậu) hoặc chưa có kỳ Thi tốt nghiệp trước đó
-- - Hỗ trợ xếp thi lại cho học viên đã kết thúc khóa gốc (COMPLETED) vào kỳ thi khóa sau (chỉ thi lại, không học lại)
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
  v_kind_label text;
  v_passed_grad boolean;
  v_passed_lic boolean;
  v_latest_grad record;
  v_is_retake boolean;
  v_comment text := NULL;
BEGIN
  SELECT * INTO s FROM public.ky_thi WHERE id = p_session;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;

  SELECT e.status, e."enrolledAt", r.id reg, r."feeSchedule" lich, r."installment2DueDate" han,
         c."licenseClassCode" code, sp."userId" student_user_id,
         cl."startDate" class_start, cl."endDate" class_end
  INTO h
  FROM public.ghi_danh e
  JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
  JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
  JOIN public.khoa_hoc c ON c.id = r."courseId"
  LEFT JOIN public.lop_hoc cl ON cl.id = e."classId"
  WHERE e.id = p_enrollment;

  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code <> s."licenseClassCode" THEN PERFORM public.loi('Học viên không đúng hạng của kỳ thi'); END IF;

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

  -- Kiểm tra đây có phải lượt thi lại cùng khóa sau không
  SELECT EXISTS (
    SELECT 1
    FROM public.dang_ky_du_thi d
    JOIN public.ky_thi k ON k.id = d."sessionId"
    WHERE d."enrollmentId" = p_enrollment
      AND d.status = 'APPROVED'
      AND d.result = 'RETAKE'
      AND k.kind = s.kind
      AND k."examDate" < s."examDate"
  ) INTO v_is_retake;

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
    v_comment := format('Thi lại %s cùng khóa sau (chỉ thi lại, không học lại)', v_kind_label);
  END IF;

  BEGIN
    INSERT INTO public.dang_ky_du_thi (
      "sessionId", "enrollmentId", status, "approvedById", "approvedAt", "eligibilitySnapshot", "teacherComment"
    )
    VALUES (
      p_session, p_enrollment, 'APPROVED'::public."ExamRegStatus", me, now(), dk, v_comment
    )
    RETURNING * INTO x;
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Học viên đã có trong kỳ thi này', '23505');
  END;

  -- Chuyển trạng thái ghi danh sang EXAMINING nếu đang STUDYING
  IF h.status::text = 'STUDYING' THEN
    UPDATE public.ghi_danh SET status = 'EXAMINING'::public."TrainingStatus", "updatedAt" = now() WHERE id = p_enrollment;
  END IF;

  PERFORM public.ghi_nhat_ky('ADD_EXAM_REGISTRATION', 'ExamRegistration', x.id::text,
    jsonb_build_object('sessionId', p_session, 'enrollmentId', p_enrollment, 'isRetake', v_is_retake));

  IF v_is_retake THEN
    PERFORM public.gui_thong_bao_he_thong(
      me,
      h.student_user_id,
      format('Đã xếp lịch thi lại %s hạng %s cùng khóa sau', v_kind_label, s."licenseClassCode"),
      format('Admin đã xếp lịch thi lại Thi %s hạng %s cho bạn vào ngày %s%s (chỉ thi lại phần đã trượt, không cần học lại). Vui lòng xem chi tiết tại mục Lịch thi.',
        lower(v_kind_label), s."licenseClassCode", to_char(s."examDate", 'DD/MM/YYYY'),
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
