-- Mốc C: kỳ thi + 4 điều kiện dự thi (BR17), tập thêm, phí phát sinh, lớp, đợt khai giảng, yêu cầu tư vấn.

-- ===== BR17: tính tại thời điểm xem =====
CREATE FUNCTION public.dieu_kien_du_thi(x public.exam_registrations) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH e AS (SELECT en.*, c."licenseClassCode" code FROM public.enrollments en JOIN public.registrations r ON r.id = en."registrationId" JOIN public.courses c ON c.id = r."courseId" WHERE en.id = x."enrollmentId"),
  bai AS (
    SELECT count(l.id)::int total, count(p."lessonId")::int done
    FROM e JOIN public.lessons l ON l."isPublished"
    JOIN public.learning_modules m ON m.id = l."moduleId" AND m."isPublished" AND (m."licenseClassCode" IS NULL OR m."licenseClassCode" = e.code)
    LEFT JOIN public.student_lesson_progress p ON p."lessonId" = l.id AND p."enrollmentId" = e.id AND p."completedAt" IS NOT NULL),
  t AS (SELECT public.thanh_toan_tom_tat(e."registrationId") tt FROM e),
  k AS (
    SELECT bai.total, bai.done, CASE WHEN bai.total > 0 THEN bai.done * 100 / bai.total ELSE 0 END pct,
      EXISTS (SELECT 1 FROM public.exam_attempts a WHERE a."enrollmentId" = x."enrollmentId" AND a.passed) mock,
      (SELECT coalesce((public.dat_tien_do_cua(en)->'counted'->>'done')::boolean, false) FROM public.enrollments en WHERE en.id = x."enrollmentId") dat,
      coalesce(x."simulationScore" >= 5, false) sim,
      coalesce((SELECT (tt->>'debt')::int FROM t), 0) debt,
      coalesce((SELECT sum((i->>'amount')::int) FROM t, jsonb_array_elements(t.tt->'items') i), 0) tuition
    FROM bai),
  c AS (SELECT k.*, (total > 0 AND pct >= 70 AND mock) theory_ok, (tuition > 0 AND debt = 0) fee_ok FROM k)
  SELECT jsonb_build_object(
    'theory', jsonb_build_object('ok', theory_ok, 'done', done, 'total', total, 'percent', pct, 'mockPassed', mock),
    'dat', jsonb_build_object('ok', dat),
    'simulation', jsonb_build_object('ok', sim, 'score', x."simulationScore"::float8),
    'tuition', jsonb_build_object('ok', fee_ok, 'debt', debt),
    'teacherReady', x."teacherReadinessConfirmed",
    'allMet', theory_ok AND dat AND sim AND fee_ok AND x."teacherReadinessConfirmed")
  FROM c
$$;

CREATE FUNCTION public.json_ky_thi(s public.exam_sessions) RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT to_jsonb(s) || jsonb_build_object('examDate', public.iso(s."examDate"::timestamp), 'tuitionDueDate', public.iso(s."tuitionDueDate"::timestamp), 'createdAt', public.iso(s."createdAt"), 'updatedAt', public.iso(s."updatedAt"))
$$;

CREATE FUNCTION public.json_dang_ky_thi(x public.exam_registrations) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', x.id, 'enrollmentId', x."enrollmentId", 'status', x.status, 'teacherReadinessConfirmed', x."teacherReadinessConfirmed", 'teacherComment', x."teacherComment",
    'teacherConfirmedAt', public.iso(x."teacherConfirmedAt"), 'simulationScore', x."simulationScore"::float8, 'approvedAt', public.iso(x."approvedAt"), 'result', x.result, 'resultNote', x."resultNote",
    'session', (SELECT jsonb_build_object('id', s.id, 'kind', s.kind, 'licenseClassCode', s."licenseClassCode", 'examDate', public.iso(s."examDate"::timestamp), 'tuitionDueDate', public.iso(s."tuitionDueDate"::timestamp), 'location', s.location) FROM public.exam_sessions s WHERE s.id = x."sessionId"),
    'enrollment', (SELECT jsonb_build_object('student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))) FROM public.enrollments e JOIN public.student_profiles p ON p.id = e."studentId" WHERE e.id = x."enrollmentId"),
    'eligibility', public.dieu_kien_du_thi(x))
$$;

CREATE FUNCTION public.kt_danh_sach() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(public.json_ky_thi(s) || jsonb_build_object('_count', jsonb_build_object('registrations', (SELECT count(*) FROM public.exam_registrations x WHERE x."sessionId" = s.id))) ORDER BY s."examDate" DESC) FROM public.exam_sessions s), '[]');
END $$;

CREATE FUNCTION public.kt_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); s public.exam_sessions;
BEGIN
  IF p_id IS NOT NULL THEN
    SELECT * INTO s FROM public.exam_sessions WHERE id = p_id FOR UPDATE;
    IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;
  END IF;
  s.kind := coalesce((p->>'kind')::public."ExamKind", s.kind);
  s."licenseClassCode" := coalesce(p->>'licenseClassCode', s."licenseClassCode");
  s."examDate" := coalesce(left(p->>'examDate', 10)::date, s."examDate");
  s."tuitionDueDate" := coalesce(left(p->>'tuitionDueDate', 10)::date, s."tuitionDueDate");
  IF p ? 'location' THEN s.location := p->>'location'; END IF;
  IF p ? 'note' THEN s.note := p->>'note'; END IF;
  IF s.kind IS NULL OR s."examDate" IS NULL OR s."tuitionDueDate" IS NULL THEN PERFORM public.loi('Thiếu loại kỳ thi, ngày thi hoặc hạn đóng học phí'); END IF;
  IF coalesce(s."licenseClassCode", '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  IF s."tuitionDueDate" > s."examDate" THEN PERFORM public.loi('Hạn đóng học phí phải trước ngày thi'); END IF;
  IF length(s.location) > 300 OR length(s.note) > 1000 THEN PERFORM public.loi('Nội dung quá dài'); END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.exam_sessions (kind, "licenseClassCode", "examDate", "tuitionDueDate", location, note, "createdById") VALUES (s.kind, s."licenseClassCode", s."examDate", s."tuitionDueDate", s.location, s.note, me) RETURNING * INTO s;
  ELSE
    UPDATE public.exam_sessions SET kind = s.kind, "licenseClassCode" = s."licenseClassCode", "examDate" = s."examDate", "tuitionDueDate" = s."tuitionDueDate", location = s.location, note = s.note, "updatedAt" = now() WHERE id = p_id RETURNING * INTO s;
  END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_EXAM_SESSION' ELSE 'UPDATE_EXAM_SESSION' END, 'ExamSession', s.id::text);
  RETURN public.json_ky_thi(s);
END $$;

CREATE FUNCTION public.kt_chi_tiet(p_id int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.exam_sessions;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT * INTO s FROM public.exam_sessions WHERE id = p_id;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;
  RETURN public.json_ky_thi(s) || jsonb_build_object('registrations', coalesce((SELECT jsonb_agg(public.json_dang_ky_thi(x) ORDER BY x.id) FROM public.exam_registrations x WHERE x."sessionId" = p_id), '[]'));
END $$;

CREATE FUNCTION public.kt_them(p_session int, p_enrollment int) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.exam_sessions; h record; x public.exam_registrations;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT * INTO s FROM public.exam_sessions WHERE id = p_session;
  IF s.id IS NULL THEN PERFORM public.loi('Không có kỳ thi này', 'P0002'); END IF;
  SELECT e.status, r.id reg, r."feeSchedule" lich, r."installment2DueDate" han, c."licenseClassCode" code INTO h
    FROM public.enrollments e JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId" WHERE e.id = p_enrollment;
  IF h.reg IS NULL THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF h.code <> s."licenseClassCode" THEN PERFORM public.loi('Học viên không đúng hạng của kỳ thi'); END IF;
  IF h.status::text NOT IN ('STUDYING', 'COMPLETED', 'EXAMINING') THEN PERFORM public.loi('Học viên không ở trạng thái được dự thi'); END IF;
  -- Hạn đợt 2 của hồ sơ là nguồn chính; chỉ điền theo kỳ thi khi đang trống
  IF h.han IS NULL AND cardinality(h.lich) >= 2 THEN UPDATE public.registrations SET "installment2DueDate" = s."tuitionDueDate" WHERE id = h.reg; END IF;
  BEGIN
    INSERT INTO public.exam_registrations ("sessionId", "enrollmentId") VALUES (p_session, p_enrollment) RETURNING * INTO x;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Học viên đã có trong kỳ thi này', '23505');
  END;
  PERFORM public.ghi_nhat_ky('ADD_EXAM_REGISTRATION', 'ExamRegistration', x.id::text, jsonb_build_object('sessionId', p_session, 'enrollmentId', p_enrollment));
  RETURN public.json_dang_ky_thi(x) - 'eligibility';
END $$;

CREATE FUNCTION public.kt_go(p_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  DELETE FROM public.exam_registrations WHERE id = p_id AND status = 'PENDING';
  IF NOT FOUND THEN PERFORM public.loi('Chỉ gỡ được học viên đang chờ duyệt', '23505'); END IF;
  PERFORM public.ghi_nhat_ky('REMOVE_EXAM_REGISTRATION', 'ExamRegistration', p_id::text);
END $$;

CREATE FUNCTION public.kt_mo_phong(p_id int, p_score numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE x public.exam_registrations;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF p_score IS NULL OR p_score NOT BETWEEN 0 AND 10 THEN PERFORM public.loi('Điểm mô phỏng từ 0 đến 10'); END IF;
  UPDATE public.exam_registrations SET "simulationScore" = p_score, "updatedAt" = now() WHERE id = p_id AND status = 'PENDING' RETURNING * INTO x;
  IF x.id IS NULL THEN PERFORM public.loi('Chỉ nhập điểm khi đang chờ duyệt', '23505'); END IF;
  PERFORM public.ghi_nhat_ky('SET_SIMULATION_SCORE', 'ExamRegistration', p_id::text, jsonb_build_object('score', p_score));
  RETURN public.json_dang_ky_thi(x);
END $$;

CREATE FUNCTION public.kt_duyet(p_id int, p_approve boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); x public.exam_registrations; dk jsonb;
BEGIN
  IF p_approve IS NULL THEN PERFORM public.loi('Thiếu quyết định duyệt'); END IF;
  SELECT * INTO x FROM public.exam_registrations WHERE id = p_id FOR UPDATE;
  IF x.id IS NULL THEN PERFORM public.loi('Không có đăng ký dự thi này', 'P0002'); END IF;
  IF x.status <> 'PENDING' THEN PERFORM public.loi('Đăng ký không còn ở trạng thái chờ duyệt', '23505'); END IF;
  dk := public.dieu_kien_du_thi(x);
  IF p_approve AND NOT coalesce((dk->>'allMet')::boolean, false) THEN PERFORM public.loi('Học viên chưa đủ điều kiện dự thi'); END IF;
  UPDATE public.exam_registrations SET status = (CASE WHEN p_approve THEN 'APPROVED' ELSE 'REJECTED' END)::public."ExamRegStatus",
    "eligibilitySnapshot" = dk, "approvedById" = me, "approvedAt" = now(), "updatedAt" = now() WHERE id = p_id RETURNING * INTO x;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_approve THEN 'APPROVE_EXAM_REGISTRATION' ELSE 'REJECT_EXAM_REGISTRATION' END, 'ExamRegistration', p_id::text);
  RETURN public.json_dang_ky_thi(x);
END $$;

CREATE FUNCTION public.kt_ket_qua(p_id int, p_result text, p_note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); x public.exam_registrations; n int;
BEGIN
  IF p_result IS NULL THEN PERFORM public.loi('Thiếu kết quả'); END IF;
  UPDATE public.exam_registrations SET result = p_result::public."ExamResult", "resultNote" = nullif(btrim(p_note), ''), "resultRecordedById" = me, "updatedAt" = now()
    WHERE id = p_id AND status = 'APPROVED' RETURNING * INTO x;
  IF x.id IS NULL THEN PERFORM public.loi('Chỉ nhập kết quả cho học viên đã được duyệt dự thi', '23505'); END IF;
  PERFORM public.ghi_nhat_ky('SET_EXAM_RESULT', 'ExamRegistration', p_id::text, jsonb_build_object('result', p_result));
  IF p_result = 'RETAKE' THEN -- BR22
    INSERT INTO public.notifications (title, body, "createdById") VALUES ('Kết quả thi: cần thi lại',
      'Bạn chưa đạt kỳ thi vừa rồi. Tư vấn viên sẽ hỗ trợ bạn đăng ký lịch thi bổ sung với Trường; liên hệ trung tâm nếu cần hỏi thêm.', me) RETURNING id INTO n;
    INSERT INTO public.notification_recipients ("notificationId", "userId")
      SELECT n, p."userId" FROM public.enrollments e JOIN public.student_profiles p ON p.id = e."studentId" WHERE e.id = x."enrollmentId";
  END IF;
  RETURN public.json_dang_ky_thi(x);
END $$;

CREATE FUNCTION public.kt_cua_toi() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.auth_role() = 'STUDENT' THEN PERFORM public.yeu_cau_da_kich_hoat(); ELSE PERFORM public.yeu_cau_vai_tro('TEACHER'); END IF;
  RETURN coalesce((SELECT jsonb_agg(public.json_dang_ky_thi(x) ORDER BY s."examDate" DESC) FROM public.exam_registrations x
    JOIN public.exam_sessions s ON s.id = x."sessionId" JOIN public.enrollments e ON e.id = x."enrollmentId" WHERE public.trong_pham_vi(e)), '[]');
END $$;

CREATE FUNCTION public.kt_san_sang(p_id int, p_ready boolean, p_comment text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('TEACHER'); x public.exam_registrations;
BEGIN
  IF p_ready IS NULL OR length(p_comment) > 1000 THEN PERFORM public.loi('Dữ liệu xác nhận không hợp lệ'); END IF;
  SELECT * INTO x FROM public.exam_registrations WHERE id = p_id AND public.la_giao_vien_cua("enrollmentId") FOR UPDATE;
  IF x.id IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  IF x.status <> 'PENDING' THEN PERFORM public.loi('Đăng ký đã được duyệt, không đổi xác nhận được', '23505'); END IF;
  UPDATE public.exam_registrations SET "teacherReadinessConfirmed" = p_ready, "teacherComment" = nullif(btrim(p_comment), ''), "teacherConfirmedById" = me, "teacherConfirmedAt" = now(), "updatedAt" = now()
    WHERE id = p_id RETURNING * INTO x;
  PERFORM public.ghi_nhat_ky('CONFIRM_EXAM_READINESS', 'ExamRegistration', p_id::text, jsonb_build_object('ready', p_ready));
  RETURN public.json_dang_ky_thi(x);
END $$;

-- ===== Tập sa hình thêm (BR16) =====
CREATE FUNCTION public.json_dat_them(b public.extra_practice_bookings) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', b.id, 'enrollmentId', b."enrollmentId", 'startsAt', public.iso(b."startsAt"), 'endsAt', public.iso(b."endsAt"), 'hours', b.hours, 'hourlyRate', b."hourlyRate", 'amount', b.amount,
    'status', b.status, 'studentNote', b."studentNote", 'reviewNote', b."reviewNote", 'reviewedAt', public.iso(b."reviewedAt"), 'scheduleId', b."scheduleId", 'feeId', b."feeId", 'createdAt', public.iso(b."createdAt"),
    'enrollment', (SELECT jsonb_build_object('student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))) FROM public.enrollments e JOIN public.student_profiles p ON p.id = e."studentId" WHERE e.id = b."enrollmentId"),
    'vehicle', (SELECT jsonb_build_object('id', v.id, 'plate', v.plate) FROM public.vehicles v WHERE v.id = b."vehicleId"),
    'teacher', public.json_giao_vien(b."teacherId"),
    'fee', (SELECT jsonb_build_object('id', f.id, 'status', f.status) FROM public.incidental_fees f WHERE f.id = b."feeId"))
$$;

CREATE FUNCTION public.tap_them_danh_sach(p_admin boolean, p_status text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_admin THEN PERFORM public.yeu_cau_vai_tro('ADMIN'); ELSE PERFORM public.yeu_cau_da_kich_hoat(); END IF;
  RETURN coalesce((SELECT jsonb_agg(public.json_dat_them(b) ORDER BY CASE WHEN p_admin THEN b.status END, CASE WHEN p_admin THEN b."startsAt" END, b."startsAt" DESC)
    FROM public.extra_practice_bookings b JOIN public.enrollments e ON e.id = b."enrollmentId"
    WHERE public.trong_pham_vi(e) AND (p_status IS NULL OR b.status::text = p_status)), '[]');
END $$;

CREATE FUNCTION public.tap_them_dat(p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_da_kich_hoat(); b public.extra_practice_bookings; h record; gia text;
BEGIN
  b."startsAt" := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
  b.hours := (p->>'hours')::int;
  IF b."startsAt" IS NULL OR b."startsAt" <= (now() AT TIME ZONE 'UTC') THEN PERFORM public.loi('Chỉ đặt được giờ trong tương lai'); END IF;
  IF b.hours IS NULL OR b.hours NOT BETWEEN 1 AND 4 THEN PERFORM public.loi('Số giờ từ 1 đến 4'); END IF;
  IF length(p->>'note') > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;
  SELECT e.id, e.status, c."licenseClassCode" code, c.transmission INTO h FROM public.enrollments e
    JOIN public.student_profiles s ON s.id = e."studentId" JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId"
    WHERE e.id = (p->>'enrollmentId')::int AND s."userId" = me;
  IF h.id IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  IF h.status <> 'STUDYING' THEN PERFORM public.loi('Chỉ đặt khi đang học'); END IF;
  SELECT value INTO gia FROM public.settings WHERE key = 'extra_practice_fee';
  IF gia IS NULL OR gia !~ '^[1-9][0-9]*$' THEN PERFORM public.loi('Trung tâm chưa cấu hình giá giờ tập thêm', '55000'); END IF;
  b."vehicleId" := (p->>'vehicleId')::int;
  IF b."vehicleId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.vehicles v WHERE v.id = b."vehicleId" AND v."isActive" AND v."licenseClassCode" = h.code AND v.transmission = h.transmission) THEN
    PERFORM public.loi('Xe không tồn tại, đã ngừng sử dụng hoặc không đúng hạng, loại số'); END IF;
  -- số tiền do server tính từ giá trong settings
  INSERT INTO public.extra_practice_bookings ("enrollmentId", "startsAt", "endsAt", hours, "hourlyRate", amount, "vehicleId", "studentNote")
    VALUES (h.id, b."startsAt", b."startsAt" + make_interval(hours => b.hours), b.hours, gia::int, gia::int * b.hours, b."vehicleId", nullif(btrim(p->>'note'), '')) RETURNING * INTO b;
  PERFORM public.ghi_nhat_ky('CREATE_EXTRA_BOOKING', 'ExtraPracticeBooking', b.id::text, jsonb_build_object('hours', b.hours, 'amount', b.amount));
  RETURN public.json_dat_them(b);
END $$;

CREATE FUNCTION public.tap_them_huy(p_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_da_kich_hoat();
BEGIN
  UPDATE public.extra_practice_bookings b SET status = 'CANCELLED', "updatedAt" = now() FROM public.enrollments e, public.student_profiles s
  WHERE b.id = p_id AND b.status = 'PENDING' AND e.id = b."enrollmentId" AND s.id = e."studentId" AND s."userId" = me;
  IF NOT FOUND THEN PERFORM public.loi('Không hủy được đơn này', '23505'); END IF;
END $$;

CREATE FUNCTION public.tap_them_duyet(p_id int, p_status text, p_vehicle int, p_note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); b public.extra_practice_bookings; e public.enrollments; l public.practice_schedules; fee int;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('APPROVED', 'REJECTED') THEN PERFORM public.loi('Chỉ duyệt hoặc từ chối'); END IF;
  SELECT * INTO b FROM public.extra_practice_bookings WHERE id = p_id FOR UPDATE;
  IF b.id IS NULL THEN PERFORM public.loi('Không có đơn này', 'P0002'); END IF;
  IF b.status <> 'PENDING' THEN PERFORM public.loi('Đơn không còn ở trạng thái chờ duyệt', '23505'); END IF;
  IF p_status = 'REJECTED' THEN
    UPDATE public.extra_practice_bookings SET status = 'REJECTED', "reviewedById" = me, "reviewedAt" = now(), "reviewNote" = nullif(btrim(p_note), ''), "updatedAt" = now() WHERE id = p_id;
    PERFORM public.ghi_nhat_ky('REJECT_EXTRA_BOOKING', 'ExtraPracticeBooking', p_id::text);
    RETURN jsonb_build_object('id', p_id, 'status', p_status, 'teacherBusyWarnings', '[]'::jsonb);
  END IF;
  SELECT * INTO e FROM public.enrollments WHERE id = b."enrollmentId";
  IF e.status <> 'STUDYING' THEN PERFORM public.loi('Học viên không còn ở trạng thái đang học'); END IF;
  l."enrollmentId" := e.id;
  SELECT "teacherId" INTO l."teacherId" FROM public.teacher_assignments WHERE "enrollmentId" = e.id AND "endedAt" IS NULL;
  IF l."teacherId" IS NULL THEN PERFORM public.loi('Học viên chưa có giáo viên phụ trách'); END IF;
  l."vehicleId" := coalesce(p_vehicle, b."vehicleId"); l."startsAt" := b."startsAt"; l."endsAt" := b."endsAt";
  PERFORM public.kiem_lich_thuc_hanh(l);
  INSERT INTO public.practice_schedules ("enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, "createdById")
    VALUES (e.id, l."teacherId", l."vehicleId", l."startsAt", l."endsAt", 'Tập sa hình thêm', me) RETURNING id INTO l.id;
  INSERT INTO public.incidental_fees ("registrationId", type, amount, description, "createdById")
    VALUES (e."registrationId", 'EXTRA_PRACTICE', b.amount, format('Tập sa hình thêm %s giờ', b.hours), me) RETURNING id INTO fee;
  UPDATE public.extra_practice_bookings SET status = 'APPROVED', "teacherId" = l."teacherId", "vehicleId" = l."vehicleId", "scheduleId" = l.id, "feeId" = fee,
    "reviewedById" = me, "reviewedAt" = now(), "reviewNote" = nullif(btrim(p_note), ''), "updatedAt" = now() WHERE id = p_id;
  PERFORM public.ghi_nhat_ky('APPROVE_EXTRA_BOOKING', 'ExtraPracticeBooking', p_id::text, jsonb_build_object('scheduleId', l.id, 'feeId', fee));
  RETURN jsonb_build_object('id', p_id, 'status', 'APPROVED', 'scheduleId', l.id, 'feeId', fee, 'teacherBusyWarnings', public.giao_vien_ban(l."teacherId", b."startsAt", b."endsAt"));
END $$;

-- ===== Phí phát sinh =====
CREATE FUNCTION public.json_phi(f public.incidental_fees) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', f.id, 'type', f.type, 'amount', f.amount, 'description', f.description, 'status', f.status, 'paidAt', public.iso(f."paidAt"), 'createdAt', public.iso(f."createdAt"),
    'registration', (SELECT jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName") FROM public.registrations r WHERE r.id = f."registrationId"))
$$;

CREATE FUNCTION public.phi_danh_sach(p_status text DEFAULT NULL, p_reg int DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'ACCOUNTANT');
  RETURN coalesce((SELECT jsonb_agg(public.json_phi(x) ORDER BY x."createdAt" DESC) FROM (SELECT * FROM public.incidental_fees WHERE (p_status IS NULL OR status::text = p_status) AND (p_reg IS NULL OR "registrationId" = p_reg) ORDER BY "createdAt" DESC LIMIT 500) x), '[]');
END $$;

CREATE FUNCTION public.phi_cua_toi() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_da_kich_hoat();
BEGIN
  RETURN coalesce((SELECT jsonb_agg(public.json_phi(f) - 'registration' ORDER BY f."createdAt" DESC) FROM public.incidental_fees f
    JOIN public.enrollments e ON e."registrationId" = f."registrationId" JOIN public.student_profiles s ON s.id = e."studentId"
    WHERE s."userId" = me AND f.status <> 'CANCELLED'), '[]');
END $$;

CREATE FUNCTION public.phi_tao(p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'ACCOUNTANT'); f public.incidental_fees;
BEGIN
  IF coalesce((p->>'amount')::int NOT BETWEEN 1000 AND 100000000, true) THEN PERFORM public.loi('Số tiền từ 1.000đ đến 100.000.000đ'); END IF;
  IF length(p->>'description') > 300 THEN PERFORM public.loi('Mô tả tối đa 300 ký tự'); END IF;
  PERFORM 1 FROM public.registrations WHERE id = (p->>'registrationId')::int;
  IF NOT FOUND THEN PERFORM public.loi('Không có hồ sơ này', 'P0002'); END IF;
  INSERT INTO public.incidental_fees ("registrationId", type, amount, description, "createdById")
    VALUES ((p->>'registrationId')::int, (p->>'type')::public."FeeType", (p->>'amount')::int, nullif(btrim(p->>'description'), ''), me) RETURNING * INTO f;
  PERFORM public.ghi_nhat_ky('CREATE_FEE', 'IncidentalFee', f.id::text, jsonb_build_object('type', f.type, 'amount', f.amount));
  RETURN public.json_phi(f);
END $$;

CREATE FUNCTION public.phi_chot(p_id int, p_thu boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'ACCOUNTANT');
BEGIN
  UPDATE public.incidental_fees SET status = (CASE WHEN p_thu THEN 'PAID' ELSE 'CANCELLED' END)::public."FeeStatus",
    "paidAt" = CASE WHEN p_thu THEN now() END, "recordedById" = CASE WHEN p_thu THEN me END, "updatedAt" = now() WHERE id = p_id AND status = 'UNPAID';
  IF NOT FOUND THEN PERFORM public.loi(CASE WHEN p_thu THEN 'Khoản phí không ở trạng thái chưa thu' ELSE 'Chỉ hủy được khoản phí chưa thu' END, '23505'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_thu THEN 'PAY_FEE' ELSE 'CANCEL_FEE' END, 'IncidentalFee', p_id::text);
END $$;

-- ===== Lớp, đợt khai giảng, yêu cầu tư vấn =====
CREATE FUNCTION public.lop_danh_sach() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name, 'licenseClassCode', c."licenseClassCode", 'startDate', public.iso(c."startDate"::timestamp),
      '_count', jsonb_build_object('enrollments', (SELECT count(*) FROM public.enrollments e WHERE e."classId" = c.id))) ORDER BY c.id DESC) FROM public.classes c), '[]');
END $$;

CREATE FUNCTION public.lop_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_code text := upper(btrim(p->>'code')); v_name text := btrim(p->>'name'); v_hang text := p->>'licenseClassCode'; v_ngay date; moi int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF coalesce(v_code, '') !~ '^[A-Z0-9-]{2,20}$' THEN PERFORM public.loi('Mã lớp gồm 2 đến 20 chữ, số hoặc gạch nối'); END IF;
  IF coalesce(v_name, '') = '' OR length(v_name) > 100 THEN PERFORM public.loi('Chưa nhập tên lớp'); END IF;
  IF coalesce(v_hang, '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  BEGIN v_ngay := left(p->>'startDate', 10)::date; EXCEPTION WHEN others THEN v_ngay := NULL; END;
  IF v_ngay IS NULL THEN PERFORM public.loi('Ngày bắt đầu không hợp lệ'); END IF;
  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.classes (code, name, "licenseClassCode", "startDate") VALUES (v_code, v_name, v_hang, v_ngay) RETURNING id INTO moi;
    ELSE
      UPDATE public.classes c SET code = v_code, name = v_name, "licenseClassCode" = v_hang, "startDate" = v_ngay, "updatedAt" = now()
        WHERE c.id = p_id AND (c."licenseClassCode" = v_hang OR NOT EXISTS (SELECT 1 FROM public.enrollments e WHERE e."classId" = c.id)) RETURNING c.id INTO moi;
      IF moi IS NULL THEN PERFORM public.loi('Không sửa được: lớp không tồn tại, hoặc đã có học viên nên không đổi hạng', '23505'); END IF;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    IF SQLERRM LIKE 'Không sửa được%' THEN RAISE; END IF;
    PERFORM public.loi('Mã lớp đã có', '23505');
  END;
  RETURN jsonb_build_object('id', moi);
END $$;

CREATE FUNCTION public.lop_xoa(p_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  DELETE FROM public.classes c WHERE c.id = p_id AND NOT EXISTS (SELECT 1 FROM public.enrollments e WHERE e."classId" = c.id) AND NOT EXISTS (SELECT 1 FROM public.theory_schedules t WHERE t."classId" = c.id);
  IF NOT FOUND THEN PERFORM public.loi('Không xóa được: lớp không tồn tại, đã có học viên hoặc đã có lịch lý thuyết', '23505'); END IF;
END $$;

CREATE FUNCTION public.dot_danh_sach() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'licenseClassCode', i."licenseClassCode", 'startDate', public.iso(i."startDate"::timestamp), 'capacity', i.capacity, 'status', i.status,
      '_count', jsonb_build_object('registrations', (SELECT count(*) FROM public.registrations r WHERE r."intakeId" = i.id))) ORDER BY i."startDate" DESC) FROM public.intakes i), '[]');
END $$;

CREATE FUNCTION public.dot_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_hang text := p->>'licenseClassCode'; v_ngay date; v_cho int := (p->>'capacity')::int; v_tt public."IntakeStatus"; moi int;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF coalesce(v_hang, '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  BEGIN v_ngay := (p->>'startDate')::date; EXCEPTION WHEN others THEN v_ngay := NULL; END;
  IF v_ngay IS NULL THEN PERFORM public.loi('Ngày khai giảng không hợp lệ'); END IF;
  IF v_cho IS NULL OR v_cho NOT BETWEEN 1 AND 500 THEN PERFORM public.loi('Sức chứa từ 1 đến 500'); END IF;
  BEGIN v_tt := (p->>'status')::public."IntakeStatus"; EXCEPTION WHEN others THEN v_tt := NULL; END;
  IF v_tt IS NULL THEN PERFORM public.loi('Trạng thái đợt không hợp lệ'); END IF;
  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.intakes ("licenseClassCode", "startDate", capacity, status) VALUES (v_hang, v_ngay, v_cho, v_tt) RETURNING id INTO moi;
    ELSE
      UPDATE public.intakes i SET "licenseClassCode" = v_hang, "startDate" = v_ngay, capacity = v_cho, status = v_tt, "updatedAt" = now()
        WHERE i.id = p_id AND (i."licenseClassCode" = v_hang OR (NOT EXISTS (SELECT 1 FROM public.registrations r WHERE r."intakeId" = i.id) AND NOT EXISTS (SELECT 1 FROM public.classes c WHERE c."intakeId" = i.id))) RETURNING i.id INTO moi;
      IF moi IS NULL THEN PERFORM public.loi('Không sửa được: đợt không tồn tại, hoặc đã có hồ sơ nên không đổi hạng', '23505'); END IF;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    IF SQLERRM LIKE 'Không sửa được%' THEN RAISE; END IF;
    PERFORM public.loi('Hạng này đã có đợt vào ngày đó', '23505');
  END;
  RETURN jsonb_build_object('id', moi);
END $$;

CREATE FUNCTION public.tu_van_danh_sach() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'CONSULTANT');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'fullName', x."fullName", 'phone', x.phone, 'licenseClassCode', x."licenseClass", 'message', x.message, 'handled', x.handled, 'createdAt', public.iso(x."createdAt")) ORDER BY x.handled, x."createdAt" DESC)
    FROM (SELECT * FROM public.consultations ORDER BY handled, "createdAt" DESC LIMIT 100) x), '[]');
END $$;

CREATE FUNCTION public.tu_van_dat_xu_ly(p_id int, p_handled boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'CONSULTANT');
  IF p_handled IS NULL THEN PERFORM public.loi('Thiếu trạng thái xử lý'); END IF;
  UPDATE public.consultations SET handled = p_handled WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có yêu cầu này', 'P0002'); END IF;
END $$;

DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig, p.proname FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = ANY (array[
    'dieu_kien_du_thi','json_ky_thi','json_dang_ky_thi','json_dat_them','json_phi',
    'kt_danh_sach','kt_luu','kt_chi_tiet','kt_them','kt_go','kt_mo_phong','kt_duyet','kt_ket_qua','kt_cua_toi','kt_san_sang',
    'tap_them_danh_sach','tap_them_dat','tap_them_huy','tap_them_duyet','phi_danh_sach','phi_cua_toi','phi_tao','phi_chot',
    'lop_danh_sach','lop_luu','lop_xoa','dot_danh_sach','dot_luu','tu_van_danh_sach','tu_van_dat_xu_ly'])
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    IF f.proname !~ '^(json_|dieu_kien_)' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig); END IF;
  END LOOP;
END $$;
