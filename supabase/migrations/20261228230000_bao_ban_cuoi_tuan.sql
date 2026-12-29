-- Giáo viên chỉ được đăng ký báo bận (BUSY) vào Thứ 7 hoặc Chủ nhật hàng tuần (theo giờ Việt Nam)
-- Tự động gửi thông báo tới Admin khi giáo viên báo bận cuối tuần để Admin nắm lịch xếp lớp/xe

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
  IF v_type_raw <> 'BUSY' THEN
    PERFORM public.loi('Mục này chỉ dùng để báo bận cuối tuần (Thứ 7 / Chủ nhật). Để đăng ký lịch dạy, hãy dùng tab Đăng ký lịch dạy.');
  END IF;
  a.type := 'BUSY'::public."AvailabilityType";

  a."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', a."startsAt");
  a."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', a."endsAt");
  IF p ? 'note' THEN
    a.note := nullif(btrim(p->>'note'), '');
  END IF;

  IF a."startsAt" IS NULL OR a."endsAt" IS NULL THEN
    PERFORM public.loi('Vui lòng chọn đầy đủ thứ, ngày và buổi bận');
  END IF;
  IF a."endsAt" <= a."startsAt" THEN
    PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu');
  END IF;
  IF length(coalesce(a.note, '')) > 500 THEN
    PERFORM public.loi('Ghi chú tối đa 500 ký tự');
  END IF;

  -- Kiểm tra bắt buộc cùng 1 ngày và chỉ cho phép Thứ 7 (ISODOW=6) hoặc Chủ nhật (ISODOW=7) theo giờ Việt Nam
  v_start_vn := (a."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_end_vn := (a."endsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  IF v_start_vn::date <> v_end_vn::date THEN
    PERFORM public.loi('Mỗi lần báo bận chỉ áp dụng cho một buổi trong cùng một ngày (Thứ 7 hoặc Chủ nhật)');
  END IF;

  v_dow := extract(isodow FROM v_start_vn)::int;
  IF v_dow NOT IN (6, 7) THEN
    PERFORM public.loi('Giáo viên chỉ được đăng ký báo bận vào Thứ 7 hoặc Chủ nhật hàng tuần');
  END IF;

  -- Chặn báo bận trùng khung giờ đã đăng ký trước đó
  IF EXISTS (
    SELECT 1
    FROM public.lich_ranh_giao_vien x
    WHERE x."teacherId" = tid
      AND x.type = 'BUSY'
      AND x.id IS DISTINCT FROM p_id
      AND x."startsAt" < a."endsAt"
      AND x."endsAt" > a."startsAt"
  ) THEN
    PERFORM public.loi('Bạn đã khai báo bận trùng buổi và ngày này rồi', '23505');
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.lich_ranh_giao_vien ("teacherId", type, "startsAt", "endsAt", note, "createdAt", "updatedAt")
    VALUES (tid, a.type, a."startsAt", a."endsAt", a.note, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC')
    RETURNING * INTO a;

    v_day_label := CASE WHEN v_dow = 6 THEN 'Thứ 7' ELSE 'Chủ nhật' END;
    v_shift_label := CASE
      WHEN extract(hour FROM v_start_vn) < 12 THEN 'Buổi sáng'
      WHEN extract(hour FROM v_start_vn) < 17 OR (extract(hour FROM v_start_vn) = 17 AND extract(minute FROM v_start_vn) < 30) THEN 'Buổi chiều'
      ELSE 'Buổi tối'
    END;
    SELECT name INTO v_teacher_name FROM public.nguoi_dung WHERE id = me;

    FOR v_admin_id IN
      SELECT id FROM public.nguoi_dung WHERE role = 'ADMIN' AND "isActive" = true
    LOOP
      PERFORM public.gui_thong_bao_he_thong(
        me,
        v_admin_id,
        format('Giáo viên báo bận cuối tuần (%s)', v_day_label),
        format(
          'Giáo viên %s báo bận %s — %s ngày %s (%s).%s',
          coalesce(v_teacher_name, 'Giáo viên'),
          v_shift_label,
          v_day_label,
          to_char(v_start_vn, 'DD/MM/YYYY'),
          public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt"),
          CASE WHEN a.note IS NOT NULL THEN ' Ghi chú: ' || a.note ELSE '' END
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

GRANT EXECUTE ON FUNCTION public.lich_ranh_luu(integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lich_ranh_xoa(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lich_ranh_danh_sach(boolean, integer, timestamp with time zone, timestamp with time zone) TO authenticated;
