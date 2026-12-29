-- ============================================================================
-- MIGRATION 2A: RPC Xếp lịch bán tự động cho Lý thuyết (theo tuần), Sa hình, DAT & Tập thêm
-- ============================================================================

-- 1. Nâng cấp lt_luu: kiểm tra khóa đang hoạt động + ngày nằm trong khóa + chuẩn hóa phòng + thông báo
CREATE OR REPLACE FUNCTION public.lt_luu(p_id integer, p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  t public.lich_ly_thuyet;
  h record;
  huy boolean := p_id IS NOT NULL AND coalesce(p->>'status' = 'CANCELLED', false);
  v_cls public.lop_hoc;
  v_teacher_uid int;
  v_stu_uid int;
  v_slot_text text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));
  IF p_id IS NULL THEN
    t."classId" := (p->>'classId')::int;
  ELSE
    SELECT * INTO t FROM public.lich_ly_thuyet WHERE id = p_id FOR UPDATE;
    IF t.id IS NULL THEN PERFORM public.loi('Không có buổi này', 'P0002'); END IF;
    IF t.status = 'CANCELLED' THEN PERFORM public.loi('Buổi đã hủy', '23505'); END IF;
  END IF;

  IF huy THEN
    UPDATE public.lich_ly_thuyet SET status = 'CANCELLED', "updatedAt" = now() WHERE id = p_id RETURNING * INTO t;
    PERFORM public.ghi_nhat_ky('CANCEL_THEORY_SCHEDULE', 'TheorySchedule', p_id::text, p);
    RETURN public.json_buoi_ly_thuyet(t);
  END IF;

  t."teacherId" := coalesce((p->>'teacherId')::int, t."teacherId");
  t."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', t."startsAt");
  t."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', t."endsAt");
  IF p ? 'room' THEN t.room := nullif(btrim(p->>'room'), ''); END IF;
  IF p ? 'meetingUrl' THEN t."meetingUrl" := nullif(btrim(p->>'meetingUrl'), ''); END IF;
  IF p ? 'content' THEN t.content := nullif(btrim(p->>'content'), ''); END IF;

  IF t."startsAt" IS NULL OR t."endsAt" IS NULL OR t."endsAt" <= t."startsAt" THEN
    PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu');
  END IF;
  IF t.room IS NULL AND t."meetingUrl" IS NULL THEN
    PERFORM public.loi('Cần phòng học hoặc link học online');
  END IF;
  IF t."meetingUrl" IS NOT NULL AND t."meetingUrl" !~ '^https://[^ ]+$' THEN
    PERFORM public.loi('Link học phải bắt đầu bằng https://');
  END IF;
  IF length(t.room) > 100 OR length(t."meetingUrl") > 500 OR length(t.content) > 1000 THEN
    PERFORM public.loi('Nội dung quá dài');
  END IF;

  -- Bắt buộc khóa đang hoạt động & ngày nằm trong phạm vi khóa
  v_cls := public.kiem_khoa_dang_hoat_dong(t."classId", t."startsAt", t."endsAt");

  SELECT u.id INTO v_teacher_uid
  FROM public.ho_so_giao_vien tp
  JOIN public.nguoi_dung u ON u.id = tp."userId"
  WHERE tp.id = t."teacherId" AND u."isActive";
  IF v_teacher_uid IS NULL THEN
    PERFORM public.loi('Giáo viên không tồn tại hoặc đã khóa');
  END IF;

  -- Chặn nghỉ phép giáo viên
  IF EXISTS (
    SELECT 1 FROM public.lich_ranh_giao_vien a
    WHERE a."teacherId" = t."teacherId" AND a.type = 'LEAVE'
      AND a."startsAt" < t."endsAt" AND a."endsAt" > t."startsAt"
  ) THEN
    PERFORM public.loi('Giáo viên đã đăng ký nghỉ phép trong khung giờ này', '23505');
  END IF;

  -- Chặn trùng 4 chiều (Giáo viên, Lớp, Phòng học)
  SELECT id, "teacherId", "classId" INTO h
  FROM public.lich_ly_thuyet x
  WHERE x.id IS DISTINCT FROM p_id
    AND x.status <> 'CANCELLED'
    AND x."startsAt" < t."endsAt" AND x."endsAt" > t."startsAt"
    AND (
      x."teacherId" = t."teacherId"
      OR x."classId" = t."classId"
      OR (t.room IS NOT NULL AND x.room IS NOT NULL AND public.chuan_hoa_phong_lt(x.room) = public.chuan_hoa_phong_lt(t.room))
    )
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format(
      '%s đã có buổi lý thuyết #%s trùng khung giờ',
      CASE WHEN h."teacherId" = t."teacherId" THEN 'Giáo viên' WHEN h."classId" = t."classId" THEN 'Lớp' ELSE 'Phòng học' END,
      h.id
    ), '23505');
  END IF;

  SELECT l.id, l."teacherId" INTO h
  FROM public.lich_thuc_hanh l
  JOIN public.ghi_danh e ON e.id = l."enrollmentId"
  WHERE l.status <> 'CANCELLED'
    AND l."startsAt" < t."endsAt" AND l."endsAt" > t."startsAt"
    AND (l."teacherId" = t."teacherId" OR e."classId" = t."classId")
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format(
      '%s đã có lịch thực hành #%s trùng khung giờ',
      CASE WHEN h."teacherId" = t."teacherId" THEN 'Giáo viên' ELSE 'Học viên trong lớp' END,
      h.id
    ), '23505');
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.lich_ly_thuyet ("classId", "teacherId", "startsAt", "endsAt", room, "meetingUrl", content, "createdById")
      VALUES (t."classId", t."teacherId", t."startsAt", t."endsAt", t.room, t."meetingUrl", t.content, me)
      RETURNING * INTO t;
    PERFORM public.ghi_nhat_ky('CREATE_THEORY_SCHEDULE', 'TheorySchedule', t.id::text, p);

    v_slot_text := public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt");
    PERFORM public.gui_thong_bao_he_thong(
      me, v_teacher_uid,
      format('Lịch dạy Lý thuyết mới — %s', v_cls.code),
      format('Admin đã xếp buổi dạy Lý thuyết cho lớp %s (%s) vào %s tại %s.',
        v_cls.code, v_cls.name, v_slot_text, coalesce(t.room, t."meetingUrl", 'Phòng học'))
    );
    FOR v_stu_uid IN
      SELECT DISTINCT hv."userId"
      FROM public.ghi_danh e
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      WHERE e."classId" = t."classId" AND e.status = 'STUDYING' AND public.ho_so_da_kich_hoat(e."registrationId")
    LOOP
      PERFORM public.gui_thong_bao_he_thong(
        me, v_stu_uid,
        format('Lịch học Lý thuyết mới — %s', v_cls.code),
        format('Lớp %s có buổi học Lý thuyết vào %s tại %s.',
          v_cls.code, v_slot_text, coalesce(t.room, t."meetingUrl", 'Phòng học'))
      );
    END LOOP;

    RETURN public.json_buoi_ly_thuyet(t) || jsonb_build_object('teacherBusyWarnings', public.giao_vien_ban(t."teacherId", t."startsAt", t."endsAt"));
  END IF;

  UPDATE public.lich_ly_thuyet
  SET "teacherId" = t."teacherId", "startsAt" = t."startsAt", "endsAt" = t."endsAt",
      room = t.room, "meetingUrl" = t."meetingUrl", content = t.content, "updatedAt" = now()
  WHERE id = p_id RETURNING * INTO t;
  PERFORM public.ghi_nhat_ky('UPDATE_THEORY_SCHEDULE', 'TheorySchedule', p_id::text, p);
  RETURN public.json_buoi_ly_thuyet(t);
END
$$;

-- 2. RPC kiểm tra thời gian thực cho Lịch Lý thuyết nhiều thứ trong tuần
CREATE OR REPLACE FUNCTION public.lt_kiem_tra_tuan(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_class_id integer := (p->>'classId')::integer;
  v_cls public.lop_hoc;
  v_slots jsonb := coalesce(p->'slots', '[]'::jsonb);
  v_date_errors jsonb := '[]'::jsonb;
  v_class_conflicts jsonb := '[]'::jsonb;
  v_rooms jsonb := '[]'::jsonb;
  v_avail_rooms jsonb := '[]'::jsonb;
  v_teachers jsonb := '[]'::jsonb;
  v_avail_teachers jsonb := '[]'::jsonb;
  v_slot record;
  v_room_name text;
  v_gv record;
  v_busy_labels jsonb;
  v_warn_labels jsonb;
  v_s timestamp without time zone;
  v_e timestamp without time zone;
  v_d1 date;
  v_d2 date;
  v_label text;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');

  SELECT * INTO v_cls FROM public.lop_hoc WHERE id = v_class_id;
  IF v_cls.id IS NULL THEN
    PERFORM public.loi('Khóa học không tồn tại', 'P0002');
  END IF;

  IF v_cls.status NOT IN ('OPEN', 'IN_PROGRESS') THEN
    v_date_errors := v_date_errors || jsonb_build_array(format('Khóa %s hiện không ở trạng thái hoạt động.', v_cls.code));
  END IF;

  -- Kiểm tra ngày nằm trong khóa & xung đột lớp/học viên cho từng ngày
  FOR v_slot IN
    SELECT
      coalesce(x->>'label', '') AS label,
      (x->>'startsAt')::timestamptz AT TIME ZONE 'UTC' AS starts_at,
      (x->>'endsAt')::timestamptz AT TIME ZONE 'UTC' AS ends_at
    FROM jsonb_array_elements(v_slots) x
  LOOP
    v_s := v_slot.starts_at;
    v_e := v_slot.ends_at;
    v_label := coalesce(nullif(v_slot.label, ''), to_char((v_s AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM'));

    IF v_s IS NULL OR v_e IS NULL OR v_e <= v_s THEN
      v_date_errors := v_date_errors || jsonb_build_array(format('%s: Giờ kết thúc phải sau giờ bắt đầu.', v_label));
      CONTINUE;
    END IF;

    v_d1 := ((v_s AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    v_d2 := ((v_e AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;

    IF v_cls."startDate" IS NOT NULL AND v_d1 < v_cls."startDate" THEN
      v_date_errors := v_date_errors || jsonb_build_array(format('%s: sớm hơn ngày khai giảng khóa %s (%s).', v_label, v_cls.code, to_char(v_cls."startDate", 'DD/MM/YYYY')));
    END IF;
    IF v_cls."endDate" IS NOT NULL AND v_d2 > v_cls."endDate" THEN
      v_date_errors := v_date_errors || jsonb_build_array(format('%s: vượt quá ngày kết thúc khóa %s (%s).', v_label, v_cls.code, to_char(v_cls."endDate", 'DD/MM/YYYY')));
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.lich_ly_thuyet x
      WHERE x.status <> 'CANCELLED' AND x."classId" = v_class_id AND x."startsAt" < v_e AND x."endsAt" > v_s
    ) THEN
      v_class_conflicts := v_class_conflicts || jsonb_build_array(format('Lớp %s đã có buổi lý thuyết vào %s', v_cls.code, v_label));
    ELSIF EXISTS (
      SELECT 1 FROM public.lich_thuc_hanh l JOIN public.ghi_danh e ON e.id = l."enrollmentId"
      WHERE l.status <> 'CANCELLED' AND e."classId" = v_class_id AND l."startsAt" < v_e AND l."endsAt" > v_s
    ) THEN
      v_class_conflicts := v_class_conflicts || jsonb_build_array(format('Học viên lớp %s đã có lịch thực hành/DAT vào %s', v_cls.code, v_label));
    END IF;
  END LOOP;

  -- Kiểm tra từng phòng học cố định
  FOR v_room_name IN SELECT unnest(ARRAY['Phòng LT-101', 'Phòng LT-102', 'Phòng Online Zoom 01']) LOOP
    SELECT coalesce(jsonb_agg(format('Bận vào %s', coalesce(nullif(x->>'label', ''), to_char((((x->>'startsAt')::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')), 'DD/MM')))), '[]'::jsonb)
    INTO v_busy_labels
    FROM jsonb_array_elements(v_slots) x
    WHERE EXISTS (
      SELECT 1 FROM public.lich_ly_thuyet lt
      WHERE lt.status <> 'CANCELLED'
        AND public.chuan_hoa_phong_lt(lt.room) = public.chuan_hoa_phong_lt(v_room_name)
        AND lt."startsAt" < ((x->>'endsAt')::timestamptz AT TIME ZONE 'UTC')
        AND lt."endsAt" > ((x->>'startsAt')::timestamptz AT TIME ZONE 'UTC')
    );

    v_rooms := v_rooms || jsonb_build_array(jsonb_build_object(
      'room', v_room_name,
      'available', (jsonb_array_length(v_busy_labels) = 0),
      'busyLabels', v_busy_labels
    ));
    IF jsonb_array_length(v_busy_labels) = 0 THEN
      v_avail_rooms := v_avail_rooms || jsonb_build_array(v_room_name);
    END IF;
  END LOOP;

  -- Kiểm tra từng giáo viên đang hoạt động
  FOR v_gv IN
    SELECT tp.id, u.name
    FROM public.ho_so_giao_vien tp
    JOIN public.nguoi_dung u ON u.id = tp."userId"
    WHERE u.role = 'TEACHER' AND u."isActive" = true
    ORDER BY tp.id
  LOOP
    SELECT coalesce(jsonb_agg(format('Bận vào %s', coalesce(nullif(x->>'label', ''), to_char((((x->>'startsAt')::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')), 'DD/MM')))), '[]'::jsonb)
    INTO v_busy_labels
    FROM jsonb_array_elements(v_slots) x
    WHERE EXISTS (
      SELECT 1 FROM public.lich_ly_thuyet lt
      WHERE lt.status <> 'CANCELLED' AND lt."teacherId" = v_gv.id
        AND lt."startsAt" < ((x->>'endsAt')::timestamptz AT TIME ZONE 'UTC')
        AND lt."endsAt" > ((x->>'startsAt')::timestamptz AT TIME ZONE 'UTC')
    ) OR EXISTS (
      SELECT 1 FROM public.lich_thuc_hanh l
      WHERE l.status <> 'CANCELLED' AND l."teacherId" = v_gv.id
        AND l."startsAt" < ((x->>'endsAt')::timestamptz AT TIME ZONE 'UTC')
        AND l."endsAt" > ((x->>'startsAt')::timestamptz AT TIME ZONE 'UTC')
    ) OR EXISTS (
      SELECT 1 FROM public.lich_ranh_giao_vien a
      WHERE a."teacherId" = v_gv.id AND a.type = 'LEAVE'
        AND a."startsAt" < ((x->>'endsAt')::timestamptz AT TIME ZONE 'UTC')
        AND a."endsAt" > ((x->>'startsAt')::timestamptz AT TIME ZONE 'UTC')
    );

    SELECT coalesce(jsonb_agg(format('Báo bận vào %s', coalesce(nullif(x->>'label', ''), to_char((((x->>'startsAt')::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')), 'DD/MM')))), '[]'::jsonb)
    INTO v_warn_labels
    FROM jsonb_array_elements(v_slots) x
    WHERE EXISTS (
      SELECT 1 FROM public.lich_ranh_giao_vien a
      WHERE a."teacherId" = v_gv.id AND a.type = 'BUSY'
        AND a."startsAt" < ((x->>'endsAt')::timestamptz AT TIME ZONE 'UTC')
        AND a."endsAt" > ((x->>'startsAt')::timestamptz AT TIME ZONE 'UTC')
    );

    v_teachers := v_teachers || jsonb_build_array(jsonb_build_object(
      'id', v_gv.id,
      'name', v_gv.name,
      'available', (jsonb_array_length(v_busy_labels) = 0),
      'busyLabels', v_busy_labels,
      'warningLabels', v_warn_labels
    ));
    IF jsonb_array_length(v_busy_labels) = 0 THEN
      v_avail_teachers := v_avail_teachers || jsonb_build_array(jsonb_build_object('id', v_gv.id, 'name', v_gv.name));
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'course', jsonb_build_object(
      'id', v_cls.id, 'code', v_cls.code, 'name', v_cls.name, 'status', v_cls.status,
      'startDate', v_cls."startDate"::text, 'endDate', v_cls."endDate"::text
    ),
    'dateErrors', v_date_errors,
    'classConflicts', v_class_conflicts,
    'rooms', v_rooms,
    'availableRooms', v_avail_rooms,
    'teachers', v_teachers,
    'availableTeachers', v_avail_teachers,
    'canSave', (
      jsonb_array_length(v_slots) > 0
      AND jsonb_array_length(v_date_errors) = 0
      AND jsonb_array_length(v_class_conflicts) = 0
      AND jsonb_array_length(v_avail_rooms) > 0
      AND jsonb_array_length(v_avail_teachers) > 0
    )
  );
END
$$;

-- 3. RPC tạo hàng loạt Lịch Lý thuyết theo tuần (1 transaction an toàn + thông báo GV & HV)
CREATE OR REPLACE FUNCTION public.lt_luu_hang_loat(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  v_class_id int := (p->>'classId')::int;
  v_teacher_id int := (p->>'teacherId')::int;
  v_room text := nullif(btrim(coalesce(p->>'room', '')), '');
  v_url text := nullif(btrim(coalesce(p->>'meetingUrl', '')), '');
  v_content text := nullif(btrim(coalesce(p->>'content', '')), '');
  v_slots jsonb := coalesce(p->'slots', '[]'::jsonb);
  v_cls public.lop_hoc;
  v_teacher_uid int;
  v_teacher_name text;
  v_slot record;
  v_s timestamp without time zone;
  v_e timestamp without time zone;
  v_h record;
  v_created public.lich_ly_thuyet;
  v_ids jsonb := '[]'::jsonb;
  v_labels text[] := ARRAY[]::text[];
  v_stu_uid int;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));

  IF jsonb_array_length(v_slots) = 0 OR jsonb_array_length(v_slots) > 7 THEN
    PERFORM public.loi('Vui lòng chọn từ 1 đến 7 buổi trong tuần');
  END IF;
  IF v_room IS NULL AND v_url IS NULL THEN
    PERFORM public.loi('Vui lòng chọn phòng học trống hoặc nhập link học online');
  END IF;
  IF v_url IS NOT NULL AND v_url !~ '^https://[^ ]+$' THEN
    PERFORM public.loi('Link học online phải bắt đầu bằng https://');
  END IF;

  SELECT u.id, u.name INTO v_teacher_uid, v_teacher_name
  FROM public.ho_so_giao_vien tp
  JOIN public.nguoi_dung u ON u.id = tp."userId"
  WHERE tp.id = v_teacher_id AND u."isActive" = true;
  IF v_teacher_uid IS NULL THEN
    PERFORM public.loi('Giáo viên không tồn tại hoặc đã khóa');
  END IF;

  -- Kiểm tra toàn bộ các buổi trước khi insert (atomic: lỗi 1 buổi -> rollback hết)
  FOR v_slot IN
    SELECT
      (x->>'startsAt')::timestamptz AT TIME ZONE 'UTC' AS starts_at,
      (x->>'endsAt')::timestamptz AT TIME ZONE 'UTC' AS ends_at
    FROM jsonb_array_elements(v_slots) x
    ORDER BY (x->>'startsAt')::timestamptz ASC
  LOOP
    v_s := v_slot.starts_at;
    v_e := v_slot.ends_at;
    IF v_s IS NULL OR v_e IS NULL OR v_e <= v_s THEN
      PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu');
    END IF;

    v_cls := public.kiem_khoa_dang_hoat_dong(v_class_id, v_s, v_e);

    IF EXISTS (
      SELECT 1 FROM public.lich_ranh_giao_vien a
      WHERE a."teacherId" = v_teacher_id AND a.type = 'LEAVE' AND a."startsAt" < v_e AND a."endsAt" > v_s
    ) THEN
      PERFORM public.loi(format('Giáo viên %s đang nghỉ phép vào %s', v_teacher_name, public.dinh_dang_khung_gio_vn(v_s, v_e)), '23505');
    END IF;

    SELECT id, "teacherId", "classId" INTO v_h
    FROM public.lich_ly_thuyet x
    WHERE x.status <> 'CANCELLED' AND x."startsAt" < v_e AND x."endsAt" > v_s
      AND (
        x."teacherId" = v_teacher_id
        OR x."classId" = v_class_id
        OR (v_room IS NOT NULL AND x.room IS NOT NULL AND public.chuan_hoa_phong_lt(x.room) = public.chuan_hoa_phong_lt(v_room))
      )
    LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi(format(
        '%s đã bị trùng lịch lý thuyết #%s vào %s',
        CASE WHEN v_h."teacherId" = v_teacher_id THEN 'Giáo viên' WHEN v_h."classId" = v_class_id THEN 'Lớp ' || v_cls.code ELSE 'Phòng ' || coalesce(v_room, '') END,
        v_h.id,
        public.dinh_dang_khung_gio_vn(v_s, v_e)
      ), '23505');
    END IF;

    SELECT l.id, l."teacherId" INTO v_h
    FROM public.lich_thuc_hanh l
    JOIN public.ghi_danh e ON e.id = l."enrollmentId"
    WHERE l.status <> 'CANCELLED' AND l."startsAt" < v_e AND l."endsAt" > v_s
      AND (l."teacherId" = v_teacher_id OR e."classId" = v_class_id)
    LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi(format(
        '%s đã bị trùng lịch thực hành #%s vào %s',
        CASE WHEN v_h."teacherId" = v_teacher_id THEN 'Giáo viên' ELSE 'Học viên lớp ' || v_cls.code END,
        v_h.id,
        public.dinh_dang_khung_gio_vn(v_s, v_e)
      ), '23505');
    END IF;

    INSERT INTO public.lich_ly_thuyet ("classId", "teacherId", "startsAt", "endsAt", room, "meetingUrl", content, "createdById")
    VALUES (
      v_class_id, v_teacher_id, v_s, v_e, v_room,
      CASE WHEN public.chuan_hoa_phong_lt(v_room) = 'phòng online zoom 01' AND v_url IS NULL THEN 'https://zoom.us/j/minhhuy-lt01' ELSE v_url END,
      coalesce(v_content, format('Lý thuyết %s', v_cls.code)),
      me
    )
    RETURNING * INTO v_created;

    v_ids := v_ids || jsonb_build_array(v_created.id);
    v_labels := array_append(v_labels, public.dinh_dang_khung_gio_vn(v_s, v_e));
  END LOOP;

  PERFORM public.ghi_nhat_ky('BATCH_CREATE_THEORY_SCHEDULES', 'Class', v_class_id::text,
    jsonb_build_object('createdIds', v_ids, 'teacherId', v_teacher_id, 'room', v_room, 'count', jsonb_array_length(v_ids)));

  -- Gửi thông báo cho Giáo viên
  PERFORM public.gui_thong_bao_he_thong(
    me, v_teacher_uid,
    format('Lịch dạy Lý thuyết mới (%s buổi) — %s', array_length(v_labels, 1), v_cls.code),
    format('Admin đã xếp %s buổi dạy Lý thuyết lớp %s (%s) tại %s: %s.',
      array_length(v_labels, 1), v_cls.code, v_cls.name, coalesce(v_room, v_url, 'Phòng học'), array_to_string(v_labels, '; '))
  );

  -- Gửi thông báo cho toàn bộ Học viên đã kích hoạt của lớp
  FOR v_stu_uid IN
    SELECT DISTINCT hv."userId"
    FROM public.ghi_danh e
    JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
    WHERE e."classId" = v_class_id AND e.status = 'STUDYING' AND public.ho_so_da_kich_hoat(e."registrationId")
  LOOP
    PERFORM public.gui_thong_bao_he_thong(
      me, v_stu_uid,
      format('Lịch học Lý thuyết mới (%s buổi) — %s', array_length(v_labels, 1), v_cls.code),
      format('Lớp %s đã có %s buổi học Lý thuyết cố định cùng GV %s tại %s: %s.',
        v_cls.code, array_length(v_labels, 1), v_teacher_name, coalesce(v_room, v_url, 'Phòng học'), array_to_string(v_labels, '; '))
    );
  END LOOP;

  RETURN jsonb_build_object('createdCount', jsonb_array_length(v_ids), 'ids', v_ids, 'slots', to_jsonb(v_labels));
END
$$;

-- 4. Nâng cấp kiem_lich_thuc_hanh: bắt buộc khóa đang hoạt động + BR-27 + ngày trong khóa + trùng 4 chiều
CREATE OR REPLACE FUNCTION public.kiem_lich_thuc_hanh(l public.lich_thuc_hanh)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  h record;
  v_enr public.ghi_danh;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));
  IF l."startsAt" IS NULL OR l."endsAt" IS NULL OR l."endsAt" <= l."startsAt" THEN
    PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu');
  END IF;

  SELECT * INTO v_enr FROM public.ghi_danh WHERE id = l."enrollmentId";
  IF v_enr.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ ghi danh học viên', 'P0002');
  END IF;
  IF v_enr.status <> 'STUDYING' THEN
    PERFORM public.loi('Học viên không còn ở trạng thái đang học');
  END IF;
  IF NOT public.ho_so_da_kich_hoat(v_enr."registrationId") THEN
    PERFORM public.loi('Học viên chưa hoàn tất đóng học phí (BR-27), không thể xếp lịch');
  END IF;

  -- Bắt buộc khóa học của học viên đang hoạt động & ngày nằm trong khóa
  PERFORM public.kiem_khoa_dang_hoat_dong(v_enr."classId", l."startsAt", l."endsAt");

  -- Chặn nghỉ phép giáo viên
  IF EXISTS (
    SELECT 1 FROM public.lich_ranh_giao_vien a
    WHERE a."teacherId" = l."teacherId" AND a.type = 'LEAVE'
      AND a."startsAt" < l."endsAt" AND a."endsAt" > l."startsAt"
  ) THEN
    PERFORM public.loi('Giáo viên đã đăng ký nghỉ phép trong khung giờ này', '23505');
  END IF;

  IF l."vehicleId" IS NOT NULL THEN
    SELECT v."isActive" AS active, (v."licenseClassCode" = c."licenseClassCode" AND v.transmission = c.transmission) AS hop
    INTO h
    FROM public.xe_tap_lai v,
         public.ghi_danh e
         JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
         JOIN public.khoa_hoc c ON c.id = r."courseId"
    WHERE v.id = l."vehicleId" AND e.id = l."enrollmentId";
    IF NOT coalesce(h.active, false) THEN
      PERFORM public.loi('Xe không tồn tại hoặc đã ngừng sử dụng');
    END IF;
    IF NOT h.hop THEN
      PERFORM public.loi('Xe không đúng hạng hoặc loại hộp số của học viên');
    END IF;
  END IF;

  SELECT id, "teacherId", "vehicleId" INTO h
  FROM public.lich_thuc_hanh x
  WHERE x.id IS DISTINCT FROM l.id AND x.status <> 'CANCELLED'
    AND x."startsAt" < l."endsAt" AND x."endsAt" > l."startsAt"
    AND (
      x."teacherId" = l."teacherId"
      OR (l."vehicleId" IS NOT NULL AND x."vehicleId" = l."vehicleId")
      OR x."enrollmentId" = l."enrollmentId"
    )
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format(
      '%s đã có lịch #%s trùng khung giờ',
      CASE WHEN h."teacherId" = l."teacherId" THEN 'Giáo viên' WHEN l."vehicleId" IS NOT NULL AND h."vehicleId" = l."vehicleId" THEN 'Xe tập lái' ELSE 'Học viên' END,
      h.id
    ), '23505');
  END IF;

  SELECT t.id, t."teacherId" INTO h
  FROM public.lich_ly_thuyet t
  WHERE t.status <> 'CANCELLED'
    AND t."startsAt" < l."endsAt" AND t."endsAt" > l."startsAt"
    AND (t."teacherId" = l."teacherId" OR t."classId" = v_enr."classId")
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi(format(
      '%s đã có buổi lý thuyết #%s trùng khung giờ',
      CASE WHEN h."teacherId" = l."teacherId" THEN 'Giáo viên' ELSE 'Lớp của học viên' END,
      h.id
    ), '23505');
  END IF;
END
$$;

-- 5. Nâng cấp th_luu: hỗ trợ chọn teacherId (hoặc mặc định GV phụ trách), tự gắn is_night_session & gửi thông báo
CREATE OR REPLACE FUNCTION public.th_luu(p_id integer, p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  l public.lich_thuc_hanh;
  huy boolean := coalesce(p->>'status' = 'CANCELLED', false);
  doi boolean := p ?| array['vehicleId', 'startsAt', 'endsAt', 'teacherId'];
  v_teacher_uid int;
  v_student_uid int;
  v_student_name text;
  v_plate text;
  v_slot_text text;
BEGIN
  IF length(p->>'content') > 1000 THEN PERFORM public.loi('Nội dung quá dài'); END IF;

  IF p_id IS NULL THEN
    l."enrollmentId" := (p->>'enrollmentId')::int;
    IF nullif(btrim(coalesce(p->>'teacherId', '')), '') IS NOT NULL THEN
      l."teacherId" := (p->>'teacherId')::int;
    ELSE
      SELECT "teacherId" INTO l."teacherId"
      FROM public.phan_cong_giao_vien
      WHERE "enrollmentId" = l."enrollmentId" AND "endedAt" IS NULL
      LIMIT 1;
    END IF;
    IF l."teacherId" IS NULL THEN
      PERFORM public.loi('Vui lòng chọn giáo viên phụ trách hoặc phân công giáo viên cho học viên trước');
    END IF;
    l."vehicleId" := nullif(btrim(coalesce(p->>'vehicleId', '')), '')::int;
    IF l."vehicleId" IS NULL THEN
      PERFORM public.loi('Vui lòng chọn xe tập lái rảnh đúng hạng cho buổi học');
    END IF;
    l."startsAt" := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
    l."endsAt" := (p->>'endsAt')::timestamptz AT TIME ZONE 'UTC';
    l.content := nullif(btrim(coalesce(p->>'content', '')), '');
    l.is_night_session := public.la_buoi_chay_dem(l."startsAt", l."endsAt", l.content, p->>'sessionType');

    PERFORM public.kiem_lich_thuc_hanh(l);

    INSERT INTO public.lich_thuc_hanh (
      "enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, is_night_session, "createdById"
    )
    VALUES (
      l."enrollmentId", l."teacherId", l."vehicleId", l."startsAt", l."endsAt", l.content, l.is_night_session, me
    )
    RETURNING * INTO l;

    PERFORM public.ghi_nhat_ky('CREATE_PRACTICE_SCHEDULE', 'PracticeSchedule', l.id::text, p);

    SELECT gv."userId" INTO v_teacher_uid FROM public.ho_so_giao_vien gv WHERE gv.id = l."teacherId";
    SELECT hv."userId", u.name INTO v_student_uid, v_student_name
    FROM public.ghi_danh e JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId" JOIN public.nguoi_dung u ON u.id = hv."userId"
    WHERE e.id = l."enrollmentId";
    SELECT plate INTO v_plate FROM public.xe_tap_lai WHERE id = l."vehicleId";
    v_slot_text := public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt");

    IF v_teacher_uid IS NOT NULL THEN
      PERFORM public.gui_thong_bao_he_thong(
        me, v_teacher_uid,
        format('Lịch dạy mới%s — %s', CASE WHEN l.is_night_session THEN ' (Chạy đêm DAT)' ELSE '' END, coalesce(v_student_name, 'Học viên')),
        format('Admin đã xếp lịch %s cùng học viên %s vào %s, xe %s.',
          coalesce(l.content, 'Thực hành'), coalesce(v_student_name, ''), v_slot_text, coalesce(v_plate, 'chưa gán'))
      );
    END IF;
    IF v_student_uid IS NOT NULL THEN
      PERFORM public.gui_thong_bao_he_thong(
        me, v_student_uid,
        format('Lịch học mới%s', CASE WHEN l.is_night_session THEN ' — Chạy đêm DAT' ELSE '' END),
        format('Admin đã xếp lịch %s vào %s, xe %s.',
          coalesce(l.content, 'Thực hành'), v_slot_text, coalesce(v_plate, 'chưa gán'))
      );
    END IF;

    RETURN public.json_lich_thuc_hanh(l) || jsonb_build_object('teacherBusyWarnings', public.giao_vien_ban(l."teacherId", l."startsAt", l."endsAt"));
  END IF;

  SELECT * INTO l FROM public.lich_thuc_hanh WHERE id = p_id FOR UPDATE;
  IF l.id IS NULL THEN PERFORM public.loi('Không có lịch này', 'P0002'); END IF;
  IF EXISTS (SELECT 1 FROM public.buoi_thuc_hanh WHERE "scheduleId" = p_id) THEN
    PERFORM public.loi('Buổi học đã ghi nhận, không thể sửa hoặc hủy', '23505');
  END IF;
  IF p ? 'vehicleId' THEN l."vehicleId" := (p->>'vehicleId')::int; END IF;
  IF p ? 'teacherId' THEN l."teacherId" := (p->>'teacherId')::int; END IF;
  l."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', l."startsAt");
  l."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', l."endsAt");
  IF p ? 'content' THEN l.content := p->>'content'; END IF;
  l.is_night_session := public.la_buoi_chay_dem(l."startsAt", l."endsAt", l.content, p->>'sessionType');

  IF huy THEN
    l.status := 'CANCELLED';
  ELSIF doi THEN
    PERFORM public.kiem_lich_thuc_hanh(l);
    l.status := 'SCHEDULED';
    l."confirmedAt" := NULL;
  END IF;

  UPDATE public.lich_thuc_hanh
  SET "teacherId" = l."teacherId", "vehicleId" = l."vehicleId", "startsAt" = l."startsAt", "endsAt" = l."endsAt",
      content = l.content, is_night_session = l.is_night_session, status = l.status, "confirmedAt" = l."confirmedAt", "updatedAt" = now()
  WHERE id = p_id RETURNING * INTO l;

  PERFORM public.ghi_nhat_ky(CASE WHEN huy THEN 'CANCEL_PRACTICE_SCHEDULE' ELSE 'UPDATE_PRACTICE_SCHEDULE' END, 'PracticeSchedule', p_id::text, p);
  RETURN public.json_lich_thuc_hanh(l);
END
$$;

-- 6. RPC kiểm tra khả dụng thời gian thực cho Sa hình & Chạy DAT (xe rảnh đúng hạng, GV rảnh, xung đột HV, Chạy đêm)
CREATE OR REPLACE FUNCTION public.th_kiem_tra_kha_dung(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_enrollment_id int := (p->>'enrollmentId')::int;
  v_start timestamp := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
  v_end timestamp := (p->>'endsAt')::timestamptz AT TIME ZONE 'UTC';
  v_is_dat boolean := coalesce((p->>'isDat')::boolean, false);
  v_enr record;
  v_cls public.lop_hoc;
  v_assigned_tid int;
  v_block_reasons jsonb := '[]'::jsonb;
  v_student_conflicts jsonb := '[]'::jsonb;
  v_vehicles jsonb := '[]'::jsonb;
  v_avail_vehicles jsonb := '[]'::jsonb;
  v_teachers jsonb := '[]'::jsonb;
  v_avail_teachers jsonb := '[]'::jsonb;
  v_v record;
  v_gv record;
  v_busy_reason text;
  v_warn_reason text;
  v_d1 date;
  v_d2 date;
  v_night_sec int := 0;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');

  SELECT e.id, e."classId", e.status::text AS status, e."registrationId",
         k."licenseClassCode", k.transmission
  INTO v_enr
  FROM public.ghi_danh e
  JOIN public.ho_so_dang_ky r ON r.id = e."registrationId"
  JOIN public.khoa_hoc k ON k.id = r."courseId"
  WHERE e.id = v_enrollment_id;

  IF v_enr.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy học viên', 'P0002');
  END IF;

  IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
    v_block_reasons := v_block_reasons || jsonb_build_array('Giờ kết thúc phải sau giờ bắt đầu.');
  END IF;

  IF v_enr.status <> 'STUDYING' THEN
    v_block_reasons := v_block_reasons || jsonb_build_array('Học viên không ở trạng thái đang học.');
  END IF;
  IF NOT public.ho_so_da_kich_hoat(v_enr."registrationId") THEN
    v_block_reasons := v_block_reasons || jsonb_build_array('Học viên chưa hoàn tất đóng học phí (BR-27).');
  END IF;

  SELECT * INTO v_cls FROM public.lop_hoc WHERE id = v_enr."classId";
  IF v_cls.id IS NULL THEN
    v_block_reasons := v_block_reasons || jsonb_build_array('Học viên chưa được xếp vào khóa học nào.');
  ELSIF v_cls.status NOT IN ('OPEN', 'IN_PROGRESS') THEN
    v_block_reasons := v_block_reasons || jsonb_build_array(format('Khóa %s hiện không hoạt động (%s).', v_cls.code, v_cls.status));
  ELSIF v_start IS NOT NULL AND v_end IS NOT NULL THEN
    v_d1 := ((v_start AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    v_d2 := ((v_end AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    IF v_cls."startDate" IS NOT NULL AND v_d1 < v_cls."startDate" THEN
      v_block_reasons := v_block_reasons || jsonb_build_array(format('Ngày xếp lịch sớm hơn ngày khai giảng khóa %s (%s).', v_cls.code, to_char(v_cls."startDate", 'DD/MM/YYYY')));
    END IF;
    IF v_cls."endDate" IS NOT NULL AND v_d2 > v_cls."endDate" THEN
      v_block_reasons := v_block_reasons || jsonb_build_array(format('Ngày xếp lịch vượt quá ngày kết thúc khóa %s (%s).', v_cls.code, to_char(v_cls."endDate", 'DD/MM/YYYY')));
    END IF;
  END IF;

  IF v_start IS NOT NULL AND v_end IS NOT NULL AND v_end > v_start THEN
    -- Trùng lịch học viên
    SELECT coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_student_conflicts
    FROM (
      SELECT format('Học viên đã có lịch #%s (%s)', x.id, public.dinh_dang_khung_gio_vn(x."startsAt", x."endsAt")) AS msg
      FROM public.lich_thuc_hanh x
      WHERE x.status <> 'CANCELLED' AND x."enrollmentId" = v_enrollment_id AND x."startsAt" < v_end AND x."endsAt" > v_start
      UNION ALL
      SELECT format('Lớp của học viên có buổi Lý thuyết #%s (%s)', t.id, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt")) AS msg
      FROM public.lich_ly_thuyet t
      WHERE t.status <> 'CANCELLED' AND v_enr."classId" IS NOT NULL AND t."classId" = v_enr."classId"
        AND t."startsAt" < v_end AND t."endsAt" > v_start
    ) sub;

    -- Xe tập lái khớp đúng hạng & hộp số
    FOR v_v IN
      SELECT v.id, v.plate, v."licenseClassCode", v.transmission
      FROM public.xe_tap_lai v
      WHERE v."isActive" = true
        AND v."licenseClassCode" = v_enr."licenseClassCode"
        AND v.transmission = v_enr.transmission
      ORDER BY v.plate
    LOOP
      SELECT format('Bận lịch #%s (%s)', x.id, public.dinh_dang_khung_gio_vn(x."startsAt", x."endsAt"))
      INTO v_busy_reason
      FROM public.lich_thuc_hanh x
      WHERE x.status <> 'CANCELLED' AND x."vehicleId" = v_v.id AND x."startsAt" < v_end AND x."endsAt" > v_start
      LIMIT 1;

      v_vehicles := v_vehicles || jsonb_build_array(jsonb_build_object(
        'id', v_v.id, 'plate', v_v.plate, 'licenseClassCode', v_v."licenseClassCode", 'transmission', v_v.transmission,
        'available', (v_busy_reason IS NULL), 'busyReason', v_busy_reason
      ));
      IF v_busy_reason IS NULL THEN
        v_avail_vehicles := v_avail_vehicles || jsonb_build_array(jsonb_build_object(
          'id', v_v.id, 'plate', v_v.plate, 'licenseClassCode', v_v."licenseClassCode", 'transmission', v_v.transmission
        ));
      END IF;
    END LOOP;

    SELECT "teacherId" INTO v_assigned_tid
    FROM public.phan_cong_giao_vien
    WHERE "enrollmentId" = v_enrollment_id AND "endedAt" IS NULL
    LIMIT 1;

    -- Giáo viên đang hoạt động (ưu tiên GV phụ trách lên đầu)
    FOR v_gv IN
      SELECT tp.id, u.name, (tp.id = v_assigned_tid) AS is_assigned
      FROM public.ho_so_giao_vien tp
      JOIN public.nguoi_dung u ON u.id = tp."userId"
      WHERE u.role = 'TEACHER' AND u."isActive" = true
      ORDER BY (tp.id = v_assigned_tid) DESC, tp.id ASC
    LOOP
      v_busy_reason := NULL;
      v_warn_reason := NULL;

      SELECT format('Trùng lịch dạy #%s', x.id) INTO v_busy_reason
      FROM public.lich_thuc_hanh x
      WHERE x.status <> 'CANCELLED' AND x."teacherId" = v_gv.id AND x."startsAt" < v_end AND x."endsAt" > v_start
      LIMIT 1;

      IF v_busy_reason IS NULL THEN
        SELECT format('Trùng lịch lý thuyết #%s', t.id) INTO v_busy_reason
        FROM public.lich_ly_thuyet t
        WHERE t.status <> 'CANCELLED' AND t."teacherId" = v_gv.id AND t."startsAt" < v_end AND t."endsAt" > v_start
        LIMIT 1;
      END IF;

      IF v_busy_reason IS NULL THEN
        SELECT 'Đang nghỉ phép' INTO v_busy_reason
        FROM public.lich_ranh_giao_vien a
        WHERE a."teacherId" = v_gv.id AND a.type = 'LEAVE' AND a."startsAt" < v_end AND a."endsAt" > v_start
        LIMIT 1;
      END IF;

      SELECT 'Có báo bận khung giờ này' INTO v_warn_reason
      FROM public.lich_ranh_giao_vien a
      WHERE a."teacherId" = v_gv.id AND a.type = 'BUSY' AND a."startsAt" < v_end AND a."endsAt" > v_start
      LIMIT 1;

      v_teachers := v_teachers || jsonb_build_array(jsonb_build_object(
        'id', v_gv.id, 'name', v_gv.name, 'isAssigned', coalesce(v_gv.is_assigned, false),
        'available', (v_busy_reason IS NULL), 'busyReason', v_busy_reason, 'warningReason', v_warn_reason
      ));
      IF v_busy_reason IS NULL THEN
        v_avail_teachers := v_avail_teachers || jsonb_build_array(jsonb_build_object(
          'id', v_gv.id, 'name', v_gv.name, 'isAssigned', coalesce(v_gv.is_assigned, false)
        ));
      END IF;
    END LOOP;

    IF v_is_dat THEN
      v_night_sec := public.tinh_giay_chay_dem_vn(v_start, v_end);
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'licenseClassCode', v_enr."licenseClassCode",
    'transmission', v_enr.transmission,
    'assignedTeacherId', v_assigned_tid,
    'blockReasons', v_block_reasons,
    'studentConflicts', v_student_conflicts,
    'vehicles', v_vehicles,
    'availableVehicles', v_avail_vehicles,
    'teachers', v_teachers,
    'availableTeachers', v_avail_teachers,
    'isNightSession', (v_is_dat AND v_night_sec > 0),
    'nightMinutes', round(v_night_sec / 60.0),
    'canSave', (
      jsonb_array_length(v_block_reasons) = 0
      AND jsonb_array_length(v_student_conflicts) = 0
      AND jsonb_array_length(v_avail_vehicles) > 0
      AND jsonb_array_length(v_avail_teachers) > 0
    )
  );
END
$$;

-- 7. RPC kiểm tra điều kiện cho đơn Đăng ký tập thêm giờ sa hình (Học viên)
CREATE OR REPLACE FUNCTION public.tap_them_kiem_tra(p_id integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  b public.dang_ky_tap_them;
  v_res jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  SELECT * INTO b FROM public.dang_ky_tap_them WHERE id = p_id;
  IF b.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy đơn đăng ký tập thêm giờ sa hình', 'P0002');
  END IF;

  v_res := public.th_kiem_tra_kha_dung(jsonb_build_object(
    'enrollmentId', b."enrollmentId",
    'startsAt', public.iso(b."startsAt"),
    'endsAt', public.iso(b."endsAt"),
    'isDat', false
  ));

  RETURN v_res || jsonb_build_object('bookingId', b.id, 'hours', b.hours, 'amount', b.amount);
END
$$;

-- 8. Nâng cấp tap_them_duyet: bắt buộc chọn xe rảnh đúng hạng, khóa đang hoạt động, thông báo cả HV & GV
CREATE OR REPLACE FUNCTION public.tap_them_duyet(p_id integer, p_status text, p_vehicle integer, p_note text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  b public.dang_ky_tap_them;
  e public.ghi_danh;
  l public.lich_thuc_hanh;
  fee int;
  v_student_user_id int;
  v_student_name text;
  v_teacher_user_id int;
  v_plate text;
  v_time_label text;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('APPROVED', 'REJECTED') THEN
    PERFORM public.loi('Chỉ duyệt hoặc từ chối');
  END IF;
  SELECT * INTO b FROM public.dang_ky_tap_them WHERE id = p_id FOR UPDATE;
  IF b.id IS NULL THEN PERFORM public.loi('Không có đơn này', 'P0002'); END IF;
  IF b.status <> 'PENDING' THEN PERFORM public.loi('Đơn không còn ở trạng thái chờ duyệt', '23505'); END IF;

  SELECT * INTO e FROM public.ghi_danh WHERE id = b."enrollmentId";
  SELECT sp."userId", u.name INTO v_student_user_id, v_student_name
  FROM public.ho_so_hoc_vien sp JOIN public.nguoi_dung u ON u.id = sp."userId"
  WHERE sp.id = e."studentId";
  v_time_label := public.dinh_dang_khung_gio_vn(b."startsAt", b."endsAt");

  IF p_status = 'REJECTED' THEN
    IF nullif(btrim(coalesce(p_note, '')), '') IS NULL THEN
      PERFORM public.loi('Vui lòng chọn hoặc nhập lý do không duyệt');
    END IF;
    UPDATE public.dang_ky_tap_them
    SET status = 'REJECTED', "reviewedById" = me, "reviewedAt" = now(),
        "reviewNote" = btrim(p_note), "updatedAt" = now()
    WHERE id = p_id;
    PERFORM public.ghi_nhat_ky('REJECT_EXTRA_BOOKING', 'ExtraPracticeBooking', p_id::text, jsonb_build_object('note', btrim(p_note)));

    PERFORM public.gui_thong_bao_he_thong(
      me, v_student_user_id,
      'Đăng ký chạy thêm giờ sa hình không được duyệt',
      format('Yêu cầu tập thêm %s giờ sa hình (%sđ) khung giờ %s không được duyệt. Lý do: %s.',
        b.hours, to_char(b.amount, 'FM999,999,999'), v_time_label, btrim(p_note))
    );
    RETURN jsonb_build_object('id', p_id, 'status', p_status, 'teacherBusyWarnings', '[]'::jsonb);
  END IF;

  IF e.status <> 'STUDYING' THEN PERFORM public.loi('Học viên không còn ở trạng thái đang học'); END IF;
  l."enrollmentId" := e.id;
  SELECT "teacherId" INTO l."teacherId"
  FROM public.phan_cong_giao_vien WHERE "enrollmentId" = e.id AND "endedAt" IS NULL LIMIT 1;
  IF l."teacherId" IS NULL THEN PERFORM public.loi('Học viên chưa có giáo viên phụ trách'); END IF;
  l."vehicleId" := coalesce(p_vehicle, b."vehicleId");
  IF l."vehicleId" IS NULL THEN
    PERFORM public.loi('Vui lòng chọn xe tập lái rảnh đúng hạng trước khi duyệt');
  END IF;
  l."startsAt" := b."startsAt";
  l."endsAt" := b."endsAt";
  PERFORM public.kiem_lich_thuc_hanh(l);

  SELECT plate INTO v_plate FROM public.xe_tap_lai WHERE id = l."vehicleId";
  SELECT gv."userId" INTO v_teacher_user_id FROM public.ho_so_giao_vien gv WHERE gv.id = l."teacherId";

  INSERT INTO public.lich_thuc_hanh ("enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, is_night_session, "createdById")
  VALUES (e.id, l."teacherId", l."vehicleId", l."startsAt", l."endsAt", format('Sa hình — Tập thêm (%s giờ)', b.hours), false, me)
  RETURNING id INTO l.id;

  INSERT INTO public.phi_phat_sinh ("registrationId", type, amount, description, "createdById")
  VALUES (e."registrationId", 'EXTRA_PRACTICE', b.amount, format('Tập sa hình thêm %s giờ', b.hours), me)
  RETURNING id INTO fee;

  UPDATE public.dang_ky_tap_them
  SET status = 'APPROVED', "teacherId" = l."teacherId", "vehicleId" = l."vehicleId",
      "scheduleId" = l.id, "feeId" = fee, "reviewedById" = me, "reviewedAt" = now(),
      "reviewNote" = nullif(btrim(p_note), ''), "updatedAt" = now()
  WHERE id = p_id;

  PERFORM public.ghi_nhat_ky('APPROVE_EXTRA_BOOKING', 'ExtraPracticeBooking', p_id::text, jsonb_build_object('scheduleId', l.id, 'vehicleId', l."vehicleId", 'feeId', fee));

  PERFORM public.gui_thong_bao_he_thong(
    me, v_student_user_id,
    'Đăng ký chạy thêm giờ sa hình đã được duyệt',
    format('Yêu cầu tập thêm %s giờ sa hình (%sđ) khung giờ %s đã được duyệt (Xe %s) và cập nhật vào Lịch học.',
      b.hours, to_char(b.amount, 'FM999,999,999'), v_time_label, coalesce(v_plate, 'chưa gán'))
  );
  IF v_teacher_user_id IS NOT NULL THEN
    PERFORM public.gui_thong_bao_he_thong(
      me, v_teacher_user_id,
      format('Lịch dạy Sa hình mới — %s', coalesce(v_student_name, 'Học viên')),
      format('Admin đã duyệt đơn tập thêm %s giờ sa hình của học viên %s vào %s, xe %s.',
        b.hours, coalesce(v_student_name, ''), v_time_label, coalesce(v_plate, 'chưa gán'))
    );
  END IF;

  RETURN jsonb_build_object(
    'id', p_id, 'status', 'APPROVED', 'scheduleId', l.id, 'feeId', fee,
    'teacherBusyWarnings', public.giao_vien_ban(l."teacherId", b."startsAt", b."endsAt")
  );
END
$$;

GRANT EXECUTE ON FUNCTION public.lt_kiem_tra_tuan(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lt_luu_hang_loat(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.th_kiem_tra_kha_dung(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tap_them_kiem_tra(integer) TO authenticated;
