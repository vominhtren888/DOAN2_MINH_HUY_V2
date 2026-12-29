-- Admin xếp lịch thi cho học viên sẽ duyệt trực tiếp (APPROVED) và gửi thông báo ngay, không ở trạng thái chờ duyệt.
-- Đồng thời dọn các bản ghi PENDING cũ của học viên chưa đạt 100% 3 điều kiện (đúng quy tắc không sắp vào lịch thi khi chưa đủ 100%).

DELETE FROM public.exam_registrations er
WHERE er.status = 'PENDING'
  AND NOT coalesce((public.kiem_tra_dieu_kien_enrollment(er."enrollmentId")->>'allMet')::boolean, false);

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

  SELECT e.status, r.id reg, r."feeSchedule" lich, r."installment2DueDate" han,
         c."licenseClassCode" code, sp."userId" student_user_id
  INTO h
  FROM public.enrollments e
  JOIN public.student_profiles sp ON sp.id = e."studentId"
  JOIN public.registrations r ON r.id = e."registrationId"
  JOIN public.courses c ON c.id = r."courseId"
  WHERE e.id = p_enrollment;

  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code <> s."licenseClassCode" THEN PERFORM public.loi('Học viên không đúng hạng của kỳ thi'); END IF;
  IF h.status::text NOT IN ('STUDYING', 'COMPLETED', 'EXAMINING') THEN PERFORM public.loi('Học viên không ở trạng thái được dự thi'); END IF;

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
