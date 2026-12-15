-- Mốc C: xe, giáo viên, lịch thực hành/lý thuyết, DAT, thông báo. JSON giữ đúng dạng API NestJS cũ.
CREATE FUNCTION public.yeu_cau_vai_tro(VARIADIC p_roles text[]) RETURNS int LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.auth_role() <> ALL (p_roles) THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN public.auth_user_id();
END $$;

CREATE FUNCTION public.loi(p_message text, p_code text DEFAULT '22023') RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN RAISE EXCEPTION '%', p_message USING ERRCODE = p_code; END $$;

CREATE FUNCTION public.ten_nguoi_dung(p_id int) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('name', name) FROM public.users WHERE id = p_id
$$;

CREATE FUNCTION public.json_giao_vien(p_id int) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', t.id, 'user', public.ten_nguoi_dung(t."userId")) FROM public.teacher_profiles t WHERE t.id = p_id
$$;

CREATE FUNCTION public.json_khoa_cua_ho_so(p_reg int) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission))
  FROM public.registrations r JOIN public.courses c ON c.id = r."courseId" WHERE r.id = p_reg
$$;

-- phamViGhiDanh của NestJS
CREATE FUNCTION public.trong_pham_vi(e public.enrollments) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE public.auth_role()
    WHEN 'ADMIN' THEN true
    WHEN 'TEACHER' THEN public.la_giao_vien_cua(e.id)
    WHEN 'STUDENT' THEN EXISTS (SELECT 1 FROM public.student_profiles s WHERE s.id = e."studentId" AND s."userId" = public.auth_user_id())
    ELSE false END
$$;

-- ===== Xe =====
CREATE FUNCTION public.json_xe(v public.vehicles) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT jsonb_build_object('id', v.id, 'plate', v.plate, 'licenseClassCode', v."licenseClassCode", 'transmission', v.transmission, 'isActive', v."isActive", 'note', v.note)
$$;

CREATE FUNCTION public.xe_danh_sach() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER');
  RETURN coalesce((SELECT jsonb_agg(public.json_xe(v) ORDER BY v."isActive" DESC, v.plate) FROM public.vehicles v), '[]');
END $$;

CREATE FUNCTION public.xe_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v public.vehicles;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF (p ? 'plate' OR p_id IS NULL) AND coalesce(p->>'plate', '') !~ '^[0-9]{2}[A-Z]{1,2}[0-9]?-[0-9]{3}(\.[0-9]{2}|[0-9])$' THEN PERFORM public.loi('Biển số dạng 51A-123.45, chữ in hoa'); END IF;
  IF (p ? 'licenseClassCode' OR p_id IS NULL) AND coalesce(p->>'licenseClassCode', '') NOT IN ('B', 'C1') THEN PERFORM public.loi('Chỉ có hạng B và C1'); END IF;
  IF length(p->>'note') > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;
  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.vehicles (plate, "licenseClassCode", transmission, "isActive", note)
      VALUES (p->>'plate', p->>'licenseClassCode', (p->>'transmission')::public."Transmission", coalesce((p->>'isActive')::boolean, true), p->>'note') RETURNING * INTO v;
    ELSE
      UPDATE public.vehicles SET
        plate = coalesce(p->>'plate', plate), "licenseClassCode" = coalesce(p->>'licenseClassCode', "licenseClassCode"),
        transmission = coalesce((p->>'transmission')::public."Transmission", transmission), "isActive" = coalesce((p->>'isActive')::boolean, "isActive"),
        note = CASE WHEN p ? 'note' THEN p->>'note' ELSE note END, "updatedAt" = now()
      WHERE id = p_id RETURNING * INTO v;
      IF v.id IS NULL THEN PERFORM public.loi('Không có xe này', 'P0002'); END IF;
    END IF;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Biển số đã có', '23505');
  END;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_VEHICLE' ELSE 'UPDATE_VEHICLE' END, 'Vehicle', v.id::text, p);
  RETURN public.json_xe(v);
END $$;

CREATE FUNCTION public.xe_xoa(p_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  -- khóa ngoại là SET NULL nên phải tự chặn, không thì xóa xe làm mất dấu xe của lịch và phiên DAT
  IF EXISTS (SELECT 1 FROM public.practice_schedules WHERE "vehicleId" = p_id) OR EXISTS (SELECT 1 FROM public.practice_sessions WHERE "vehicleId" = p_id)
    OR EXISTS (SELECT 1 FROM public.dat_sessions WHERE "vehicleId" = p_id) THEN
    PERFORM public.loi('Xe đã được dùng, hãy chuyển sang ngừng sử dụng', '23505');
  END IF;
  DELETE FROM public.vehicles WHERE id = p_id;
  IF NOT FOUND THEN PERFORM public.loi('Không có xe này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky('DELETE_VEHICLE', 'Vehicle', p_id::text);
END $$;

-- ===== Ghi danh =====
CREATE FUNCTION public.ghi_danh_xem(p_id int DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE kq jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER', 'STUDENT');
  SELECT jsonb_agg(jsonb_build_object('id', e.id, 'status', e.status,
      'student', (SELECT jsonb_build_object('user', public.ten_nguoi_dung(s."userId")) FROM public.student_profiles s WHERE s.id = e."studentId"),
      'class', (SELECT jsonb_build_object('code', c.code, 'name', c.name) FROM public.classes c WHERE c.id = e."classId"),
      'registration', public.json_khoa_cua_ho_so(e."registrationId")) ORDER BY e.id DESC)
    INTO kq FROM public.enrollments e WHERE (p_id IS NULL OR e.id = p_id) AND public.trong_pham_vi(e);
  IF p_id IS NULL THEN RETURN coalesce(kq, '[]'); END IF;
  IF kq IS NULL THEN
    IF public.auth_role() = 'ADMIN' THEN PERFORM public.loi('Không tìm thấy', 'P0002'); ELSE PERFORM public.loi('Không có quyền', '42501'); END IF;
  END IF;
  RETURN kq->0;
END $$;

-- ===== Giáo viên: danh sách, phân công (BR02, BR11), học viên phụ trách =====
CREATE FUNCTION public.gv_danh_sach() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', t.id,
      'user', jsonb_build_object('id', u.id, 'name', u.name, 'email', u.email, 'isActive', u."isActive"),
      'activeStudents', (SELECT count(*) FROM public.teacher_assignments a WHERE a."teacherId" = t.id AND a."endedAt" IS NULL)) ORDER BY t.id)
    FROM public.teacher_profiles t JOIN public.users u ON u.id = t."userId"), '[]');
END $$;

CREATE FUNCTION public.phan_cong_danh_sach() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(x.j ORDER BY x.id DESC) FROM (
    SELECT e.id, jsonb_build_object('id', e.id, 'status', e.status,
      'student', (SELECT jsonb_build_object('user', jsonb_build_object('name', u.name, 'email', u.email)) FROM public.student_profiles s JOIN public.users u ON u.id = s."userId" WHERE s.id = e."studentId"),
      'class', (SELECT jsonb_build_object('name', c.name) FROM public.classes c WHERE c.id = e."classId"),
      'registration', public.json_khoa_cua_ho_so(e."registrationId"),
      'assignments', coalesce((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'startedAt', public.iso(a."startedAt"), 'endedAt', public.iso(a."endedAt"), 'reason', a.reason,
          'teacher', public.json_giao_vien(a."teacherId"), 'assignedBy', public.ten_nguoi_dung(a."assignedById")) ORDER BY a."startedAt" DESC)
        FROM public.teacher_assignments a WHERE a."enrollmentId" = e.id), '[]')) j
    FROM public.enrollments e ORDER BY e.id DESC LIMIT 500) x), '[]');
END $$;

CREATE FUNCTION public.phan_cong(p_enrollment int, p_teacher int, p_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); cu int; moi int;
BEGIN
  IF length(p_reason) > 500 THEN PERFORM public.loi('Lý do tối đa 500 ký tự'); END IF;
  -- khóa dòng ghi danh: hai Admin phân công cùng lúc thì chạy lần lượt
  PERFORM 1 FROM public.enrollments WHERE id = p_enrollment FOR UPDATE;
  IF NOT FOUND THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.teacher_profiles t JOIN public.users u ON u.id = t."userId" WHERE t.id = p_teacher AND u.role = 'TEACHER' AND u."isActive") THEN
    PERFORM public.loi('Giáo viên không tồn tại hoặc đã bị khóa');
  END IF;
  SELECT "teacherId" INTO cu FROM public.teacher_assignments WHERE "enrollmentId" = p_enrollment AND "endedAt" IS NULL;
  IF cu = p_teacher THEN PERFORM public.loi('Học viên đang do giáo viên này phụ trách', '23505'); END IF;
  UPDATE public.teacher_assignments SET "endedAt" = now(), "updatedAt" = now() WHERE "enrollmentId" = p_enrollment AND "endedAt" IS NULL;
  INSERT INTO public.teacher_assignments ("enrollmentId", "teacherId", "assignedById", reason) VALUES (p_enrollment, p_teacher, me, p_reason) RETURNING id INTO moi;
  PERFORM public.ghi_nhat_ky(CASE WHEN cu IS NULL THEN 'ASSIGN_TEACHER' ELSE 'CHANGE_TEACHER' END, 'Enrollment', p_enrollment::text, jsonb_build_object('teacherId', p_teacher, 'from', cu));
  RETURN jsonb_build_object('id', moi);
END $$;

CREATE FUNCTION public.phan_cong_ket_thuc(p_enrollment int, p_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  UPDATE public.teacher_assignments SET "endedAt" = now(), reason = coalesce(nullif(p_reason, ''), reason), "updatedAt" = now() WHERE "enrollmentId" = p_enrollment AND "endedAt" IS NULL;
  IF NOT FOUND THEN PERFORM public.loi('Học viên chưa có giáo viên phụ trách', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky('END_TEACHER_ASSIGNMENT', 'Enrollment', p_enrollment::text);
END $$;

CREATE FUNCTION public.gv_tom_tat_hoc_vien(e public.enrollments) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH mo AS (
    SELECT m.id, m.title, m."order", count(l.id) AS total, count(p."lessonId") AS done
    FROM public.lessons l JOIN public.learning_modules m ON m.id = l."moduleId"
    LEFT JOIN public.student_lesson_progress p ON p."lessonId" = l.id AND p."enrollmentId" = e.id AND p."completedAt" IS NOT NULL
    WHERE l."isPublished" AND m."isPublished"
      AND (m."licenseClassCode" IS NULL OR m."licenseClassCode" = (SELECT c."licenseClassCode" FROM public.registrations r JOIN public.courses c ON c.id = r."courseId" WHERE r.id = e."registrationId"))
    GROUP BY m.id, m.title, m."order"),
  luot AS (SELECT a AS a, a.passed, a."submittedAt" FROM public.exam_attempts a WHERE a."enrollmentId" = e.id AND a."submittedAt" IS NOT NULL)
  SELECT jsonb_build_object('id', e.id, 'status', e.status, 'enrolledAt', public.iso(e."enrolledAt"),
    'student', (SELECT jsonb_build_object('user', jsonb_build_object('name', u.name, 'email', u.email)) FROM public.student_profiles s JOIN public.users u ON u.id = s."userId" WHERE s.id = e."studentId"),
    'class', (SELECT jsonb_build_object('code', c.code, 'name', c.name, 'licenseClassCode', c."licenseClassCode") FROM public.classes c WHERE c.id = e."classId"),
    'registration', public.json_khoa_cua_ho_so(e."registrationId"),
    'assignedSince', (SELECT public.iso(a."startedAt") FROM public.teacher_assignments a WHERE a."enrollmentId" = e.id AND a."endedAt" IS NULL),
    'theory', (SELECT jsonb_build_object('done', coalesce(sum(done), 0), 'total', coalesce(sum(total), 0)) FROM mo),
    'modules', coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'title', title, 'done', done, 'total', total) ORDER BY "order", id) FROM mo), '[]'),
    'exams', jsonb_build_object('count', (SELECT count(*) FROM luot), 'passed', (SELECT count(*) FROM luot WHERE passed),
      'last', (SELECT public.thi_dong_luot(a) FROM luot ORDER BY "submittedAt" DESC LIMIT 1)),
    'attempts', coalesce((SELECT jsonb_agg(public.thi_dong_luot(a) ORDER BY "submittedAt" DESC) FROM luot), '[]'))
$$;

CREATE FUNCTION public.gv_hoc_vien(p_id int DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE kq jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('TEACHER');
  SELECT jsonb_agg(public.gv_tom_tat_hoc_vien(e) ORDER BY e.id DESC) INTO kq FROM public.enrollments e
  WHERE (p_id IS NULL OR e.id = p_id) AND public.la_giao_vien_cua(e.id) AND public.ho_so_da_kich_hoat(e."registrationId");
  IF p_id IS NULL THEN RETURN coalesce((SELECT jsonb_agg(x - 'attempts') FROM jsonb_array_elements(kq) x), '[]'); END IF;
  IF kq IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  RETURN kq->0;
END $$;

-- ===== Lịch rảnh/bận của giáo viên =====
CREATE FUNCTION public.json_lich_ranh(a public.teacher_availabilities) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', a.id, 'type', a.type, 'startsAt', public.iso(a."startsAt"), 'endsAt', public.iso(a."endsAt"), 'note', a.note, 'teacher', public.json_giao_vien(a."teacherId"))
$$;

CREATE FUNCTION public.lich_ranh_danh_sach(p_admin boolean, p_teacher int, p_from timestamptz, p_to timestamptz) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro(CASE WHEN p_admin THEN 'ADMIN' ELSE 'TEACHER' END);
BEGIN
  RETURN coalesce((SELECT jsonb_agg(public.json_lich_ranh(x) ORDER BY x."startsAt") FROM (
    SELECT a.* FROM public.teacher_availabilities a JOIN public.teacher_profiles t ON t.id = a."teacherId"
    WHERE CASE WHEN p_admin THEN p_teacher IS NULL OR t.id = p_teacher ELSE t."userId" = me END
      AND (p_from IS NULL OR a."endsAt" > p_from AT TIME ZONE 'UTC') AND (p_to IS NULL OR a."startsAt" < p_to AT TIME ZONE 'UTC')
    ORDER BY a."startsAt" LIMIT 1000) x), '[]');
END $$;

CREATE FUNCTION public.lich_ranh_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('TEACHER'); tid int; a public.teacher_availabilities;
BEGIN
  SELECT id INTO tid FROM public.teacher_profiles WHERE "userId" = me;
  IF p_id IS NULL THEN
    IF tid IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
    a."teacherId" := tid;
  ELSE
    SELECT * INTO a FROM public.teacher_availabilities WHERE id = p_id AND "teacherId" = tid FOR UPDATE;
    IF a.id IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  END IF;
  a.type := coalesce((p->>'type')::public."AvailabilityType", a.type);
  a."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', a."startsAt");
  a."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', a."endsAt");
  IF p ? 'note' THEN a.note := nullif(btrim(p->>'note'), ''); END IF;
  IF a.type IS NULL OR a."startsAt" IS NULL OR a."endsAt" IS NULL THEN PERFORM public.loi('Thiếu loại hoặc thời gian'); END IF;
  IF a."endsAt" <= a."startsAt" THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF length(a.note) > 500 THEN PERFORM public.loi('Ghi chú tối đa 500 ký tự'); END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.teacher_availabilities ("teacherId", type, "startsAt", "endsAt", note) VALUES (tid, a.type, a."startsAt", a."endsAt", a.note) RETURNING * INTO a;
  ELSE
    UPDATE public.teacher_availabilities SET type = a.type, "startsAt" = a."startsAt", "endsAt" = a."endsAt", note = a.note, "updatedAt" = now() WHERE id = p_id RETURNING * INTO a;
  END IF;
  RETURN public.json_lich_ranh(a);
END $$;

CREATE FUNCTION public.lich_ranh_xoa(p_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('TEACHER');
BEGIN
  DELETE FROM public.teacher_availabilities a USING public.teacher_profiles t WHERE a.id = p_id AND t.id = a."teacherId" AND t."userId" = me;
  IF NOT FOUND THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
END $$;

CREATE FUNCTION public.giao_vien_ban(p_teacher int, p_start timestamp, p_end timestamp) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'type', type, 'startsAt', public.iso("startsAt"), 'endsAt', public.iso("endsAt"), 'note', note) ORDER BY "startsAt"), '[]')
  FROM public.teacher_availabilities WHERE "teacherId" = p_teacher AND type IN ('BUSY', 'LEAVE') AND "startsAt" < p_end AND "endsAt" > p_start
$$;

-- ===== Yêu cầu của giáo viên =====
CREATE FUNCTION public.yeu_cau_gv_danh_sach(p_admin boolean) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro(CASE WHEN p_admin THEN 'ADMIN' ELSE 'TEACHER' END);
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', q.id, 'type', q.type, 'status', q.status, 'content', q.content,
      'createdAt', public.iso(q."createdAt"), 'reviewedAt', public.iso(q."reviewedAt"), 'reviewNote', q."reviewNote",
      'enrollment', (SELECT jsonb_build_object('id', e.id,
         'student', (SELECT jsonb_build_object('user', public.ten_nguoi_dung(s."userId")) FROM public.student_profiles s WHERE s.id = e."studentId"),
         'registration', public.json_khoa_cua_ho_so(e."registrationId")) FROM public.enrollments e WHERE e.id = q."enrollmentId"),
      'requestedBy', public.ten_nguoi_dung(q."requestedById"), 'reviewedBy', public.ten_nguoi_dung(q."reviewedById"))
      ORDER BY CASE WHEN p_admin THEN q.status END, q."createdAt" DESC)
    FROM public.teacher_requests q WHERE p_admin OR q."requestedById" = me), '[]');
END $$;

CREATE FUNCTION public.yeu_cau_gv_tao(p_enrollment int, p_type text, p_content text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('TEACHER'); moi int;
BEGIN
  IF NOT coalesce(public.la_giao_vien_cua(p_enrollment), false) THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  IF p_type IS NULL OR p_type NOT IN ('CHANGE_ASSIGNMENT', 'DATA_CORRECTION') THEN PERFORM public.loi('Loại yêu cầu không hợp lệ'); END IF;
  IF length(coalesce(btrim(p_content), '')) NOT BETWEEN 10 AND 1000 THEN PERFORM public.loi('Hãy mô tả yêu cầu từ 10 đến 1000 ký tự'); END IF;
  INSERT INTO public.teacher_requests ("enrollmentId", type, content, "requestedById") VALUES (p_enrollment, p_type::public."TeacherRequestType", btrim(p_content), me) RETURNING id INTO moi;
  PERFORM public.ghi_nhat_ky('TEACHER_REQUEST', 'TeacherRequest', moi::text, jsonb_build_object('enrollmentId', p_enrollment, 'type', p_type));
  RETURN jsonb_build_object('id', moi);
END $$;

CREATE FUNCTION public.yeu_cau_gv_duyet(p_id int, p_approve boolean, p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN');
BEGIN
  IF p_approve IS NULL THEN PERFORM public.loi('Thiếu quyết định duyệt'); END IF;
  UPDATE public.teacher_requests SET status = (CASE WHEN p_approve THEN 'APPROVED' ELSE 'REJECTED' END)::public."TeacherRequestStatus",
    "reviewedById" = me, "reviewedAt" = now(), "reviewNote" = nullif(btrim(p_note), ''), "updatedAt" = now() WHERE id = p_id AND status = 'PENDING';
  IF NOT FOUND THEN PERFORM public.loi('Yêu cầu không còn ở trạng thái chờ duyệt', '23505'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_approve THEN 'APPROVE_TEACHER_REQUEST' ELSE 'REJECT_TEACHER_REQUEST' END, 'TeacherRequest', p_id::text);
END $$;

-- ===== Lịch thực hành (BR16). EXCLUDE trong DB là chốt cuối; khóa advisory để kiểm trùng với lịch lý thuyết =====
CREATE FUNCTION public.json_buoi_thuc_hanh(s public.practice_sessions) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', s.id, 'attendance', s.attendance, 'startedAt', public.iso(s."startedAt"), 'endedAt', public.iso(s."endedAt"),
    'content', s.content, 'comment', s.comment, 'visibleToStudent', s."visibleToStudent",
    'vehicle', (SELECT jsonb_build_object('id', v.id, 'plate', v.plate) FROM public.vehicles v WHERE v.id = s."vehicleId"),
    'recordedBy', public.ten_nguoi_dung(s."recordedById"), 'createdAt', public.iso(s."createdAt"),
    'evaluations', coalesce((SELECT jsonb_agg(jsonb_build_object('skill', x.skill, 'result', x.result, 'comment', x.comment)) FROM public.practice_evaluations x WHERE x."sessionId" = s.id), '[]'))
$$;

CREATE FUNCTION public.json_lich_thuc_hanh(l public.practice_schedules) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', l.id, 'startsAt', public.iso(l."startsAt"), 'endsAt', public.iso(l."endsAt"), 'content', l.content, 'status', l.status, 'confirmedAt', public.iso(l."confirmedAt"),
    'enrollment', (SELECT jsonb_build_object('id', e.id, 'student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))) FROM public.enrollments e JOIN public.student_profiles p ON p.id = e."studentId" WHERE e.id = l."enrollmentId"),
    'teacher', public.json_giao_vien(l."teacherId"),
    'vehicle', (SELECT jsonb_build_object('id', v.id, 'plate', v.plate) FROM public.vehicles v WHERE v.id = l."vehicleId"),
    'session', (SELECT public.json_buoi_thuc_hanh(s) FROM public.practice_sessions s WHERE s."scheduleId" = l.id))
$$;

CREATE FUNCTION public.kiem_lich_thuc_hanh(l public.practice_schedules) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE h record;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));
  IF l."startsAt" IS NULL OR l."endsAt" IS NULL OR l."endsAt" <= l."startsAt" THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF l."vehicleId" IS NOT NULL THEN
    SELECT v."isActive" AS active, (v."licenseClassCode" = c."licenseClassCode" AND v.transmission = c.transmission) AS hop INTO h
      FROM public.vehicles v, public.enrollments e JOIN public.registrations r ON r.id = e."registrationId" JOIN public.courses c ON c.id = r."courseId"
      WHERE v.id = l."vehicleId" AND e.id = l."enrollmentId";
    IF NOT coalesce(h.active, false) THEN PERFORM public.loi('Xe không tồn tại hoặc đã ngừng sử dụng'); END IF;
    IF NOT h.hop THEN PERFORM public.loi('Xe không đúng hạng hoặc loại số của học viên'); END IF;
  END IF;
  SELECT id, "teacherId", "vehicleId" INTO h FROM public.practice_schedules x
    WHERE x.id IS DISTINCT FROM l.id AND x.status <> 'CANCELLED' AND x."startsAt" < l."endsAt" AND x."endsAt" > l."startsAt"
      AND (x."teacherId" = l."teacherId" OR x."vehicleId" = l."vehicleId" OR x."enrollmentId" = l."enrollmentId") LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('%s đã có lịch #%s trùng khung giờ', CASE WHEN h."teacherId" = l."teacherId" THEN 'Giáo viên' WHEN h."vehicleId" = l."vehicleId" THEN 'Xe' ELSE 'Học viên' END, h.id), '23505');
  END IF;
  SELECT t.id, t."teacherId" INTO h FROM public.theory_schedules t
    WHERE t.status <> 'CANCELLED' AND t."startsAt" < l."endsAt" AND t."endsAt" > l."startsAt"
      AND (t."teacherId" = l."teacherId" OR t."classId" = (SELECT "classId" FROM public.enrollments WHERE id = l."enrollmentId")) LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('%s đã có buổi lý thuyết #%s trùng khung giờ', CASE WHEN h."teacherId" = l."teacherId" THEN 'Giáo viên' ELSE 'Lớp của học viên' END, h.id), '23505');
  END IF;
END $$;

CREATE FUNCTION public.th_danh_sach() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE role text := public.auth_role(); kq jsonb;
BEGIN
  IF role = 'STUDENT' THEN PERFORM public.yeu_cau_da_kich_hoat(); ELSE PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER'); END IF;
  SELECT jsonb_agg(CASE WHEN role = 'STUDENT' AND (x.j->'session'->>'visibleToStudent') = 'false'
      THEN jsonb_set(x.j, '{session}', (x.j->'session') || '{"comment":null,"evaluations":[]}') ELSE x.j END ORDER BY x.t DESC)
  INTO kq FROM (
    SELECT public.json_lich_thuc_hanh(l) j, l."startsAt" t FROM public.practice_schedules l JOIN public.enrollments e ON e.id = l."enrollmentId"
    WHERE public.trong_pham_vi(e) AND (role <> 'TEACHER' OR l."teacherId" = public.auth_teacher_id())
    ORDER BY l."startsAt" DESC LIMIT 500) x;
  RETURN coalesce(kq, '[]');
END $$;

CREATE FUNCTION public.th_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); l public.practice_schedules; huy boolean := coalesce(p->>'status' = 'CANCELLED', false);
  doi boolean := p ?| array['vehicleId', 'startsAt', 'endsAt'];
BEGIN
  IF length(p->>'content') > 1000 THEN PERFORM public.loi('Nội dung tối đa 1000 ký tự'); END IF;
  IF p_id IS NULL THEN
    l."enrollmentId" := (p->>'enrollmentId')::int;
    PERFORM 1 FROM public.enrollments WHERE id = l."enrollmentId";
    IF NOT FOUND THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
    PERFORM 1 FROM public.enrollments WHERE id = l."enrollmentId" AND status = 'STUDYING';
    IF NOT FOUND THEN PERFORM public.loi('Học viên không còn ở trạng thái đang học'); END IF;
    SELECT "teacherId" INTO l."teacherId" FROM public.teacher_assignments WHERE "enrollmentId" = l."enrollmentId" AND "endedAt" IS NULL;
    IF l."teacherId" IS NULL THEN PERFORM public.loi('Học viên chưa có giáo viên phụ trách'); END IF;
    IF NOT public.ho_so_da_kich_hoat((SELECT "registrationId" FROM public.enrollments WHERE id = l."enrollmentId")) THEN
      PERFORM public.loi('Học viên chưa đóng đủ học phí đợt 1, chưa xếp lịch thực hành được'); END IF;
    l."vehicleId" := (p->>'vehicleId')::int;
    l."startsAt" := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
    l."endsAt" := (p->>'endsAt')::timestamptz AT TIME ZONE 'UTC';
    PERFORM public.kiem_lich_thuc_hanh(l);
    INSERT INTO public.practice_schedules ("enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, "createdById")
      VALUES (l."enrollmentId", l."teacherId", l."vehicleId", l."startsAt", l."endsAt", p->>'content', me) RETURNING * INTO l;
    PERFORM public.ghi_nhat_ky('CREATE_PRACTICE_SCHEDULE', 'PracticeSchedule', l.id::text, p);
    RETURN public.json_lich_thuc_hanh(l) || jsonb_build_object('teacherBusyWarnings', public.giao_vien_ban(l."teacherId", l."startsAt", l."endsAt"));
  END IF;
  SELECT * INTO l FROM public.practice_schedules WHERE id = p_id FOR UPDATE;
  IF l.id IS NULL THEN PERFORM public.loi('Không có lịch này', 'P0002'); END IF;
  IF l.status = 'CANCELLED' THEN PERFORM public.loi('Lịch đã hủy', '23505'); END IF;
  IF EXISTS (SELECT 1 FROM public.practice_sessions WHERE "scheduleId" = p_id) THEN PERFORM public.loi('Lịch đã ghi nhận buổi học, không sửa được', '23505'); END IF;
  IF p ? 'vehicleId' THEN l."vehicleId" := (p->>'vehicleId')::int; END IF;
  l."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', l."startsAt");
  l."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', l."endsAt");
  IF p ? 'content' THEN l.content := p->>'content'; END IF;
  IF huy THEN l.status := 'CANCELLED';
  ELSIF doi THEN
    PERFORM public.kiem_lich_thuc_hanh(l);
    l.status := 'SCHEDULED'; l."confirmedAt" := NULL;
  END IF;
  UPDATE public.practice_schedules SET "vehicleId" = l."vehicleId", "startsAt" = l."startsAt", "endsAt" = l."endsAt", content = l.content,
    status = l.status, "confirmedAt" = l."confirmedAt", "updatedAt" = now() WHERE id = p_id RETURNING * INTO l;
  PERFORM public.ghi_nhat_ky(CASE WHEN huy THEN 'CANCEL_PRACTICE_SCHEDULE' ELSE 'UPDATE_PRACTICE_SCHEDULE' END, 'PracticeSchedule', p_id::text, p);
  RETURN public.json_lich_thuc_hanh(l);
END $$;

CREATE FUNCTION public.lich_cua_giao_vien(p_id int) RETURNS public.practice_schedules LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE l public.practice_schedules;
BEGIN
  PERFORM public.yeu_cau_vai_tro('TEACHER');
  SELECT * INTO l FROM public.practice_schedules WHERE id = p_id AND "teacherId" = public.auth_teacher_id() AND public.la_giao_vien_cua("enrollmentId") FOR UPDATE;
  IF l.id IS NULL THEN PERFORM public.loi('Không có quyền', '42501'); END IF;
  RETURN l;
END $$;

CREATE FUNCTION public.th_xac_nhan(p_id int) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE l public.practice_schedules := public.lich_cua_giao_vien(p_id);
BEGIN
  IF l.status <> 'SCHEDULED' THEN PERFORM public.loi('Lịch đã xác nhận hoặc đã hủy', '23505'); END IF;
  UPDATE public.practice_schedules SET status = 'CONFIRMED', "confirmedAt" = now(), "updatedAt" = now() WHERE id = p_id;
  PERFORM public.ghi_nhat_ky('CONFIRM_PRACTICE_SCHEDULE', 'PracticeSchedule', p_id::text);
  RETURN jsonb_build_object('id', p_id, 'status', 'CONFIRMED');
END $$;

CREATE FUNCTION public.th_ghi_nhan(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE l public.practice_schedules := public.lich_cua_giao_vien(p_id); s public.practice_sessions;
  bd timestamp := (p->>'startedAt')::timestamptz AT TIME ZONE 'UTC'; kt timestamp := (p->>'endedAt')::timestamptz AT TIME ZONE 'UTC';
  dg jsonb := coalesce(p->'evaluations', '[]');
BEGIN
  IF l.status <> 'CONFIRMED' THEN PERFORM public.loi('Phải xác nhận lịch trước khi ghi nhận buổi học', '23505'); END IF;
  IF p->>'attendance' = 'PRESENT' AND (bd IS NULL OR kt IS NULL) THEN PERFORM public.loi('Có mặt thì phải nhập giờ bắt đầu và kết thúc'); END IF;
  IF kt <= bd THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF jsonb_array_length(dg) > 30 OR length(p->>'content') > 2000 OR length(p->>'comment') > 2000 THEN PERFORM public.loi('Nội dung quá dài'); END IF;
  IF (SELECT count(*) <> count(DISTINCT x->>'skill') FROM jsonb_array_elements(dg) x) THEN PERFORM public.loi('Mỗi kỹ năng chỉ nhận xét một lần'); END IF;
  BEGIN
    INSERT INTO public.practice_sessions ("scheduleId", "vehicleId", attendance, "startedAt", "endedAt", content, comment, "recordedById")
      VALUES (p_id, (p->>'vehicleId')::int, (p->>'attendance')::public."Attendance", bd, kt, p->>'content', p->>'comment', public.auth_user_id()) RETURNING * INTO s;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Buổi này đã được ghi nhận', '23505');
    WHEN foreign_key_violation THEN PERFORM public.loi('Xe hoặc dữ liệu liên quan không tồn tại');
  END;
  INSERT INTO public.practice_evaluations ("sessionId", skill, result, comment)
    SELECT s.id, x->>'skill', (x->>'result')::public."SkillResult", x->>'comment' FROM jsonb_array_elements(dg) x;
  PERFORM public.ghi_nhat_ky('RECORD_PRACTICE_SESSION', 'PracticeSession', s.id::text,
    jsonb_build_object('source', 'MANUAL', 'scheduleId', p_id, 'enrollmentId', l."enrollmentId", 'attendance', s.attendance, 'minutes', round(extract(epoch FROM kt - bd) / 60)));
  RETURN public.json_buoi_thuc_hanh(s) || '{"source":"MANUAL"}';
END $$;

-- ===== Lịch lý thuyết =====
CREATE FUNCTION public.json_buoi_ly_thuyet(t public.theory_schedules) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', t.id, 'startsAt', public.iso(t."startsAt"), 'endsAt', public.iso(t."endsAt"), 'room', t.room, 'meetingUrl', t."meetingUrl", 'content', t.content, 'status', t.status,
    'class', (SELECT jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name) FROM public.classes c WHERE c.id = t."classId"),
    'teacher', public.json_giao_vien(t."teacherId"))
$$;

CREATE FUNCTION public.lt_danh_sach(p_class int DEFAULT NULL, p_teacher int DEFAULT NULL, p_from timestamptz DEFAULT NULL, p_to timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE role text := public.auth_role();
BEGIN
  IF role = 'STUDENT' THEN PERFORM public.yeu_cau_da_kich_hoat(); ELSE PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER'); END IF;
  RETURN coalesce((SELECT jsonb_agg(public.json_buoi_ly_thuyet(x) ORDER BY x."startsAt" DESC) FROM (
    SELECT t.* FROM public.theory_schedules t
    WHERE CASE role
        WHEN 'ADMIN' THEN (p_class IS NULL OR t."classId" = p_class) AND (p_teacher IS NULL OR t."teacherId" = p_teacher)
          AND (p_from IS NULL OR t."endsAt" > p_from AT TIME ZONE 'UTC') AND (p_to IS NULL OR t."startsAt" < p_to AT TIME ZONE 'UTC')
        WHEN 'TEACHER' THEN t."teacherId" = public.auth_teacher_id()
        ELSE EXISTS (SELECT 1 FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId"
          WHERE e."classId" = t."classId" AND s."userId" = public.auth_user_id() AND e.status NOT IN ('SUSPENDED', 'DROPPED')) END
    ORDER BY t."startsAt" DESC LIMIT 500) x), '[]');
END $$;

CREATE FUNCTION public.lt_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); t public.theory_schedules; h record; huy boolean := p_id IS NOT NULL AND coalesce(p->>'status' = 'CANCELLED', false);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));
  IF p_id IS NULL THEN
    t."classId" := (p->>'classId')::int;
    PERFORM 1 FROM public.classes WHERE id = t."classId";
    IF NOT FOUND THEN PERFORM public.loi('Lớp không tồn tại'); END IF;
  ELSE
    SELECT * INTO t FROM public.theory_schedules WHERE id = p_id FOR UPDATE;
    IF t.id IS NULL THEN PERFORM public.loi('Không có buổi này', 'P0002'); END IF;
    IF t.status = 'CANCELLED' THEN PERFORM public.loi('Buổi đã hủy', '23505'); END IF;
  END IF;
  IF huy THEN
    UPDATE public.theory_schedules SET status = 'CANCELLED', "updatedAt" = now() WHERE id = p_id RETURNING * INTO t;
    PERFORM public.ghi_nhat_ky('CANCEL_THEORY_SCHEDULE', 'TheorySchedule', p_id::text, p);
    RETURN public.json_buoi_ly_thuyet(t);
  END IF;
  t."teacherId" := coalesce((p->>'teacherId')::int, t."teacherId");
  t."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', t."startsAt");
  t."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', t."endsAt");
  IF p ? 'room' THEN t.room := nullif(btrim(p->>'room'), ''); END IF;
  IF p ? 'meetingUrl' THEN t."meetingUrl" := nullif(btrim(p->>'meetingUrl'), ''); END IF;
  IF p ? 'content' THEN t.content := nullif(btrim(p->>'content'), ''); END IF;
  IF t."startsAt" IS NULL OR t."endsAt" IS NULL OR t."endsAt" <= t."startsAt" THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF t.room IS NULL AND t."meetingUrl" IS NULL THEN PERFORM public.loi('Cần phòng học hoặc link học online'); END IF;
  IF t."meetingUrl" !~ '^https://[^ ]+$' THEN PERFORM public.loi('Link học phải bắt đầu bằng https://'); END IF;
  IF length(t.room) > 100 OR length(t."meetingUrl") > 500 OR length(t.content) > 1000 THEN PERFORM public.loi('Nội dung quá dài'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.teacher_profiles tp JOIN public.users u ON u.id = tp."userId" WHERE tp.id = t."teacherId" AND u."isActive") THEN
    PERFORM public.loi('Giáo viên không tồn tại hoặc đã khóa'); END IF;
  SELECT id, "teacherId", "classId" INTO h FROM public.theory_schedules x
    WHERE x.id IS DISTINCT FROM p_id AND x.status <> 'CANCELLED' AND x."startsAt" < t."endsAt" AND x."endsAt" > t."startsAt"
      AND (x."teacherId" = t."teacherId" OR x."classId" = t."classId" OR lower(x.room) = lower(t.room)) LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('%s đã có buổi lý thuyết #%s trùng khung giờ', CASE WHEN h."teacherId" = t."teacherId" THEN 'Giáo viên' WHEN h."classId" = t."classId" THEN 'Lớp' ELSE 'Phòng học' END, h.id), '23505');
  END IF;
  SELECT l.id, l."teacherId" INTO h FROM public.practice_schedules l JOIN public.enrollments e ON e.id = l."enrollmentId"
    WHERE l.status <> 'CANCELLED' AND l."startsAt" < t."endsAt" AND l."endsAt" > t."startsAt" AND (l."teacherId" = t."teacherId" OR e."classId" = t."classId") LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format('%s đã có lịch thực hành #%s trùng khung giờ', CASE WHEN h."teacherId" = t."teacherId" THEN 'Giáo viên' ELSE 'Học viên trong lớp' END, h.id), '23505');
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.theory_schedules ("classId", "teacherId", "startsAt", "endsAt", room, "meetingUrl", content, "createdById")
      VALUES (t."classId", t."teacherId", t."startsAt", t."endsAt", t.room, t."meetingUrl", t.content, me) RETURNING * INTO t;
    PERFORM public.ghi_nhat_ky('CREATE_THEORY_SCHEDULE', 'TheorySchedule', t.id::text, p);
    RETURN public.json_buoi_ly_thuyet(t) || jsonb_build_object('teacherBusyWarnings', public.giao_vien_ban(t."teacherId", t."startsAt", t."endsAt"));
  END IF;
  UPDATE public.theory_schedules SET "teacherId" = t."teacherId", "startsAt" = t."startsAt", "endsAt" = t."endsAt", room = t.room, "meetingUrl" = t."meetingUrl", content = t.content, "updatedAt" = now()
    WHERE id = p_id RETURNING * INTO t;
  PERFORM public.ghi_nhat_ky('UPDATE_THEORY_SCHEDULE', 'TheorySchedule', p_id::text, p);
  RETURN public.json_buoi_ly_thuyet(t);
END $$;

-- ===== DAT (BR08, BR12) =====
CREATE FUNCTION public.dat_tien_do_cua(e public.enrollments) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH req AS (
    SELECT q.* FROM public.dat_requirements q JOIN public.courses c ON c."licenseClassCode" = q."licenseClassCode" AND c.transmission = q.transmission
    JOIN public.registrations r ON r."courseId" = c.id WHERE r.id = e."registrationId"),
  g AS (
    SELECT k.key, jsonb_build_object('sessions', count(s.id), 'distanceMeters', coalesce(sum(s."distanceMeters"), 0), 'durationSeconds', coalesce(sum(s."durationSeconds"), 0),
      'nightSeconds', coalesce(sum(s."nightSeconds"), 0), 'nightUnknown', count(s.id) FILTER (WHERE s."nightSeconds" IS NULL)) t
    FROM (VALUES ('syncedVerified', false, 'VERIFIED'), ('syncedUnverified', false, 'UNVERIFIED'), ('manualVerified', true, 'VERIFIED'), ('manualUnverified', true, 'UNVERIFIED')) k(key, manual, v)
    LEFT JOIN public.dat_sessions s ON s."enrollmentId" = e.id AND (s.source = 'MANUAL') = k.manual AND s.verification::text = k.v
    GROUP BY k.key),
  c AS (
    SELECT (t->>'distanceMeters')::numeric / 1000 km, (t->>'durationSeconds')::numeric / 3600 hours,
      CASE WHEN NOT coalesce((SELECT "requiresNight" FROM req), false) THEN NULL
        WHEN (t->>'nightSeconds')::int > 0 THEN 'DONE'
        WHEN (t->>'nightUnknown')::int > 0 OR (t->>'sessions')::int = 0 THEN 'NO_DATA' ELSE 'MISSING' END night
    FROM g WHERE key = 'syncedVerified')
  SELECT jsonb_build_object(
    'requirement', (SELECT to_jsonb(req) || jsonb_build_object('createdAt', public.iso(req."createdAt"), 'updatedAt', public.iso(req."updatedAt")) FROM req),
    'counted', jsonb_build_object('km', c.km, 'hours', c.hours,
      'kmPercent', (SELECT least(100, floor(c.km * 100 / "minKm")) FROM req), 'hoursPercent', (SELECT least(100, floor(c.hours * 100 / "minHours")) FROM req),
      'night', c.night, 'done', coalesce((SELECT c.km >= "minKm" AND c.hours >= "minHours" AND (NOT "requiresNight" OR c.night = 'DONE') FROM req), false)),
    'totals', (SELECT jsonb_object_agg(key, t) FROM g))
  FROM c
$$;

CREATE FUNCTION public.dat_tien_do(p_id int DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE kq jsonb;
BEGIN
  IF public.auth_role() = 'STUDENT' THEN PERFORM public.yeu_cau_da_kich_hoat(); ELSE PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER'); END IF;
  SELECT jsonb_agg(jsonb_build_object('id', e.id, 'status', e.status,
      'student', (SELECT jsonb_build_object('user', public.ten_nguoi_dung(s."userId")) FROM public.student_profiles s WHERE s.id = e."studentId"),
      'class', (SELECT jsonb_build_object('code', c.code, 'name', c.name) FROM public.classes c WHERE c.id = e."classId"),
      'registration', public.json_khoa_cua_ho_so(e."registrationId"), 'dat', public.dat_tien_do_cua(e))
      || CASE WHEN p_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('datSessions', coalesce((
        SELECT jsonb_agg(jsonb_build_object('id', d.id, 'source', d.source, 'verification', d.verification, 'startedAt', public.iso(d."startedAt"), 'endedAt', public.iso(d."endedAt"),
          'distanceMeters', d."distanceMeters", 'durationSeconds', d."durationSeconds", 'nightSeconds', d."nightSeconds",
          'vehicle', (SELECT jsonb_build_object('plate', v.plate) FROM public.vehicles v WHERE v.id = d."vehicleId")) ORDER BY d."startedAt" DESC)
        FROM public.dat_sessions d WHERE d."enrollmentId" = e.id), '[]')) END
      ORDER BY e.id DESC)
    INTO kq FROM public.enrollments e WHERE (p_id IS NULL OR e.id = p_id) AND public.trong_pham_vi(e);
  IF p_id IS NULL THEN RETURN coalesce(kq, '[]'); END IF;
  IF kq IS NULL THEN
    IF public.auth_role() = 'ADMIN' THEN PERFORM public.loi('Không tìm thấy', 'P0002'); ELSE PERFORM public.loi('Không có quyền', '42501'); END IF;
  END IF;
  RETURN kq->0;
END $$;

CREATE FUNCTION public.dat_nguon() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(p) || jsonb_build_object('createdAt', public.iso(p."createdAt"), 'updatedAt', public.iso(p."updatedAt"),
      '_count', jsonb_build_object('devices', (SELECT count(*) FROM public.dat_devices d WHERE d."providerId" = p.id))) ORDER BY p."isActive" DESC, p.name)
    FROM public.dat_providers p), '[]');
END $$;

CREATE FUNCTION public.dat_thiet_bi() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(d) || jsonb_build_object('createdAt', public.iso(d."createdAt"), 'updatedAt', public.iso(d."updatedAt"),
      'provider', (SELECT jsonb_build_object('name', p.name) FROM public.dat_providers p WHERE p.id = d."providerId"),
      'vehicle', (SELECT jsonb_build_object('plate', v.plate) FROM public.vehicles v WHERE v.id = d."vehicleId")) ORDER BY d."isActive" DESC, d.code)
    FROM public.dat_devices d), '[]');
END $$;

CREATE FUNCTION public.dat_nguon_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.dat_providers;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF (p ? 'name' OR p_id IS NULL) AND length(coalesce(p->>'name', '')) NOT BETWEEN 2 AND 100 THEN PERFORM public.loi('Tên nguồn từ 2 đến 100 ký tự'); END IF;
  BEGIN
    IF p_id IS NULL THEN INSERT INTO public.dat_providers (name, "isActive", note) VALUES (p->>'name', coalesce((p->>'isActive')::boolean, true), p->>'note') RETURNING * INTO r;
    ELSE UPDATE public.dat_providers SET name = coalesce(p->>'name', name), "isActive" = coalesce((p->>'isActive')::boolean, "isActive"), note = CASE WHEN p ? 'note' THEN p->>'note' ELSE note END, "updatedAt" = now() WHERE id = p_id RETURNING * INTO r;
    END IF;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Tên hoặc mã đã có', '23505');
  END;
  IF r.id IS NULL THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_DAT_PROVIDER' ELSE 'UPDATE_DAT_PROVIDER' END, 'DatProvider', r.id::text, p);
  RETURN to_jsonb(r) || jsonb_build_object('createdAt', public.iso(r."createdAt"), 'updatedAt', public.iso(r."updatedAt"));
END $$;

CREATE FUNCTION public.dat_thiet_bi_luu(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.dat_devices;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  IF (p ? 'code' OR p_id IS NULL) AND length(coalesce(p->>'code', '')) NOT BETWEEN 1 AND 100 THEN PERFORM public.loi('Mã thiết bị từ 1 đến 100 ký tự'); END IF;
  BEGIN
    IF p_id IS NULL THEN INSERT INTO public.dat_devices ("providerId", code, "vehicleId", "isActive") VALUES ((p->>'providerId')::int, p->>'code', (p->>'vehicleId')::int, coalesce((p->>'isActive')::boolean, true)) RETURNING * INTO r;
    ELSE UPDATE public.dat_devices SET code = coalesce(p->>'code', code), "vehicleId" = CASE WHEN p ? 'vehicleId' THEN (p->>'vehicleId')::int ELSE "vehicleId" END, "isActive" = coalesce((p->>'isActive')::boolean, "isActive"), "updatedAt" = now() WHERE id = p_id RETURNING * INTO r;
    END IF;
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Tên hoặc mã đã có', '23505');
    WHEN foreign_key_violation THEN PERFORM public.loi('Liên kết không tồn tại', '23505');
  END;
  IF r.id IS NULL THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_id IS NULL THEN 'CREATE_DAT_DEVICE' ELSE 'UPDATE_DAT_DEVICE' END, 'DatDevice', r.id::text, p);
  RETURN to_jsonb(r) || jsonb_build_object('createdAt', public.iso(r."createdAt"), 'updatedAt', public.iso(r."updatedAt"));
END $$;

CREATE FUNCTION public.dat_xoa(p_loai text, p_id int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  BEGIN
    IF p_loai = 'providers' THEN DELETE FROM public.dat_providers WHERE id = p_id;
    ELSE
      IF EXISTS (SELECT 1 FROM public.dat_sessions WHERE "deviceId" = p_id) THEN RAISE foreign_key_violation; END IF;
      DELETE FROM public.dat_devices WHERE id = p_id;
    END IF;
    IF NOT FOUND THEN PERFORM public.loi('Không có bản ghi này', 'P0002'); END IF;
  EXCEPTION WHEN foreign_key_violation THEN PERFORM public.loi('Dữ liệu đang được dùng; hãy chuyển sang ngừng sử dụng', '23505');
  END;
  PERFORM public.ghi_nhat_ky(CASE WHEN p_loai = 'providers' THEN 'DELETE_DAT_PROVIDER' ELSE 'DELETE_DAT_DEVICE' END, CASE WHEN p_loai = 'providers' THEN 'DatProvider' ELSE 'DatDevice' END, p_id::text);
END $$;

CREATE FUNCTION public.dat_lich_su_nhap() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) || jsonb_build_object('createdAt', public.iso(x."createdAt"), 'finishedAt', public.iso(x."finishedAt"),
      'provider', (SELECT jsonb_build_object('name', p.name) FROM public.dat_providers p WHERE p.id = x."providerId"), 'createdBy', public.ten_nguoi_dung(x."createdById")) ORDER BY x."createdAt" DESC)
    FROM (SELECT * FROM public.dat_import_jobs ORDER BY "createdAt" DESC LIMIT 100) x), '[]');
END $$;

CREATE FUNCTION public.dat_phien(p_source text, p_verification text, p_enrollment int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'source', s.source, 'verification', s.verification, 'startedAt', public.iso(s."startedAt"), 'endedAt', public.iso(s."endedAt"),
      'distanceMeters', s."distanceMeters", 'durationSeconds', s."durationSeconds", 'nightSeconds', s."nightSeconds", 'verifiedAt', public.iso(s."verifiedAt"),
      'enrollment', (SELECT jsonb_build_object('id', e.id, 'student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))) FROM public.enrollments e JOIN public.student_profiles p ON p.id = e."studentId" WHERE e.id = s."enrollmentId"),
      'vehicle', (SELECT jsonb_build_object('plate', v.plate) FROM public.vehicles v WHERE v.id = s."vehicleId"),
      'verifiedBy', public.ten_nguoi_dung(s."verifiedById"),
      'rawRecord', (SELECT jsonb_build_object('importJob', jsonb_build_object('id', j.id, 'fileName', j."fileName", 'createdBy', public.ten_nguoi_dung(j."createdById"))) FROM public.dat_raw_records w JOIN public.dat_import_jobs j ON j.id = w."importJobId" WHERE w.id = s."rawRecordId"),
      '_count', jsonb_build_object('adjustments', (SELECT count(*) FROM public.dat_adjustment_logs a WHERE a."sessionId" = s.id))) ORDER BY s."startedAt" DESC)
    FROM (SELECT * FROM public.dat_sessions WHERE (p_source IS NULL OR source::text = p_source) AND (p_verification IS NULL OR verification::text = p_verification) AND (p_enrollment IS NULL OR "enrollmentId" = p_enrollment)
      ORDER BY "startedAt" DESC LIMIT 300) s), '[]');
END $$;

CREATE FUNCTION public.dat_kiem_gia_tri(s public.dat_sessions) RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE span numeric := extract(epoch FROM s."endedAt" - s."startedAt");
BEGIN
  IF span <= 0 THEN PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu'); END IF;
  IF span > 86400 THEN PERFORM public.loi('Một phiên không quá 24 giờ'); END IF;
  IF s."distanceMeters" < 0 THEN PERFORM public.loi('Quãng đường không được âm'); END IF;
  IF s."durationSeconds" <= 0 OR s."durationSeconds" > span THEN PERFORM public.loi('Thời gian lái phải lớn hơn 0 và không vượt quá khoảng bắt đầu - kết thúc'); END IF;
  IF s."nightSeconds" < 0 OR s."nightSeconds" > s."durationSeconds" THEN PERFORM public.loi('Thời gian ban đêm không hợp lệ'); END IF;
END $$;

-- "2026-12-16T08:30" không múi giờ = giờ Việt Nam
CREATE FUNCTION public.doc_gio_vn(t text) RETURNS timestamp LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
  IF t ~ '(Z|[+-]\d\d:?\d\d)$' THEN RETURN t::timestamptz AT TIME ZONE 'UTC'; END IF;
  RETURN (t::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'UTC';
EXCEPTION WHEN others THEN PERFORM public.loi('Thời gian phải dạng YYYY-MM-DDTHH:mm'); RETURN NULL;
END $$;

CREATE FUNCTION public.dat_nhap_tay(p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); s public.dat_sessions; job int;
BEGIN
  s."enrollmentId" := (p->>'enrollmentId')::int;
  s."vehicleId" := (p->>'vehicleId')::int;
  s."startedAt" := public.doc_gio_vn(p->>'startedAt');
  s."endedAt" := public.doc_gio_vn(p->>'endedAt');
  IF s."startedAt" IS NULL OR s."endedAt" IS NULL OR p->>'distanceKm' IS NULL THEN PERFORM public.loi('Thiếu thời gian hoặc quãng đường'); END IF;
  IF length(coalesce(p->>'origin', '')) NOT BETWEEN 3 AND 500 THEN PERFORM public.loi('Nguồn số liệu từ 3 đến 500 ký tự'); END IF;
  s."distanceMeters" := round((p->>'distanceKm')::numeric * 1000);
  s."durationSeconds" := coalesce(round((p->>'durationMinutes')::numeric * 60), extract(epoch FROM s."endedAt" - s."startedAt"));
  s."nightSeconds" := round((p->>'nightMinutes')::numeric * 60);
  PERFORM public.dat_kiem_gia_tri(s);
  PERFORM 1 FROM public.enrollments WHERE id = s."enrollmentId";
  IF NOT FOUND THEN PERFORM public.loi('Không có ghi danh này', 'P0002'); END IF;
  INSERT INTO public.dat_import_jobs (source, status, "totalRows", "importedRows", "createdById", "finishedAt") VALUES ('MANUAL', 'COMPLETED', 1, 1, me, now()) RETURNING id INTO job;
  BEGIN
    INSERT INTO public.dat_raw_records ("importJobId", "dedupKey", payload)
      VALUES (job, md5(concat_ws('|', 'MANUAL', s."enrollmentId", s."startedAt", s."endedAt", s."distanceMeters", s."durationSeconds")), p || jsonb_build_object('enteredById', me)) RETURNING id INTO s."rawRecordId";
  EXCEPTION WHEN unique_violation THEN PERFORM public.loi('Phiên này đã được nhập', '23505');
  END;
  BEGIN
    INSERT INTO public.dat_sessions ("rawRecordId", source, "enrollmentId", "vehicleId", "startedAt", "endedAt", "distanceMeters", "durationSeconds", "nightSeconds")
      VALUES (s."rawRecordId", 'MANUAL', s."enrollmentId", s."vehicleId", s."startedAt", s."endedAt", s."distanceMeters", s."durationSeconds", s."nightSeconds") RETURNING * INTO s;
  EXCEPTION WHEN foreign_key_violation THEN PERFORM public.loi('Không có xe này');
  END;
  PERFORM public.ghi_nhat_ky('CREATE_DAT_MANUAL', 'DatSession', s.id::text, jsonb_build_object('enrollmentId', s."enrollmentId", 'origin', p->>'origin', 'distanceMeters', s."distanceMeters"));
  RETURN to_jsonb(s) || jsonb_build_object('startedAt', public.iso(s."startedAt"), 'endedAt', public.iso(s."endedAt"), 'createdAt', public.iso(s."createdAt"), 'updatedAt', public.iso(s."updatedAt"));
END $$;

CREATE FUNCTION public.dat_hieu_chinh(p_id int, p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN'); cu public.dat_sessions; moi public.dat_sessions; truoc jsonb; sau jsonb;
BEGIN
  IF length(coalesce(p->>'reason', '')) NOT BETWEEN 5 AND 500 THEN PERFORM public.loi('Lý do hiệu chỉnh từ 5 đến 500 ký tự'); END IF;
  SELECT * INTO cu FROM public.dat_sessions WHERE id = p_id FOR UPDATE;
  IF cu.id IS NULL THEN PERFORM public.loi('Không có phiên DAT này', 'P0002'); END IF;
  moi := cu;
  moi."enrollmentId" := coalesce((p->>'enrollmentId')::int, cu."enrollmentId");
  IF p ? 'vehicleId' THEN moi."vehicleId" := (p->>'vehicleId')::int; END IF;
  moi."distanceMeters" := coalesce(round((p->>'distanceKm')::numeric * 1000), cu."distanceMeters");
  moi."durationSeconds" := coalesce(round((p->>'durationMinutes')::numeric * 60), cu."durationSeconds");
  IF p ? 'nightMinutes' THEN moi."nightSeconds" := round((p->>'nightMinutes')::numeric * 60); END IF;
  moi.verification := coalesce((p->>'verification')::public."DatVerification", cu.verification);
  SELECT jsonb_object_agg(k, to_jsonb(cu)->k), jsonb_object_agg(k, to_jsonb(moi)->k) INTO truoc, sau
    FROM unnest(array['enrollmentId', 'vehicleId', 'distanceMeters', 'durationSeconds', 'nightSeconds', 'verification']) k
    WHERE to_jsonb(cu)->k IS DISTINCT FROM to_jsonb(moi)->k;
  IF sau IS NULL THEN PERFORM public.loi('Không có thay đổi'); END IF;
  PERFORM public.dat_kiem_gia_tri(moi);
  IF sau ? 'verification' THEN
    moi."verifiedById" := CASE WHEN moi.verification = 'VERIFIED' THEN me END;
    moi."verifiedAt" := CASE WHEN moi.verification = 'VERIFIED' THEN now() END;
  END IF;
  BEGIN
    UPDATE public.dat_sessions SET "enrollmentId" = moi."enrollmentId", "vehicleId" = moi."vehicleId", "distanceMeters" = moi."distanceMeters", "durationSeconds" = moi."durationSeconds",
      "nightSeconds" = moi."nightSeconds", verification = moi.verification, "verifiedById" = moi."verifiedById", "verifiedAt" = moi."verifiedAt", "updatedAt" = now() WHERE id = p_id;
  EXCEPTION WHEN foreign_key_violation THEN PERFORM public.loi('Ghi danh hoặc xe không tồn tại');
    WHEN exclusion_violation THEN PERFORM public.loi('Trùng giờ với một phiên đã xác minh của học viên này', '23505');
  END;
  INSERT INTO public.dat_adjustment_logs ("sessionId", "createdById", reason, before, after) VALUES (p_id, me, p->>'reason', truoc, sau);
  PERFORM public.ghi_nhat_ky('ADJUST_DAT_SESSION', 'DatSession', p_id::text, jsonb_build_object('reason', p->>'reason', 'before', truoc, 'after', sau));
  RETURN jsonb_build_object('id', p_id, 'enrollmentId', moi."enrollmentId", 'vehicleId', moi."vehicleId", 'distanceMeters', moi."distanceMeters", 'durationSeconds', moi."durationSeconds", 'nightSeconds', moi."nightSeconds", 'verification', moi.verification);
END $$;

-- ===== Thông báo =====
CREATE FUNCTION public.tb_cua_toi() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT');
BEGIN
  RETURN jsonb_build_object('unread', (SELECT count(*) FROM public.notification_recipients WHERE "userId" = me AND "readAt" IS NULL),
    'rows', coalesce((SELECT jsonb_agg(x.j ORDER BY x.t DESC) FROM (
      SELECT r."createdAt" t, jsonb_build_object('readAt', public.iso(r."readAt"), 'createdAt', public.iso(r."createdAt"),
        'notification', jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body,
          'createdBy', (SELECT jsonb_build_object('name', u.name, 'role', u.role) FROM public.users u WHERE u.id = n."createdById"))) j
      FROM public.notification_recipients r JOIN public.notifications n ON n.id = r."notificationId"
      WHERE r."userId" = me ORDER BY r."createdAt" DESC LIMIT 20) x), '[]'));
END $$;

CREATE FUNCTION public.tb_chua_doc() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('count', (SELECT count(*) FROM public.notification_recipients WHERE "userId" = public.auth_user_id() AND "readAt" IS NULL))
$$;

CREATE FUNCTION public.tb_da_doc(p_id int DEFAULT NULL) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.notification_recipients SET "readAt" = now(), "updatedAt" = now()
  WHERE "userId" = public.auth_user_id() AND "readAt" IS NULL AND (p_id IS NULL OR "notificationId" = p_id)
$$;

CREATE FUNCTION public.tb_doi_tuong() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE vai text := public.auth_role();
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN', 'TEACHER');
  RETURN jsonb_build_object(
    'classes', CASE WHEN vai = 'ADMIN' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'code', code, 'name', name) ORDER BY "startDate" DESC) FROM public.classes), '[]') ELSE '[]' END,
    'students', coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'name', u.name) ORDER BY e.id DESC)
      FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId" JOIN public.users u ON u.id = s."userId"
      WHERE CASE WHEN vai = 'ADMIN' THEN e.status = 'STUDYING' ELSE public.la_giao_vien_cua(e.id) END), '[]'));
END $$;

CREATE FUNCTION public.tb_da_gui() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'TEACHER');
BEGIN
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'createdAt', public.iso(n."createdAt"), 'createdBy', public.ten_nguoi_dung(n."createdById"),
      'recipients', r.tong, 'read', r.doc, 'emailSent', r.gui, 'emailFailed', r.hong) ORDER BY n."createdAt" DESC)
    FROM (SELECT * FROM public.notifications WHERE public.auth_role() = 'ADMIN' OR "createdById" = me ORDER BY "createdAt" DESC LIMIT 100) n,
    LATERAL (SELECT count(*) tong, count("readAt") doc, count(*) FILTER (WHERE "emailStatus" = 'SENT') gui, count(*) FILTER (WHERE "emailStatus" = 'FAILED') hong
      FROM public.notification_recipients WHERE "notificationId" = n.id) r), '[]');
END $$;

CREATE FUNCTION public.tb_gui(p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me int := public.yeu_cau_vai_tro('ADMIN', 'TEACHER'); role text := public.auth_role(); target text := p->>'target';
  ghi int[]; ds int[]; moi int; mail boolean := coalesce((p->>'email')::boolean, false);
BEGIN
  IF length(coalesce(p->>'title', '')) NOT BETWEEN 3 AND 150 OR length(coalesce(p->>'body', '')) NOT BETWEEN 3 AND 5000 THEN PERFORM public.loi('Tiêu đề từ 3 đến 150 ký tự, nội dung từ 3 đến 5000 ký tự'); END IF;
  IF target IS NULL OR target NOT IN ('ALL', 'ROLE', 'CLASS', 'STUDENTS') THEN PERFORM public.loi('Đối tượng nhận không hợp lệ'); END IF;
  SELECT coalesce(array_agg(DISTINCT x::int), '{}') INTO ghi FROM jsonb_array_elements_text(coalesce(p->'enrollmentIds', '[]')) x;
  IF role = 'TEACHER' THEN
    IF target <> 'STUDENTS' OR ghi = '{}' THEN PERFORM public.loi('Giáo viên chỉ gửi cho học viên mình phụ trách', '42501'); END IF;
    IF EXISTS (SELECT 1 FROM unnest(ghi) i WHERE NOT coalesce(public.la_giao_vien_cua(i), false)) THEN PERFORM public.loi('Có học viên không do bạn phụ trách', '42501'); END IF;
  END IF;
  IF target = 'ROLE' AND p->>'role' IS NULL THEN PERFORM public.loi('Chọn vai trò nhận'); END IF;
  SELECT coalesce(array_agg(u.id), '{}') INTO ds FROM public.users u WHERE u."isActive" AND CASE target
    WHEN 'ALL' THEN true
    WHEN 'ROLE' THEN u.role::text = p->>'role'
    WHEN 'CLASS' THEN EXISTS (SELECT 1 FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId" WHERE s."userId" = u.id AND e."classId" = (p->>'classId')::int AND e.status <> 'DROPPED')
    ELSE EXISTS (SELECT 1 FROM public.enrollments e JOIN public.student_profiles s ON s.id = e."studentId" WHERE s."userId" = u.id AND e.id = ANY (ghi)) END;
  IF ds = '{}' THEN PERFORM public.loi('Không có người nhận nào'); END IF;
  IF cardinality(ds) > 5000 THEN PERFORM public.loi('Tối đa 5000 người nhận mỗi lần'); END IF;
  INSERT INTO public.notifications (title, body, "createdById") VALUES (p->>'title', p->>'body', me) RETURNING id INTO moi;
  INSERT INTO public.notification_recipients ("notificationId", "userId", "emailStatus")
    SELECT moi, x, (CASE WHEN mail THEN 'PENDING' ELSE 'SKIPPED' END)::public."EmailStatus" FROM unnest(ds) x;
  PERFORM public.ghi_nhat_ky('SEND_NOTIFICATION', 'Notification', moi::text, jsonb_build_object('target', target, 'recipients', cardinality(ds), 'email', mail));
  RETURN jsonb_build_object('id', moi, 'recipients', cardinality(ds), 'email', CASE WHEN mail THEN 'PENDING' ELSE 'SKIPPED' END);
END $$;

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications, public.notification_recipients;

-- Quyền gọi: hàm nội bộ không ai gọi thẳng; RPC chỉ cho người đã đăng nhập (vai trò kiểm ở đầu hàm)
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig, p.proname FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = ANY (array[
    'yeu_cau_vai_tro','loi','ten_nguoi_dung','json_giao_vien','json_khoa_cua_ho_so','trong_pham_vi','json_xe','gv_tom_tat_hoc_vien','json_lich_ranh','giao_vien_ban',
    'json_buoi_thuc_hanh','json_lich_thuc_hanh','kiem_lich_thuc_hanh','lich_cua_giao_vien','json_buoi_ly_thuyet','dat_tien_do_cua','dat_kiem_gia_tri','doc_gio_vn',
    'xe_danh_sach','xe_luu','xe_xoa','ghi_danh_xem','gv_danh_sach','phan_cong_danh_sach','phan_cong','phan_cong_ket_thuc','gv_hoc_vien',
    'lich_ranh_danh_sach','lich_ranh_luu','lich_ranh_xoa','yeu_cau_gv_danh_sach','yeu_cau_gv_tao','yeu_cau_gv_duyet',
    'th_danh_sach','th_luu','th_xac_nhan','th_ghi_nhan','lt_danh_sach','lt_luu',
    'dat_tien_do','dat_nguon','dat_thiet_bi','dat_nguon_luu','dat_thiet_bi_luu','dat_xoa','dat_lich_su_nhap','dat_phien','dat_nhap_tay','dat_hieu_chinh',
    'tb_cua_toi','tb_chua_doc','tb_da_doc','tb_doi_tuong','tb_da_gui','tb_gui'])
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    IF f.proname ~ '^(xe_|ghi_danh_xem|gv_danh_sach|phan_cong|gv_hoc_vien|lich_ranh_|yeu_cau_gv_|th_|lt_|dat_tien_do$|dat_nguon|dat_thiet_bi|dat_xoa|dat_lich_su|dat_phien|dat_nhap_tay|dat_hieu_chinh|tb_)' THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig);
    END IF;
  END LOOP;
END $$;
