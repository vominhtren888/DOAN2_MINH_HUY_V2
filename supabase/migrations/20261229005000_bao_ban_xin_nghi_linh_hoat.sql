-- ============================================================================
-- Báo bận / Xin nghỉ linh hoạt cho Giáo viên (mọi thứ T2->CN, buổi cụ thể, bắt buộc lý do)
-- Admin xếp lịch tuần sau tự động tránh cả lịch Báo bận (BUSY) và Xin nghỉ (LEAVE)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.lich_ranh_luu(p_id integer, p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  tid int;
  a public.lich_ranh_giao_vien;
  v_start_vn timestamp without time zone;
  v_end_vn timestamp without time zone;
  v_dow int;
  v_day_label text;
  v_shift_label text;
  v_type_label text;
  v_teacher_name text;
  v_admin_id int;
  v_type_raw text;
BEGIN
  SELECT id INTO tid FROM public.ho_so_giao_vien WHERE "userId" = me;
  IF tid IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501');
  END IF;

  IF p_id IS NULL THEN
    a."teacherId" := tid;
  ELSE
    SELECT * INTO a FROM public.lich_ranh_giao_vien WHERE id = p_id AND "teacherId" = tid FOR UPDATE;
    IF a.id IS NULL THEN
      PERFORM public.loi('Không có quyền chỉnh sửa bản ghi này', '42501');
    END IF;
  END IF;

  v_type_raw := upper(btrim(coalesce(p->>'type', 'BUSY')));
  IF v_type_raw NOT IN ('BUSY', 'LEAVE') THEN
    PERFORM public.loi('Loại khai báo chỉ chấp nhận Báo bận (BUSY) hoặc Xin nghỉ (LEAVE).');
  END IF;
  a.type := v_type_raw::public."AvailabilityType";

  a."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', a."startsAt");
  a."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', a."endsAt");
  IF p ? 'note' THEN
    a.note := nullif(btrim(p->>'note'), '');
  END IF;

  IF a."startsAt" IS NULL OR a."endsAt" IS NULL THEN
    PERFORM public.loi('Vui lòng chọn đầy đủ ngày và buổi báo bận / xin nghỉ');
  END IF;
  IF a."endsAt" <= a."startsAt" THEN
    PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu');
  END IF;
  IF a.note IS NULL THEN
    PERFORM public.loi('Vui lòng nhập lý do báo bận hoặc xin nghỉ');
  END IF;
  IF length(a.note) > 500 THEN
    PERFORM public.loi('Lý do tối đa 500 ký tự');
  END IF;

  v_start_vn := (a."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_end_vn := (a."endsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  IF v_start_vn::date <> v_end_vn::date THEN
    PERFORM public.loi('Mỗi lần khai báo áp dụng cho một buổi hoặc cả ngày trong cùng một ngày');
  END IF;

  -- Chặn trùng khung giờ đã báo bận / xin nghỉ trước đó
  IF EXISTS (
    SELECT 1
    FROM public.lich_ranh_giao_vien x
    WHERE x."teacherId" = tid
      AND x.type IN ('BUSY', 'LEAVE')
      AND x.id IS DISTINCT FROM p_id
      AND x."startsAt" < a."endsAt"
      AND x."endsAt" > a."startsAt"
  ) THEN
    PERFORM public.loi('Bạn đã khai báo bận/xin nghỉ trùng buổi và ngày này rồi', '23505');
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.lich_ranh_giao_vien ("teacherId", type, "startsAt", "endsAt", note, "createdAt", "updatedAt")
    VALUES (tid, a.type, a."startsAt", a."endsAt", a.note, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC')
    RETURNING * INTO a;

    v_dow := extract(isodow FROM v_start_vn)::int;
    v_day_label := CASE v_dow
      WHEN 1 THEN 'Thứ 2'
      WHEN 2 THEN 'Thứ 3'
      WHEN 3 THEN 'Thứ 4'
      WHEN 4 THEN 'Thứ 5'
      WHEN 5 THEN 'Thứ 6'
      WHEN 6 THEN 'Thứ 7'
      ELSE 'Chủ nhật'
    END;
    v_shift_label := CASE
      WHEN extract(epoch FROM (v_end_vn - v_start_vn)) >= 8 * 3600 THEN 'Cả ngày'
      WHEN extract(hour FROM v_start_vn) < 12 THEN 'Buổi sáng'
      WHEN extract(hour FROM v_start_vn) < 17 THEN 'Buổi trưa'
      ELSE 'Buổi tối'
    END;
    v_type_label := CASE WHEN a.type = 'LEAVE' THEN 'xin nghỉ' ELSE 'báo bận' END;
    SELECT name INTO v_teacher_name FROM public.nguoi_dung WHERE id = me;

    FOR v_admin_id IN
      SELECT id FROM public.nguoi_dung WHERE role = 'ADMIN' AND "isActive" = true
    LOOP
      PERFORM public.gui_thong_bao_he_thong(
        me,
        v_admin_id,
        format('Giáo viên %s (%s %s)', v_type_label, v_day_label, to_char(v_start_vn, 'DD/MM')),
        format(
          'Giáo viên %s %s %s — %s ngày %s (%s). Lý do: %s',
          coalesce(v_teacher_name, 'Giáo viên'),
          v_type_label,
          v_shift_label,
          v_day_label,
          to_char(v_start_vn, 'DD/MM/YYYY'),
          public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt"),
          a.note
        )
      );
    END LOOP;
  ELSE
    UPDATE public.lich_ranh_giao_vien
      SET type = a.type,
          "startsAt" = a."startsAt",
          "endsAt" = a."endsAt",
          note = a.note,
          "updatedAt" = now() AT TIME ZONE 'UTC'
      WHERE id = p_id
      RETURNING * INTO a;
  END IF;

  RETURN public.json_lich_ranh(a);
END
$$;

-- Đồng bộ các RPC xếp lịch của Admin để chặn trùng cả BUSY (báo bận) và LEAVE (xin nghỉ)
DO $$
DECLARE
  v_def text;
  v_fn text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'lt_luu',
    'lt_kiem_tra_tuan',
    'lt_luu_hang_loat',
    'kiem_lich_thuc_hanh',
    'th_kiem_tra_kha_dung'
  ]
  LOOP
    SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = v_fn;

    v_def := replace(v_def, 'a.type = ''LEAVE''', 'a.type IN (''LEAVE'', ''BUSY'')');
    v_def := replace(v_def, '''Đang nghỉ phép''', '''Đã báo bận / xin nghỉ''');
    v_def := replace(v_def, '''Giáo viên đã đăng ký nghỉ phép trong khung giờ này''', '''Giáo viên đã báo bận hoặc xin nghỉ trong khung giờ này''');
    EXECUTE v_def;
  END LOOP;
END $$;
