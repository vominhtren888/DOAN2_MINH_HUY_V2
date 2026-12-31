-- ============================================================================
-- Cổng kiểm tra 100% 4 điều kiện dự thi & nhập kết quả Tốt nghiệp kèm lịch Thi sát hạch:
--   1. Thêm cột "retakeReason" ('FAILED' | 'INELIGIBLE') trên public.ghi_danh
--      để phân biệt học viên trượt thi (chỉ thi lại, không học lại) với học viên
--      chưa đủ 100% 4 điều kiện (dời khóa sau & phải hoàn thành đủ 4 điều kiện).
--   2. RPC kiem_tra_dieu_kien_danh_sach(int[]) lấy batch trạng thái 4 ĐK (chống N+1).
--   3. RPC admin_doi_chua_du_dieu_kien_khoa_sau(...) hoãn thi & dời sang khóa sau.
--   4. Cập nhật xu_ly_sau_ket_qua_thi(...) nhận p_licensing_date & p_licensing_location:
--      mặc định +14 ngày, cho phép chỉnh ngày > ngày Tốt nghiệp, tự upsert kỳ Thi sát hạch
--      cho CẢ KHÓA và đồng bộ thông báo tới học viên đã đậu cùng khóa nếu đổi ngày.
--   5. Cập nhật kt_luu(...) nới điều kiện Sát hạch từ (= +14 ngày) sang (> ngày Tốt nghiệp).
--   6. Cập nhật admin_ghep_thi_lai_vao_khoa(...) giữ đúng retakeReason ('FAILED' / 'INELIGIBLE').
-- ============================================================================

ALTER TABLE public.ghi_danh
  ADD COLUMN IF NOT EXISTS "retakeReason" text
    CHECK ("retakeReason" IS NULL OR "retakeReason" IN ('FAILED', 'INELIGIBLE'));

UPDATE public.ghi_danh
SET "retakeReason" = 'FAILED'
WHERE "retakeKind" IS NOT NULL AND "retakeReason" IS NULL;

-- ----------------------------------------------------------------------------
-- 1. Batch check 4 điều kiện dự thi (tránh N+1 query trên trang Admin kỳ thi)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.kiem_tra_dieu_kien_danh_sach(p_enrollment_ids integer[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_role text := public.auth_role();
BEGIN
  IF v_role <> 'ADMIN' AND coalesce(current_setting('request.jwt.claims', true)::jsonb->>'role', '') <> 'service_role' THEN
    PERFORM public.loi('Không có quyền', '42501');
  END IF;

  IF p_enrollment_ids IS NULL OR cardinality(p_enrollment_ids) = 0 THEN
    RETURN '{}'::jsonb;
  END IF;

  RETURN coalesce((
    SELECT jsonb_object_agg(u.id::text, public.kiem_tra_dieu_kien_enrollment(u.id))
    FROM (SELECT DISTINCT unnest(p_enrollment_ids) AS id) u
  ), '{}'::jsonb);
END $function$;

REVOKE ALL ON FUNCTION public.kiem_tra_dieu_kien_danh_sach(integer[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kiem_tra_dieu_kien_danh_sach(integer[]) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. RPC dời học viên chưa đủ 100% 4 điều kiện sang khóa sau
-- ----------------------------------------------------------------------------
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

  SELECT sp."userId", k."licenseClassCode", k.transmission
  INTO v_user_id, v_stu_class_code, v_stu_tx
  FROM public.ho_so_hoc_vien sp
  JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
  JOIN public.khoa_hoc k ON k.id = r."courseId"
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
    IF v_course."licenseClassCode" <> v_stu_class_code THEN
      PERFORM public.loi(format('Khóa đích khác hạng bằng (%s ≠ %s).', v_course."licenseClassCode", v_stu_class_code));
    END IF;
    IF v_course.transmission IS NOT NULL AND v_stu_tx IS NOT NULL AND v_course.transmission <> v_stu_tx THEN
      PERFORM public.loi('Khóa đích khác hộp số (số sàn / số tự động).');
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

  -- Nếu là Tốt nghiệp thì hủy luôn suất Sát hạch chưa thi cùng đợt (nếu có)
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

REVOKE ALL ON FUNCTION public.admin_doi_chua_du_dieu_kien_khoa_sau(integer, integer, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_doi_chua_du_dieu_kien_khoa_sau(integer, integer, integer, text) TO service_role;

-- ----------------------------------------------------------------------------
-- 3. Cập nhật xu_ly_sau_ket_qua_thi: nhận p_licensing_date & upsert kỳ Sát hạch cho cả khóa
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.xu_ly_sau_ket_qua_thi(integer, integer);
CREATE OR REPLACE FUNCTION public.xu_ly_sau_ket_qua_thi(
  p_reg_id integer,
  p_actor_id integer,
  p_licensing_date date DEFAULT NULL,
  p_licensing_location text DEFAULT NULL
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

      v_expected_lic_date := coalesce(p_licensing_date, s."examDate" + 14);
      IF v_expected_lic_date <= s."examDate" THEN
        PERFORM public.loi('Ngày Thi sát hạch phải sau ngày Thi tốt nghiệp.');
      END IF;
      v_days_gap := (v_expected_lic_date - s."examDate");
      v_target_lic_loc := coalesce(nullif(btrim(coalesce(p_licensing_location, '')), ''), 'Trung tâm sát hạch lái xe Khang Minh Cà Mau');

      -- Upsert kỳ Thi sát hạch cho cả khóa học (nếu kỳ Tốt nghiệp gắn classId)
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

            -- Báo cập nhật lịch cho các học viên khác đã có trong kỳ Sát hạch của khóa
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
        -- Kỳ thi không gắn khóa: tìm kỳ LICENSING trùng ngày
        SELECT k.* INTO v_lic_session
        FROM public.ky_thi k
        WHERE k.kind = 'LICENSING'
          AND k."licenseClassCode" = s."licenseClassCode"
          AND k."examDate" = v_expected_lic_date
        ORDER BY k.id ASC
        LIMIT 1;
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
      ELSIF e.status::text NOT IN ('DROPPED') THEN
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
          'Chúc mừng %s! Bạn đã ĐẠT cả Lý thuyết và Sa hình kỳ Thi tốt nghiệp hạng %s ngày %s. Hãy đợi kỳ thi tiếp theo cách đây %s ngày là kỳ Thi sát hạch (%s %s%s). Khi đậu cả 2 kỳ thi (Tốt nghiệp và Sát hạch), bạn sẽ được cấp bằng lái xe hạng %s.',
          coalesce(v_student_name, 'bạn'),
          s."licenseClassCode",
          to_char(s."examDate", 'DD/MM/YYYY'),
          v_days_gap,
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
          "retakeReason" = NULL,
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
    'retakeKind', v_retake_kind,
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

-- ----------------------------------------------------------------------------
-- 4. Cập nhật kt_luu: cho phép Admin chọn ngày Thi sát hạch tùy chỉnh (> ngày Tốt nghiệp; mặc định +14 ngày ở UI)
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
    IF s."classId" IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.ky_thi g
      WHERE g.kind = 'GRADUATION' AND g."classId" = s."classId"
    ) THEN
      SELECT EXISTS (
        SELECT 1 FROM public.ky_thi g
        WHERE g.kind = 'GRADUATION'
          AND g."classId" = s."classId"
          AND s."examDate" > g."examDate"
      ) INTO grad_exists;
      IF NOT grad_exists THEN
        PERFORM public.loi('Ngày Thi sát hạch phải sau ngày Thi tốt nghiệp của khóa này (mặc định cách 14 ngày)');
      END IF;
    ELSE
      SELECT EXISTS (
        SELECT 1 FROM public.ky_thi g
        WHERE g.kind = 'GRADUATION' AND g."licenseClassCode" = s."licenseClassCode"
      ) INTO has_any_grad;
      IF NOT has_any_grad THEN
        PERFORM public.loi('Cần tạo kỳ Thi tốt nghiệp cho hạng này trước; Thi sát hạch mặc định cách Thi tốt nghiệp 14 ngày');
      END IF;
      SELECT EXISTS (
        SELECT 1 FROM public.ky_thi g
        WHERE g.kind = 'GRADUATION'
          AND g."licenseClassCode" = s."licenseClassCode"
          AND s."examDate" > g."examDate"
      ) INTO grad_exists;
      IF NOT grad_exists THEN
        PERFORM public.loi('Ngày Thi sát hạch phải sau ngày Thi tốt nghiệp cùng hạng (mặc định cách 14 ngày)');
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
          format('Trung tâm đã tạo kỳ %s cho khóa %s vào ngày %s%s. Vui lòng hoàn thành đủ 100%% 4 điều kiện và mở mục Lịch thi để xem chi tiết.',
            v_kind_label, coalesce(v_course.code, ''), v_date_label, v_loc_label)
        );
        v_notified_students := v_notified_students + 1;
      END LOOP;

      FOR r_retake IN
        SELECT e.id AS enrollment_id, sp."userId" AS user_id, e."retakeReason" AS retake_reason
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

        IF r_retake.retake_reason = 'INELIGIBLE' THEN
          v_comment := format('Dời thi %s chung khóa %s do chưa đủ 4 điều kiện (cần hoàn thành 100%% trước ngày thi)', lower(v_kind_label), coalesce(v_course.code, 'mới'));
        ELSIF s.kind = 'GRADUATION' THEN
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
          format('Lịch %s chung khóa %s (%s)',
            CASE WHEN r_retake.retake_reason = 'INELIGIBLE' THEN 'dời thi ' || lower(v_kind_label) ELSE 'thi lại ' || v_kind_label END,
            coalesce(v_course.code, ''), v_date_label),
          CASE
            WHEN r_retake.retake_reason = 'INELIGIBLE' THEN
              format('Bạn được xếp dự kỳ %s chung với khóa %s vào ngày %s%s. Vui lòng hoàn thành đủ 100%% 4 điều kiện trước ngày thi để đủ điều kiện dự thi.',
                lower(v_kind_label), coalesce(v_course.code, ''), v_date_label, v_loc_label)
            ELSE
              format('Bạn đã được xếp lịch thi lại %s%s chung với khóa %s vào ngày %s%s (chỉ thi lại, không cần học lại). Vui lòng mở mục Lịch thi để xem chi tiết.',
                lower(v_kind_label),
                CASE WHEN v_failed_parts IS NOT NULL THEN format(' (phần %s)', v_failed_parts) ELSE '' END,
                coalesce(v_course.code, ''), v_date_label, v_loc_label)
          END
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
-- 5. Cập nhật admin_ghep_thi_lai_vao_khoa: giữ nguyên retakeReason ('FAILED' / 'INELIGIBLE')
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
  v_reason text;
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
      v_skipped := v_skipped || jsonb_build_object('enrollmentId', v_enr_id, 'reason', 'Không thể ghép vào chính khóa gốc');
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
      ELSIF v_kind = 'GRADUATION' THEN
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
        format('Đã thêm vào khóa %s (%s %s)', v_course.code,
          CASE WHEN v_reason = 'INELIGIBLE' THEN 'dời thi' ELSE 'thi lại' END,
          to_char(v_upcoming_session."examDate", 'DD/MM/YYYY')),
        CASE
          WHEN v_reason = 'INELIGIBLE' THEN
            format('Admin đã dời bạn vào khóa %s để dự kỳ %s ngày %s%s. Vui lòng hoàn thành đủ 100%% 4 điều kiện trước ngày thi.',
              v_course.code, v_kind_label, to_char(v_upcoming_session."examDate", 'DD/MM/YYYY'),
              CASE WHEN nullif(btrim(coalesce(v_upcoming_session.location, '')), '') IS NOT NULL THEN ' tại ' || btrim(v_upcoming_session.location) ELSE '' END)
          ELSE
            format('Admin đã thêm bạn vào khóa %s để thi lại chung kỳ %s%s vào ngày %s%s (chỉ đi thi chung, không cần học lại).',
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
        format('Đã thêm vào khóa %s để %s %s', v_course.code,
          CASE WHEN v_reason = 'INELIGIBLE' THEN 'dời thi' ELSE 'thi lại' END,
          lower(v_kind_label)),
        CASE
          WHEN v_reason = 'INELIGIBLE' THEN
            format('Admin đã dời bạn vào khóa %s để dự kỳ %s. Vui lòng hoàn thành đủ 100%% 4 điều kiện trước ngày thi của khóa mới.', v_course.code, v_kind_label)
          ELSE
            format('Admin đã thêm bạn vào khóa %s để thi lại chung kỳ %s (chỉ đi thi chung, không cần học lại). Bạn sẽ nhận thông báo ngày thi ngay khi khóa mở lịch thi.', v_course.code, v_kind_label)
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
