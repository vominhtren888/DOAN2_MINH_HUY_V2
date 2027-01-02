-- ============================================================================
-- THIẾT KẾ LẠI 2 CHỨC NĂNG GIÁO VIÊN (TỐI ƯU INDEX + ATOMIC LOCK + BATCH NOTIF):
--   1. XIN NGHỈ PHÉP (bỏ Báo bận): gửi trước Chủ nhật cho tuần sau, tối đa 3 buổi/tuần,
--      bắt buộc Admin duyệt (PENDING -> APPROVED / REJECTED). Chỉ APPROVED mới khóa xếp lịch.
--   2. HỦY & DỜI LỊCH: tạo đơn dời chính buổi dạy trên TKB sang ngày/giờ mới cụ thể,
--      kiểm tra xung đột 4 chiều, Admin duyệt -> cập nhật nguyên tử & báo GV + HV.
-- ============================================================================

-- 1. Mở rộng lich_ranh_giao_vien với trạng thái duyệt
ALTER TABLE public.lich_ranh_giao_vien
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  ADD COLUMN IF NOT EXISTS "reviewedById" INTEGER REFERENCES public.nguoi_dung(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP WITHOUT TIME ZONE,
  ADD COLUMN IF NOT EXISTS "reviewNote" TEXT;

-- Bảo toàn lịch nghỉ phép đã qua trước hôm nay; giữ các đơn từ hôm nay/tuần sau ở trạng thái PENDING để Admin duyệt
UPDATE public.lich_ranh_giao_vien
   SET status = 'APPROVED'
 WHERE type = 'LEAVE'
   AND status = 'PENDING'
   AND "reviewedAt" IS NULL
   AND ((("startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);

-- Partial indexes tối ưu O(log N) cho kiểm tra xếp lịch & danh sách chờ duyệt
CREATE INDEX IF NOT EXISTS idx_lrgv_teacher_leave_approved
  ON public.lich_ranh_giao_vien ("teacherId", "startsAt", "endsAt")
  WHERE type = 'LEAVE' AND status = 'APPROVED';

CREATE INDEX IF NOT EXISTS idx_lrgv_leave_pending
  ON public.lich_ranh_giao_vien (status, "startsAt")
  WHERE type = 'LEAVE' AND status = 'PENDING';

-- 2. Bảng mới: public.yeu_cau_doi_lich
CREATE TABLE IF NOT EXISTS public.yeu_cau_doi_lich (
  id SERIAL PRIMARY KEY,
  "teacherId" INTEGER NOT NULL REFERENCES public.ho_so_giao_vien(id) ON DELETE CASCADE,
  "scheduleKind" TEXT NOT NULL CHECK ("scheduleKind" IN ('THEORY', 'PRACTICE')),
  "theoryScheduleId" INTEGER REFERENCES public.lich_ly_thuyet(id) ON DELETE CASCADE,
  "practiceScheduleId" INTEGER REFERENCES public.lich_thuc_hanh(id) ON DELETE CASCADE,
  "oldStartsAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL,
  "oldEndsAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL,
  "newStartsAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL,
  "newEndsAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  "reviewedById" INTEGER REFERENCES public.nguoi_dung(id) ON DELETE SET NULL,
  "reviewedAt" TIMESTAMP WITHOUT TIME ZONE,
  "reviewNote" TEXT,
  "createdAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
  "updatedAt" TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
  CONSTRAINT ycdl_time_chk CHECK ("newEndsAt" > "newStartsAt"),
  CONSTRAINT ycdl_target_chk CHECK (
    ("scheduleKind" = 'THEORY' AND "theoryScheduleId" IS NOT NULL AND "practiceScheduleId" IS NULL)
    OR ("scheduleKind" = 'PRACTICE' AND "practiceScheduleId" IS NOT NULL AND "theoryScheduleId" IS NULL)
  )
);

COMMENT ON TABLE public.yeu_cau_doi_lich IS 'Yêu cầu hủy và dời buổi dạy cụ thể của giáo viên sang ngày/giờ mới, Admin duyệt tự cập nhật TKB';

-- Unique partial indexes chống gửi trùng 2 đơn PENDING cho cùng 1 buổi
CREATE UNIQUE INDEX IF NOT EXISTS idx_ycdl_pending_theory_uq
  ON public.yeu_cau_doi_lich ("theoryScheduleId")
  WHERE status = 'PENDING' AND "theoryScheduleId" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_ycdl_pending_practice_uq
  ON public.yeu_cau_doi_lich ("practiceScheduleId")
  WHERE status = 'PENDING' AND "practiceScheduleId" IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ycdl_status_created
  ON public.yeu_cau_doi_lich (status, "createdAt" DESC);

CREATE INDEX IF NOT EXISTS idx_ycdl_teacher_status
  ON public.yeu_cau_doi_lich ("teacherId", status, "createdAt" DESC);

ALTER TABLE public.yeu_cau_doi_lich ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS admin_all ON public.yeu_cau_doi_lich;
CREATE POLICY admin_all ON public.yeu_cau_doi_lich
  FOR ALL
  USING ((SELECT public.auth_role()) = 'ADMIN')
  WITH CHECK ((SELECT public.auth_role()) = 'ADMIN');

DROP POLICY IF EXISTS giao_vien_xem ON public.yeu_cau_doi_lich;
CREATE POLICY giao_vien_xem ON public.yeu_cau_doi_lich
  FOR SELECT
  USING ((SELECT public.auth_role()) = 'TEACHER' AND "teacherId" = (SELECT public.auth_teacher_id()));

DROP POLICY IF EXISTS giao_vien_tao ON public.yeu_cau_doi_lich;
CREATE POLICY giao_vien_tao ON public.yeu_cau_doi_lich
  FOR INSERT
  WITH CHECK (
    (SELECT public.auth_role()) = 'TEACHER'
    AND "teacherId" = (SELECT public.auth_teacher_id())
    AND status = 'PENDING'
  );

DROP POLICY IF EXISTS giao_vien_huy ON public.yeu_cau_doi_lich;
CREATE POLICY giao_vien_huy ON public.yeu_cau_doi_lich
  FOR UPDATE
  USING (
    (SELECT public.auth_role()) = 'TEACHER'
    AND "teacherId" = (SELECT public.auth_teacher_id())
    AND status = 'PENDING'
  )
  WITH CHECK (
    (SELECT public.auth_role()) = 'TEACHER'
    AND "teacherId" = (SELECT public.auth_teacher_id())
    AND status = 'CANCELLED'
  );

-- 3. Helper batch INSERT thông báo (1 INSERT thay vì vòng lặp N lần)
CREATE OR REPLACE FUNCTION public.gui_thong_bao_nhom(
  p_actor_id integer,
  p_user_ids integer[],
  p_title text,
  p_body text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_notif_id integer;
BEGIN
  IF p_user_ids IS NULL OR cardinality(p_user_ids) = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.thong_bao (title, body, "createdById")
  VALUES (left(p_title, 150), left(p_body, 5000), p_actor_id)
  RETURNING id INTO v_notif_id;

  INSERT INTO public.nguoi_nhan_thong_bao ("notificationId", "userId", "emailStatus")
  SELECT v_notif_id, uid, 'SKIPPED'::public."EmailStatus"
    FROM (SELECT DISTINCT unnest(p_user_ids) AS uid) d
   WHERE d.uid IS NOT NULL;
END
$function$;

-- Helper gọi nhanh thông báo tới tất cả ADMIN đang hoạt động
CREATE OR REPLACE FUNCTION public.gui_thong_bao_tat_ca_admin(
  p_actor_id integer,
  p_title text,
  p_body text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_admin_ids integer[];
BEGIN
  SELECT array_agg(id) INTO v_admin_ids
    FROM public.nguoi_dung
   WHERE role = 'ADMIN' AND "isActive" = true;

  PERFORM public.gui_thong_bao_nhom(p_actor_id, v_admin_ids, p_title, p_body);
END
$function$;

-- 4. JSON & danh sách đơn Xin nghỉ phép (chỉ trả LEAVE, kèm trạng thái duyệt)
CREATE OR REPLACE FUNCTION public.json_lich_ranh(a public.lich_ranh_giao_vien)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'id', a.id,
    'type', a.type,
    'status', a.status,
    'startsAt', public.iso(a."startsAt"),
    'endsAt', public.iso(a."endsAt"),
    'note', a.note,
    'reviewNote', a."reviewNote",
    'reviewedAt', CASE WHEN a."reviewedAt" IS NOT NULL THEN public.iso(a."reviewedAt") ELSE NULL END,
    'reviewedBy', CASE WHEN a."reviewedById" IS NOT NULL THEN public.ten_nguoi_dung(a."reviewedById") ELSE NULL END,
    'teacher', public.json_giao_vien(a."teacherId")
  )
$function$;

CREATE OR REPLACE FUNCTION public.lich_ranh_danh_sach(
  p_admin boolean,
  p_teacher integer,
  p_from timestamp with time zone,
  p_to timestamp with time zone
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro(CASE WHEN p_admin THEN 'ADMIN' ELSE 'TEACHER' END);
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(public.json_lich_ranh(x) ORDER BY
      CASE WHEN p_admin AND x.status = 'PENDING' THEN 0 ELSE 1 END,
      x."startsAt" DESC
    )
    FROM (
      SELECT a.*
      FROM public.lich_ranh_giao_vien a
      JOIN public.ho_so_giao_vien t ON t.id = a."teacherId"
      WHERE a.type = 'LEAVE'
        AND CASE WHEN p_admin THEN p_teacher IS NULL OR t.id = p_teacher ELSE t."userId" = me END
        AND (p_from IS NULL OR a."endsAt" > p_from AT TIME ZONE 'UTC')
        AND (p_to IS NULL OR a."startsAt" < p_to AT TIME ZONE 'UTC')
      ORDER BY
        CASE WHEN p_admin AND a.status = 'PENDING' THEN 0 ELSE 1 END,
        a."startsAt" DESC
      LIMIT 1000
    ) x
  ), '[]'::jsonb);
END
$function$;

-- Cảnh báo mềm trên màn hình Admin: chỉ đơn LEAVE đang PENDING
CREATE OR REPLACE FUNCTION public.giao_vien_ban(
  p_teacher integer,
  p_start timestamp without time zone,
  p_end timestamp without time zone
)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', id,
      'type', type,
      'status', status,
      'startsAt', public.iso("startsAt"),
      'endsAt', public.iso("endsAt"),
      'note', note
    ) ORDER BY "startsAt"
  ), '[]'::jsonb)
  FROM public.lich_ranh_giao_vien
  WHERE "teacherId" = p_teacher
    AND type = 'LEAVE'
    AND status = 'PENDING'
    AND "startsAt" < p_end
    AND "endsAt" > p_start
$function$;

-- 5. Luồng 1: Giáo viên gửi đơn Xin nghỉ phép (trước Chủ nhật, <= 3 buổi/tuần, PENDING)
CREATE OR REPLACE FUNCTION public.lich_ranh_luu(p_id integer, p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  tid int;
  a public.lich_ranh_giao_vien;
  v_today_vn date;
  v_today_dow int;
  v_next_monday_vn date;
  v_start_vn timestamp without time zone;
  v_end_vn timestamp without time zone;
  v_week_start_vn timestamp without time zone;
  v_week_end_vn timestamp without time zone;
  v_new_sessions int;
  v_used_sessions int;
  v_day_label text;
  v_shift_label text;
  v_teacher_name text;
  v_conflict_msg text;
BEGIN
  SELECT id INTO tid FROM public.ho_so_giao_vien WHERE "userId" = me;
  IF tid IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501');
  END IF;

  IF p_id IS NOT NULL THEN
    SELECT * INTO a FROM public.lich_ranh_giao_vien WHERE id = p_id AND "teacherId" = tid FOR UPDATE;
    IF a.id IS NULL THEN
      PERFORM public.loi('Không có quyền chỉnh sửa đơn này', '42501');
    END IF;
    IF a.status <> 'PENDING' THEN
      PERFORM public.loi('Đơn đã được Admin xử lý, không thể chỉnh sửa.');
    END IF;
  END IF;

  IF upper(btrim(coalesce(p->>'type', 'LEAVE'))) <> 'LEAVE' THEN
    PERFORM public.loi('Hệ thống chỉ hỗ trợ chức năng Xin nghỉ phép. Để đổi buổi đã xếp lịch, vui lòng dùng nút Xin hủy / dời lịch trên Thời khóa biểu.');
  END IF;

  a."teacherId" := tid;
  a.type := 'LEAVE'::public."AvailabilityType";
  a."startsAt" := coalesce((p->>'startsAt')::timestamptz AT TIME ZONE 'UTC', a."startsAt");
  a."endsAt" := coalesce((p->>'endsAt')::timestamptz AT TIME ZONE 'UTC', a."endsAt");
  IF p ? 'note' THEN
    a.note := nullif(btrim(p->>'note'), '');
  END IF;

  IF a."startsAt" IS NULL OR a."endsAt" IS NULL THEN
    PERFORM public.loi('Vui lòng chọn đầy đủ ngày và buổi xin nghỉ phép');
  END IF;
  IF a."endsAt" <= a."startsAt" THEN
    PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu');
  END IF;
  IF a.note IS NULL THEN
    PERFORM public.loi('Vui lòng nhập lý do xin nghỉ phép');
  END IF;
  IF length(a.note) > 500 THEN
    PERFORM public.loi('Lý do tối đa 500 ký tự');
  END IF;

  v_today_vn := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  v_today_dow := extract(isodow FROM v_today_vn)::int; -- 1=T2 .. 6=T7, 7=CN
  v_next_monday_vn := date_trunc('week', v_today_vn)::date + 7;
  v_start_vn := (a."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_end_vn := (a."endsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';

  IF v_start_vn::date <> v_end_vn::date THEN
    PERFORM public.loi('Mỗi đơn xin nghỉ phép áp dụng cho một buổi hoặc cả ngày trong cùng một ngày');
  END IF;

  IF v_start_vn::date < v_today_vn THEN
    PERFORM public.loi('Không thể xin nghỉ phép cho ngày trong quá khứ');
  END IF;

  -- Bắt buộc gửi trước ngày Chủ nhật cho tuần sau (hạn chót: hết Thứ 7 23:59 giờ VN)
  IF v_start_vn::date < v_next_monday_vn THEN
    PERFORM public.loi('Tuần hiện tại đã qua hạn xin nghỉ phép. Nếu bạn bận buổi đã có lịch, vui lòng dùng nút "Xin hủy / dời lịch" ngay trên Thời khóa biểu.');
  END IF;

  IF v_today_dow = 7 AND v_start_vn::date <= v_next_monday_vn + 6 THEN
    PERFORM public.loi('Hôm nay là Chủ nhật — đã hết hạn gửi đơn xin nghỉ phép cho tuần sau (phải nộp trước ngày Chủ nhật). Nếu có buổi bận, vui lòng dùng nút "Xin hủy / dời lịch" trên Thời khóa biểu.');
  END IF;

  -- Chặn đè lên lịch dạy đã xếp chính thức
  SELECT format('buổi Lý thuyết lớp %s (%s)', c.code, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt"))
    INTO v_conflict_msg
    FROM public.lich_ly_thuyet t
    JOIN public.lop_hoc c ON c.id = t."classId"
   WHERE t."teacherId" = tid
     AND t.status <> 'CANCELLED'
     AND t."startsAt" < a."endsAt"
     AND t."endsAt" > a."startsAt"
   LIMIT 1;
  IF v_conflict_msg IS NOT NULL THEN
    PERFORM public.loi(format('Ngày/buổi này bạn đã được xếp %s. Vui lòng dùng nút "Xin hủy / dời lịch" trên Thời khóa biểu.', v_conflict_msg), '23505');
  END IF;

  SELECT format('buổi thực hành/DAT học viên %s (%s)', u.name, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt"))
    INTO v_conflict_msg
    FROM public.lich_thuc_hanh l
    JOIN public.ghi_danh e ON e.id = l."enrollmentId"
    JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
    JOIN public.nguoi_dung u ON u.id = hv."userId"
   WHERE l."teacherId" = tid
     AND l.status <> 'CANCELLED'
     AND l."startsAt" < a."endsAt"
     AND l."endsAt" > a."startsAt"
   LIMIT 1;
  IF v_conflict_msg IS NOT NULL THEN
    PERFORM public.loi(format('Ngày/buổi này bạn đã được xếp %s. Vui lòng dùng nút "Xin hủy / dời lịch" trên Thời khóa biểu.', v_conflict_msg), '23505');
  END IF;

  -- Chặn trùng đơn LEAVE đang PENDING hoặc đã APPROVED
  IF EXISTS (
    SELECT 1 FROM public.lich_ranh_giao_vien x
    WHERE x."teacherId" = tid
      AND x.type = 'LEAVE'
      AND x.status IN ('PENDING', 'APPROVED')
      AND x.id IS DISTINCT FROM p_id
      AND x."startsAt" < a."endsAt"
      AND x."endsAt" > a."startsAt"
  ) THEN
    PERFORM public.loi('Bạn đã có đơn xin nghỉ phép trùng buổi và ngày này rồi', '23505');
  END IF;

  -- Hạn mức tối đa 3 buổi/tuần (chỉ tính PENDING + APPROVED; đơn REJECTED được hoàn quota)
  v_week_start_vn := date_trunc('week', v_start_vn::date);
  v_week_end_vn := v_week_start_vn + interval '7 days';
  v_new_sessions := CASE WHEN extract(epoch FROM (v_end_vn - v_start_vn)) >= 8 * 3600 THEN 3 ELSE 1 END;

  SELECT coalesce(sum(CASE WHEN extract(epoch FROM (x."endsAt" - x."startsAt")) >= 8 * 3600 THEN 3 ELSE 1 END), 0)::int
    INTO v_used_sessions
    FROM public.lich_ranh_giao_vien x
   WHERE x."teacherId" = tid
     AND x.type = 'LEAVE'
     AND x.status IN ('PENDING', 'APPROVED')
     AND x.id IS DISTINCT FROM p_id
     AND ((x."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh') >= v_week_start_vn
     AND ((x."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh') < v_week_end_vn;

  IF v_used_sessions + v_new_sessions > 3 THEN
    PERFORM public.loi(format(
      'Không được xin nghỉ phép quá 3 buổi trong 1 tuần (tuần này bạn đã dùng %s/3 buổi, không thể thêm %s buổi).',
      v_used_sessions, v_new_sessions
    ));
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.lich_ranh_giao_vien ("teacherId", type, status, "startsAt", "endsAt", note, "createdAt", "updatedAt")
    VALUES (tid, 'LEAVE', 'PENDING', a."startsAt", a."endsAt", a.note, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC')
    RETURNING * INTO a;

    v_day_label := CASE extract(isodow FROM v_start_vn)::int
      WHEN 1 THEN 'Thứ 2' WHEN 2 THEN 'Thứ 3' WHEN 3 THEN 'Thứ 4'
      WHEN 4 THEN 'Thứ 5' WHEN 5 THEN 'Thứ 6' WHEN 6 THEN 'Thứ 7' ELSE 'Chủ nhật'
    END;
    v_shift_label := CASE
      WHEN extract(epoch FROM (v_end_vn - v_start_vn)) >= 8 * 3600 THEN 'Cả ngày'
      WHEN extract(hour FROM v_start_vn) < 12 THEN 'Buổi sáng'
      WHEN extract(hour FROM v_start_vn) < 17 THEN 'Buổi chiều'
      ELSE 'Buổi tối'
    END;
    SELECT name INTO v_teacher_name FROM public.nguoi_dung WHERE id = me;

    PERFORM public.gui_thong_bao_tat_ca_admin(
      me,
      format('Đơn xin nghỉ phép chờ duyệt (%s %s)', v_day_label, to_char(v_start_vn, 'DD/MM')),
      format('Giáo viên %s xin nghỉ phép %s — %s ngày %s (%s). Lý do: %s. Vui lòng vào Duyệt lịch & Nghỉ phép để xử lý.',
        coalesce(v_teacher_name, 'Giáo viên'), v_shift_label, v_day_label,
        to_char(v_start_vn, 'DD/MM/YYYY'), public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt"), a.note)
    );
  ELSE
    UPDATE public.lich_ranh_giao_vien
       SET "startsAt" = a."startsAt",
           "endsAt" = a."endsAt",
           note = a.note,
           "updatedAt" = now() AT TIME ZONE 'UTC'
     WHERE id = p_id
     RETURNING * INTO a;
  END IF;

  RETURN public.json_lich_ranh(a);
END
$function$;

-- Admin duyệt / từ chối đơn Xin nghỉ phép
CREATE OR REPLACE FUNCTION public.lich_ranh_duyet(p_id integer, p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_admin_id int := public.yeu_cau_vai_tro('ADMIN');
  v_action text := upper(btrim(coalesce(p->>'action', '')));
  v_note text := nullif(btrim(coalesce(p->>'reviewNote', '')), '');
  a public.lich_ranh_giao_vien;
  v_teacher_uid int;
  v_slot_text text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));

  SELECT * INTO a FROM public.lich_ranh_giao_vien WHERE id = p_id FOR UPDATE;
  IF a.id IS NULL OR a.type <> 'LEAVE' THEN
    PERFORM public.loi('Không tìm thấy đơn xin nghỉ phép', 'P0002');
  END IF;
  IF a.status <> 'PENDING' THEN
    PERFORM public.loi('Đơn xin nghỉ phép này đã được xử lý trước đó', '23505');
  END IF;
  IF v_action NOT IN ('APPROVE', 'REJECT') THEN
    PERFORM public.loi('Hành động không hợp lệ (APPROVE hoặc REJECT)');
  END IF;
  IF length(coalesce(v_note, '')) > 500 THEN
    PERFORM public.loi('Ghi chú tối đa 500 ký tự');
  END IF;

  SELECT "userId" INTO v_teacher_uid FROM public.ho_so_giao_vien WHERE id = a."teacherId";
  v_slot_text := public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt");

  IF v_action = 'REJECT' THEN
    IF v_note IS NULL THEN
      PERFORM public.loi('Vui lòng nhập lý do từ chối đơn xin nghỉ phép');
    END IF;
    UPDATE public.lich_ranh_giao_vien
       SET status = 'REJECTED',
           "reviewedById" = v_admin_id,
           "reviewedAt" = now() AT TIME ZONE 'UTC',
           "reviewNote" = v_note,
           "updatedAt" = now() AT TIME ZONE 'UTC'
     WHERE id = a.id
     RETURNING * INTO a;

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_uid,
      format('Từ chối đơn xin nghỉ phép (%s)', v_slot_text),
      format('Admin đã từ chối đơn xin nghỉ phép %s. Lý do: %s', v_slot_text, v_note)
    );
  ELSE
    -- Đảm bảo chưa có lịch dạy chính thức đè vào khung giờ này
    IF EXISTS (
      SELECT 1 FROM public.lich_ly_thuyet t
      WHERE t."teacherId" = a."teacherId" AND t.status <> 'CANCELLED'
        AND t."startsAt" < a."endsAt" AND t."endsAt" > a."startsAt"
    ) OR EXISTS (
      SELECT 1 FROM public.lich_thuc_hanh l
      WHERE l."teacherId" = a."teacherId" AND l.status <> 'CANCELLED'
        AND l."startsAt" < a."endsAt" AND l."endsAt" > a."startsAt"
    ) THEN
      PERFORM public.loi('Không thể duyệt nghỉ phép vì giáo viên đã có lịch dạy chính thức trong khung giờ này. Vui lòng dời hoặc hủy buổi dạy trước.', '23505');
    END IF;

    UPDATE public.lich_ranh_giao_vien
       SET status = 'APPROVED',
           "reviewedById" = v_admin_id,
           "reviewedAt" = now() AT TIME ZONE 'UTC',
           "reviewNote" = v_note,
           "updatedAt" = now() AT TIME ZONE 'UTC'
     WHERE id = a.id
     RETURNING * INTO a;

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_uid,
      format('Đã duyệt đơn xin nghỉ phép (%s)', v_slot_text),
      format('Admin đã duyệt đơn xin nghỉ phép khung giờ %s. Hệ thống sẽ khóa xếp lịch cho bạn trong thời gian này.%s',
        v_slot_text, CASE WHEN v_note IS NOT NULL THEN ' Ghi chú: ' || v_note ELSE '' END)
    );
  END IF;

  PERFORM public.ghi_nhat_ky(
    CASE WHEN v_action = 'APPROVE' THEN 'APPROVE_TEACHER_LEAVE' ELSE 'REJECT_TEACHER_LEAVE' END,
    'TeacherAvailability', a.id::text,
    jsonb_build_object('status', a.status, 'reviewNote', v_note)
  );
  RETURN public.json_lich_ranh(a);
END
$function$;

-- Giáo viên chỉ tự hủy đơn LEAVE đang PENDING (+ báo Admin)
CREATE OR REPLACE FUNCTION public.lich_ranh_xoa(p_id integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  a public.lich_ranh_giao_vien;
  v_teacher_name text;
  v_slot_text text;
BEGIN
  SELECT x.* INTO a
    FROM public.lich_ranh_giao_vien x
    JOIN public.ho_so_giao_vien t ON t.id = x."teacherId"
   WHERE x.id = p_id AND t."userId" = me
   FOR UPDATE;

  IF a.id IS NULL THEN
    PERFORM public.loi('Không có quyền hoặc không tìm thấy đơn', '42501');
  END IF;
  IF a.status <> 'PENDING' THEN
    PERFORM public.loi('Chỉ được hủy đơn đang ở trạng thái Chờ duyệt. Đơn đã duyệt vui lòng liên hệ Admin.');
  END IF;

  DELETE FROM public.lich_ranh_giao_vien WHERE id = a.id;

  SELECT name INTO v_teacher_name FROM public.nguoi_dung WHERE id = me;
  v_slot_text := public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt");
  PERFORM public.gui_thong_bao_tat_ca_admin(
    me,
    format('Giáo viên rút đơn xin nghỉ phép (%s)', v_slot_text),
    format('Giáo viên %s đã rút đơn xin nghỉ phép khung giờ %s.', coalesce(v_teacher_name, 'Giáo viên'), v_slot_text)
  );
END
$function$;

-- 6. Đồng bộ 6+ RPC xếp lịch Admin: CHỈ chặn LEAVE đã APPROVED (bỏ chặn BUSY & PENDING)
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
    'th_kiem_tra_kha_dung',
    'dk_lich_day_duyet'
  ]
  LOOP
    SELECT pg_get_functiondef(p.oid) INTO v_def
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = v_fn;

    IF v_def IS NULL THEN
      CONTINUE;
    END IF;

    v_def := replace(v_def, 'a.type IN (''LEAVE'', ''BUSY'')', 'a.type = ''LEAVE'' AND a.status = ''APPROVED''');
    v_def := replace(v_def, 'a.type = ''LEAVE''', 'a.type = ''LEAVE'' AND a.status = ''APPROVED''');
    v_def := replace(v_def, 'type = ''LEAVE''', 'type = ''LEAVE'' AND status = ''APPROVED''');
    -- Tránh nhân đôi nếu hàm đã có status = 'APPROVED'
    v_def := replace(v_def, 'AND a.status = ''APPROVED'' AND a.status = ''APPROVED''', 'AND a.status = ''APPROVED''');
    v_def := replace(v_def, 'AND status = ''APPROVED'' AND status = ''APPROVED''', 'AND status = ''APPROVED''');
    v_def := replace(v_def, '''Đã báo bận / xin nghỉ''', '''Đã duyệt nghỉ phép''');
    v_def := replace(v_def, '''Giáo viên đã báo bận hoặc xin nghỉ trong khung giờ này''', '''Giáo viên đã được duyệt nghỉ phép trong khung giờ này''');
    -- Trong lt_kiem_tra_tuan & th_kiem_tra_kha_dung: đổi cảnh báo mềm BUSY sang LEAVE PENDING
    v_def := replace(v_def, 'a.type = ''BUSY''', 'a.type = ''LEAVE'' AND a.status = ''PENDING''');
    EXECUTE v_def;
  END LOOP;

  -- Cập nhật riêng dk_lich_day_kiem_tra (có cả hard LEAVE & soft BUSY)
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'dk_lich_day_kiem_tra';

  IF v_def IS NOT NULL THEN
    v_def := replace(v_def, 'a.type IN (''LEAVE'', ''BUSY'')', 'a.type = ''LEAVE'' AND a.status = ''APPROVED''');
    v_def := replace(v_def, 'a.type = ''LEAVE''', 'a.type = ''LEAVE'' AND a.status = ''APPROVED''');
    v_def := replace(v_def, 'AND a.status = ''APPROVED'' AND a.status = ''APPROVED''', 'AND a.status = ''APPROVED''');
    v_def := replace(v_def, 'a.type = ''BUSY''', 'a.type = ''LEAVE'' AND a.status = ''PENDING''');
    EXECUTE v_def;
  END IF;
END $$;

-- 7. Luồng 2: Hủy & Dời lịch dạy (JSON, kiểm tra xung đột 4 chiều, tạo, rút, duyệt nguyên tử)
CREATE OR REPLACE FUNCTION public.json_doi_lich(r public.yeu_cau_doi_lich)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'id', r.id,
    'scheduleKind', r."scheduleKind",
    'theoryScheduleId', r."theoryScheduleId",
    'practiceScheduleId', r."practiceScheduleId",
    'oldStartsAt', public.iso(r."oldStartsAt"),
    'oldEndsAt', public.iso(r."oldEndsAt"),
    'newStartsAt', public.iso(r."newStartsAt"),
    'newEndsAt', public.iso(r."newEndsAt"),
    'reason', r.reason,
    'status', r.status,
    'reviewNote', r."reviewNote",
    'reviewedAt', CASE WHEN r."reviewedAt" IS NOT NULL THEN public.iso(r."reviewedAt") ELSE NULL END,
    'reviewedBy', CASE WHEN r."reviewedById" IS NOT NULL THEN public.ten_nguoi_dung(r."reviewedById") ELSE NULL END,
    'createdAt', public.iso(r."createdAt"),
    'teacher', (
      SELECT jsonb_build_object('id', gv.id, 'user', jsonb_build_object('id', u.id, 'name', u.name, 'email', u.email))
        FROM public.ho_so_giao_vien gv
        JOIN public.nguoi_dung u ON u.id = gv."userId"
       WHERE gv.id = r."teacherId"
    ),
    'theory', CASE WHEN r."theoryScheduleId" IS NULL THEN NULL ELSE (
      SELECT jsonb_build_object(
        'id', t.id,
        'room', t.room,
        'meetingUrl', t."meetingUrl",
        'content', t.content,
        'class', jsonb_build_object('id', c.id, 'code', c.code, 'name', c.name, 'startDate', c."startDate"::text, 'endDate', c."endDate"::text)
      )
      FROM public.lich_ly_thuyet t
      JOIN public.lop_hoc c ON c.id = t."classId"
      WHERE t.id = r."theoryScheduleId"
    ) END,
    'practice', CASE WHEN r."practiceScheduleId" IS NULL THEN NULL ELSE (
      SELECT jsonb_build_object(
        'id', l.id,
        'content', l.content,
        'isNightSession', coalesce(l.is_night_session, false),
        'vehicle', CASE WHEN v.id IS NULL THEN NULL ELSE jsonb_build_object('id', v.id, 'plate', v.plate) END,
        'studentName', u.name,
        'classCode', c.code,
        'licenseClassCode', k."licenseClassCode",
        'transmission', k.transmission
      )
      FROM public.lich_thuc_hanh l
      JOIN public.ghi_danh e ON e.id = l."enrollmentId"
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = hv."userId"
      JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
      JOIN public.khoa_hoc k ON k.id = hs."courseId"
      LEFT JOIN public.lop_hoc c ON c.id = e."classId"
      LEFT JOIN public.xe_tap_lai v ON v.id = l."vehicleId"
      WHERE l.id = r."practiceScheduleId"
    ) END
  )
$function$;

CREATE OR REPLACE FUNCTION public.doi_lich_kiem_tra(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_role text := public.auth_role();
  v_tid int;
  v_kind text := upper(btrim(coalesce(p->>'scheduleKind', '')));
  v_sid int := nullif(btrim(coalesce(p->>'scheduleId', '')), '')::int;
  v_new_start timestamp without time zone;
  v_new_end timestamp without time zone;
  v_new_start_vn timestamp without time zone;
  v_new_end_vn timestamp without time zone;
  v_today_vn date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  v_errors text[] := ARRAY[]::text[];
  v_warnings text[] := ARRAY[]::text[];
  v_lt public.lich_ly_thuyet;
  v_th public.lich_thuc_hanh;
  v_cls public.lop_hoc;
  v_enr_class_id int;
  v_room_conflict text;
  v_msg text;
  v_is_night boolean := false;
BEGIN
  IF v_role NOT IN ('TEACHER', 'ADMIN') THEN
    PERFORM public.loi('Không có quyền truy cập', '42501');
  END IF;
  IF v_role = 'TEACHER' THEN
    v_tid := public.auth_teacher_id();
  END IF;

  IF v_kind NOT IN ('THEORY', 'PRACTICE') OR v_sid IS NULL THEN
    RETURN jsonb_build_object('canReschedule', false, 'errors', jsonb_build_array('Thiếu thông tin buổi dạy cần dời'), 'warnings', '[]'::jsonb, 'isNightSession', false);
  END IF;
  IF nullif(btrim(coalesce(p->>'newStartsAt', '')), '') IS NULL OR nullif(btrim(coalesce(p->>'newEndsAt', '')), '') IS NULL THEN
    RETURN jsonb_build_object('canReschedule', false, 'errors', jsonb_build_array('Vui lòng chọn đầy đủ ngày và giờ dời mới'), 'warnings', '[]'::jsonb, 'isNightSession', false);
  END IF;

  v_new_start := (p->>'newStartsAt')::timestamptz AT TIME ZONE 'UTC';
  v_new_end := (p->>'newEndsAt')::timestamptz AT TIME ZONE 'UTC';

  IF v_new_end <= v_new_start THEN
    RETURN jsonb_build_object('canReschedule', false, 'errors', jsonb_build_array('Giờ kết thúc phải sau giờ bắt đầu'), 'warnings', '[]'::jsonb, 'isNightSession', false);
  END IF;
  IF extract(epoch FROM (v_new_end - v_new_start)) > 12 * 3600 THEN
    v_errors := array_append(v_errors, 'Thời lượng mỗi buổi dạy không vượt quá 12 giờ');
  END IF;

  v_new_start_vn := (v_new_start AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_new_end_vn := (v_new_end AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';

  IF v_new_start_vn::date <> v_new_end_vn::date THEN
    v_errors := array_append(v_errors, 'Buổi dạy mới phải bắt đầu và kết thúc trong cùng một ngày');
  END IF;
  IF v_new_start_vn::date < v_today_vn THEN
    v_errors := array_append(v_errors, 'Không thể dời lịch về ngày trong quá khứ');
  END IF;

  IF v_kind = 'THEORY' THEN
    SELECT * INTO v_lt FROM public.lich_ly_thuyet WHERE id = v_sid;
    IF v_lt.id IS NULL OR v_lt.status = 'CANCELLED' THEN
      RETURN jsonb_build_object('canReschedule', false, 'errors', jsonb_build_array('Không tìm thấy buổi Lý thuyết hoặc buổi đã bị hủy'), 'warnings', '[]'::jsonb, 'isNightSession', false);
    END IF;
    IF v_role = 'TEACHER' AND v_lt."teacherId" <> v_tid THEN
      PERFORM public.loi('Bạn chỉ được dời buổi dạy của chính mình', '42501');
    END IF;
    IF v_lt."startsAt" = v_new_start AND v_lt."endsAt" = v_new_end THEN
      v_errors := array_append(v_errors, 'Khung giờ mới phải khác khung giờ hiện tại');
    END IF;

    v_tid := v_lt."teacherId";
    SELECT * INTO v_cls FROM public.lop_hoc WHERE id = v_lt."classId";
    IF v_cls.id IS NOT NULL THEN
      IF v_cls."startDate" IS NOT NULL AND v_new_start_vn::date < v_cls."startDate" THEN
        v_errors := array_append(v_errors, format('Ngày dời (%s) sớm hơn ngày khai giảng khóa (%s)', to_char(v_new_start_vn::date, 'DD/MM/YYYY'), to_char(v_cls."startDate", 'DD/MM/YYYY')));
      END IF;
      IF v_cls."endDate" IS NOT NULL AND v_new_start_vn::date > v_cls."endDate" THEN
        v_errors := array_append(v_errors, format('Ngày dời (%s) vượt quá ngày kết thúc khóa (%s)', to_char(v_new_start_vn::date, 'DD/MM/YYYY'), to_char(v_cls."endDate", 'DD/MM/YYYY')));
      END IF;
    END IF;

    -- Kiểm tra lớp trùng giờ
    SELECT format('Lớp đã có buổi Lý thuyết #%s (%s)', x.id, public.dinh_dang_khung_gio_vn(x."startsAt", x."endsAt")) INTO v_msg
      FROM public.lich_ly_thuyet x
     WHERE x.id <> v_lt.id AND x.status <> 'CANCELLED' AND x."classId" = v_lt."classId"
       AND x."startsAt" < v_new_end AND x."endsAt" > v_new_start
     LIMIT 1;
    IF v_msg IS NOT NULL THEN v_errors := array_append(v_errors, v_msg); END IF;

    -- Kiểm tra học viên lớp trùng thực hành
    SELECT format('Học viên %s thuộc lớp này đã có lịch thực hành (%s)', u.name, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt")) INTO v_msg
      FROM public.lich_thuc_hanh l
      JOIN public.ghi_danh e ON e.id = l."enrollmentId"
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = hv."userId"
     WHERE e."classId" = v_lt."classId" AND l.status <> 'CANCELLED'
       AND l."startsAt" < v_new_end AND l."endsAt" > v_new_start
     LIMIT 1;
    IF v_msg IS NOT NULL THEN v_errors := array_append(v_errors, v_msg); END IF;

    -- Kiểm tra trùng phòng học (nếu có gán phòng cố định)
    IF v_lt.room IS NOT NULL AND btrim(v_lt.room) <> '' THEN
      v_room_conflict := public.phong_lt_xung_dot_buoi(v_lt.room, v_new_start, v_new_end, NULL, v_lt.id);
      IF v_room_conflict IS NOT NULL THEN
        v_errors := array_append(v_errors, format('Phòng %s bị trùng: %s', v_lt.room, v_room_conflict));
      END IF;
    END IF;
  ELSE
    SELECT * INTO v_th FROM public.lich_thuc_hanh WHERE id = v_sid;
    IF v_th.id IS NULL OR v_th.status = 'CANCELLED' THEN
      RETURN jsonb_build_object('canReschedule', false, 'errors', jsonb_build_array('Không tìm thấy buổi Thực hành/DAT hoặc buổi đã bị hủy'), 'warnings', '[]'::jsonb, 'isNightSession', false);
    END IF;
    IF v_role = 'TEACHER' AND v_th."teacherId" <> v_tid THEN
      PERFORM public.loi('Bạn chỉ được dời buổi dạy của chính mình', '42501');
    END IF;
    IF v_th."startsAt" = v_new_start AND v_th."endsAt" = v_new_end THEN
      v_errors := array_append(v_errors, 'Khung giờ mới phải khác khung giờ hiện tại');
    END IF;

    v_tid := v_th."teacherId";
    SELECT e."classId" INTO v_enr_class_id FROM public.ghi_danh e WHERE e.id = v_th."enrollmentId";
    IF v_enr_class_id IS NOT NULL THEN
      SELECT * INTO v_cls FROM public.lop_hoc WHERE id = v_enr_class_id;
      IF v_cls."startDate" IS NOT NULL AND v_new_start_vn::date < v_cls."startDate" THEN
        v_errors := array_append(v_errors, format('Ngày dời (%s) sớm hơn ngày khai giảng khóa (%s)', to_char(v_new_start_vn::date, 'DD/MM/YYYY'), to_char(v_cls."startDate", 'DD/MM/YYYY')));
      END IF;
      IF v_cls."endDate" IS NOT NULL AND v_new_start_vn::date > v_cls."endDate" THEN
        v_errors := array_append(v_errors, format('Ngày dời (%s) vượt quá ngày kết thúc khóa (%s)', to_char(v_new_start_vn::date, 'DD/MM/YYYY'), to_char(v_cls."endDate", 'DD/MM/YYYY')));
      END IF;
    END IF;

    -- Học viên trùng thực hành khác
    SELECT format('Học viên đã có lịch thực hành/DAT #%s (%s)', l.id, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt")) INTO v_msg
      FROM public.lich_thuc_hanh l
     WHERE l.id <> v_th.id AND l.status <> 'CANCELLED' AND l."enrollmentId" = v_th."enrollmentId"
       AND l."startsAt" < v_new_end AND l."endsAt" > v_new_start
     LIMIT 1;
    IF v_msg IS NOT NULL THEN v_errors := array_append(v_errors, v_msg); END IF;

    -- Học viên trùng buổi Lý thuyết của lớp
    IF v_enr_class_id IS NOT NULL THEN
      SELECT format('Lớp của học viên đã có buổi Lý thuyết #%s (%s)', t.id, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt")) INTO v_msg
        FROM public.lich_ly_thuyet t
       WHERE t."classId" = v_enr_class_id AND t.status <> 'CANCELLED'
         AND t."startsAt" < v_new_end AND t."endsAt" > v_new_start
       LIMIT 1;
      IF v_msg IS NOT NULL THEN v_errors := array_append(v_errors, v_msg); END IF;
    END IF;

    -- Xe tập lái trùng giờ
    IF v_th."vehicleId" IS NOT NULL THEN
      SELECT format('Xe tập lái đã có lịch #%s cùng GV %s (%s)', l.id, u.name, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt")) INTO v_msg
        FROM public.lich_thuc_hanh l
        JOIN public.ho_so_giao_vien gv ON gv.id = l."teacherId"
        JOIN public.nguoi_dung u ON u.id = gv."userId"
       WHERE l.id <> v_th.id AND l.status <> 'CANCELLED' AND l."vehicleId" = v_th."vehicleId"
         AND l."startsAt" < v_new_end AND l."endsAt" > v_new_start
       LIMIT 1;
      IF v_msg IS NOT NULL THEN v_errors := array_append(v_errors, v_msg); END IF;
    END IF;

    -- Tự động tính cờ chạy đêm nếu nội dung có DAT và giờ >= 18:00
    IF coalesce(v_th.content, '') ~* '\ydat\y'
       AND (extract(hour FROM v_new_start_vn) >= 18 OR extract(hour FROM v_new_end_vn) > 18 OR (extract(hour FROM v_new_end_vn) = 18 AND extract(minute FROM v_new_end_vn) > 0)) THEN
      v_is_night := true;
    END IF;
  END IF;

  -- Kiểm tra chung của Giáo viên: LEAVE APPROVED (chặn cứng), LEAVE PENDING (cảnh báo mềm), trùng lịch khác
  SELECT format('Bạn đã được duyệt nghỉ phép vào khung giờ này (%s)', public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt")) INTO v_msg
    FROM public.lich_ranh_giao_vien a
   WHERE a."teacherId" = v_tid AND a.type = 'LEAVE' AND a.status = 'APPROVED'
     AND a."startsAt" < v_new_end AND a."endsAt" > v_new_start
   LIMIT 1;
  IF v_msg IS NOT NULL THEN v_errors := array_append(v_errors, v_msg); END IF;

  SELECT format('Bạn đang có đơn xin nghỉ phép CHỜ DUYỆT trùng khung giờ này (%s)', public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt")) INTO v_msg
    FROM public.lich_ranh_giao_vien a
   WHERE a."teacherId" = v_tid AND a.type = 'LEAVE' AND a.status = 'PENDING'
     AND a."startsAt" < v_new_end AND a."endsAt" > v_new_start
   LIMIT 1;
  IF v_msg IS NOT NULL THEN v_warnings := array_append(v_warnings, v_msg); END IF;

  SELECT format('Giáo viên đã có buổi Lý thuyết #%s (%s)', t.id, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt")) INTO v_msg
    FROM public.lich_ly_thuyet t
   WHERE t."teacherId" = v_tid AND t.status <> 'CANCELLED'
     AND (v_kind <> 'THEORY' OR t.id <> v_sid)
     AND t."startsAt" < v_new_end AND t."endsAt" > v_new_start
   LIMIT 1;
  IF v_msg IS NOT NULL THEN v_errors := array_append(v_errors, v_msg); END IF;

  SELECT format('Giáo viên đã có buổi thực hành/DAT #%s (%s)', l.id, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt")) INTO v_msg
    FROM public.lich_thuc_hanh l
   WHERE l."teacherId" = v_tid AND l.status <> 'CANCELLED'
     AND (v_kind <> 'PRACTICE' OR l.id <> v_sid)
     AND l."startsAt" < v_new_end AND l."endsAt" > v_new_start
   LIMIT 1;
  IF v_msg IS NOT NULL THEN v_errors := array_append(v_errors, v_msg); END IF;

  RETURN jsonb_build_object(
    'canReschedule', coalesce(array_length(v_errors, 1), 0) = 0,
    'errors', to_jsonb(v_errors),
    'warnings', to_jsonb(v_warnings),
    'isNightSession', v_is_night
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.doi_lich_tao(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  v_tid int := public.auth_teacher_id();
  v_kind text := upper(btrim(coalesce(p->>'scheduleKind', '')));
  v_sid int := nullif(btrim(coalesce(p->>'scheduleId', '')), '')::int;
  v_reason text := nullif(btrim(coalesce(p->>'reason', '')), '');
  v_new_start timestamp without time zone;
  v_new_end timestamp without time zone;
  v_old_start timestamp without time zone;
  v_old_end timestamp without time zone;
  v_check jsonb;
  v_target_label text;
  v_teacher_name text;
  v_req public.yeu_cau_doi_lich;
BEGIN
  IF v_tid IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501');
  END IF;
  IF v_reason IS NULL THEN
    PERFORM public.loi('Vui lòng nhập lý do hủy / dời lịch');
  END IF;
  IF length(v_reason) > 500 THEN
    PERFORM public.loi('Lý do tối đa 500 ký tự');
  END IF;

  v_check := public.doi_lich_kiem_tra(p);
  IF NOT coalesce((v_check->>'canReschedule')::boolean, false) THEN
    PERFORM public.loi(coalesce(v_check->'errors'->>0, 'Khung giờ dời mới chưa hợp lệ'));
  END IF;

  v_new_start := (p->>'newStartsAt')::timestamptz AT TIME ZONE 'UTC';
  v_new_end := (p->>'newEndsAt')::timestamptz AT TIME ZONE 'UTC';

  IF v_kind = 'THEORY' THEN
    SELECT t."startsAt", t."endsAt", format('Lý thuyết lớp %s', c.code)
      INTO v_old_start, v_old_end, v_target_label
      FROM public.lich_ly_thuyet t
      JOIN public.lop_hoc c ON c.id = t."classId"
     WHERE t.id = v_sid AND t."teacherId" = v_tid AND t.status <> 'CANCELLED';
  ELSE
    SELECT l."startsAt", l."endsAt", format('Thực hành/DAT học viên %s', u.name)
      INTO v_old_start, v_old_end, v_target_label
      FROM public.lich_thuc_hanh l
      JOIN public.ghi_danh e ON e.id = l."enrollmentId"
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = hv."userId"
     WHERE l.id = v_sid AND l."teacherId" = v_tid AND l.status <> 'CANCELLED';
  END IF;

  IF v_old_start IS NULL THEN
    PERFORM public.loi('Không có quyền hoặc buổi dạy không tồn tại', '42501');
  END IF;

  BEGIN
    INSERT INTO public.yeu_cau_doi_lich (
      "teacherId", "scheduleKind", "theoryScheduleId", "practiceScheduleId",
      "oldStartsAt", "oldEndsAt", "newStartsAt", "newEndsAt",
      reason, status, "createdAt", "updatedAt"
    )
    VALUES (
      v_tid,
      v_kind,
      CASE WHEN v_kind = 'THEORY' THEN v_sid ELSE NULL END,
      CASE WHEN v_kind = 'PRACTICE' THEN v_sid ELSE NULL END,
      v_old_start, v_old_end, v_new_start, v_new_end,
      v_reason, 'PENDING', now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
    )
    RETURNING * INTO v_req;
  EXCEPTION WHEN unique_violation THEN
    PERFORM public.loi('Buổi dạy này đã có 1 đơn xin hủy / dời lịch đang chờ Admin duyệt.', '23505');
  END;

  SELECT name INTO v_teacher_name FROM public.nguoi_dung WHERE id = me;
  PERFORM public.gui_thong_bao_tat_ca_admin(
    me,
    format('Đơn xin dời lịch dạy #%s', v_req.id),
    format('GV %s xin dời %s từ (%s) sang (%s). Lý do: %s. Vui lòng vào Duyệt lịch & Nghỉ phép để xử lý.',
      coalesce(v_teacher_name, 'Giáo viên'),
      coalesce(v_target_label, ''),
      public.dinh_dang_khung_gio_vn(v_old_start, v_old_end),
      public.dinh_dang_khung_gio_vn(v_new_start, v_new_end),
      v_reason)
  );

  RETURN public.json_doi_lich(v_req);
END
$function$;

CREATE OR REPLACE FUNCTION public.doi_lich_huy(p_id integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('TEACHER');
  v_tid int := public.auth_teacher_id();
  r public.yeu_cau_doi_lich;
  v_teacher_name text;
BEGIN
  UPDATE public.yeu_cau_doi_lich
     SET status = 'CANCELLED', "updatedAt" = now() AT TIME ZONE 'UTC'
   WHERE id = p_id AND "teacherId" = v_tid AND status = 'PENDING'
   RETURNING * INTO r;

  IF r.id IS NULL THEN
    PERFORM public.loi('Không thể rút đơn (chỉ đơn Chờ duyệt của bạn mới rút được).', '42501');
  END IF;

  SELECT name INTO v_teacher_name FROM public.nguoi_dung WHERE id = me;
  PERFORM public.gui_thong_bao_tat_ca_admin(
    me,
    format('Giáo viên rút đơn xin dời lịch #%s', r.id),
    format('GV %s đã rút đơn xin dời lịch từ (%s) sang (%s).',
      coalesce(v_teacher_name, 'Giáo viên'),
      public.dinh_dang_khung_gio_vn(r."oldStartsAt", r."oldEndsAt"),
      public.dinh_dang_khung_gio_vn(r."newStartsAt", r."newEndsAt"))
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.doi_lich_danh_sach(
  p_admin boolean DEFAULT false,
  p_status text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_tid int;
BEGIN
  IF p_admin THEN
    PERFORM public.yeu_cau_vai_tro('ADMIN');
    RETURN coalesce((
      SELECT jsonb_agg(public.json_doi_lich(r) ORDER BY
        CASE r.status WHEN 'PENDING' THEN 0 WHEN 'APPROVED' THEN 1 ELSE 2 END,
        r."createdAt" DESC,
        r.id DESC
      )
      FROM public.yeu_cau_doi_lich r
      WHERE p_status IS NULL OR r.status = upper(p_status)
    ), '[]'::jsonb);
  END IF;

  PERFORM public.yeu_cau_vai_tro('TEACHER');
  v_tid := public.auth_teacher_id();
  RETURN coalesce((
    SELECT jsonb_agg(public.json_doi_lich(r) ORDER BY r."createdAt" DESC, r.id DESC)
    FROM public.yeu_cau_doi_lich r
    WHERE r."teacherId" = v_tid
      AND (p_status IS NULL OR r.status = upper(p_status))
  ), '[]'::jsonb);
END
$function$;

CREATE OR REPLACE FUNCTION public.doi_lich_duyet(p_id integer, p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_admin_id int := public.yeu_cau_vai_tro('ADMIN');
  v_action text := upper(btrim(coalesce(p->>'action', '')));
  v_note text := nullif(btrim(coalesce(p->>'reviewNote', '')), '');
  r public.yeu_cau_doi_lich;
  v_check jsonb;
  v_teacher_uid int;
  v_student_uids integer[];
  v_old_text text;
  v_new_text text;
  v_target_label text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));

  SELECT * INTO r FROM public.yeu_cau_doi_lich WHERE id = p_id FOR UPDATE;
  IF r.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy đơn xin hủy / dời lịch', 'P0002');
  END IF;
  IF r.status <> 'PENDING' THEN
    PERFORM public.loi('Đơn này đã được xử lý trước đó', '23505');
  END IF;
  IF v_action NOT IN ('APPROVE', 'REJECT') THEN
    PERFORM public.loi('Hành động không hợp lệ (APPROVE hoặc REJECT)');
  END IF;
  IF length(coalesce(v_note, '')) > 500 THEN
    PERFORM public.loi('Ghi chú tối đa 500 ký tự');
  END IF;

  SELECT "userId" INTO v_teacher_uid FROM public.ho_so_giao_vien WHERE id = r."teacherId";
  v_old_text := public.dinh_dang_khung_gio_vn(r."oldStartsAt", r."oldEndsAt");
  v_new_text := public.dinh_dang_khung_gio_vn(r."newStartsAt", r."newEndsAt");

  IF v_action = 'REJECT' THEN
    IF v_note IS NULL THEN
      PERFORM public.loi('Vui lòng nhập lý do từ chối đơn dời lịch');
    END IF;
    UPDATE public.yeu_cau_doi_lich
       SET status = 'REJECTED',
           "reviewedById" = v_admin_id,
           "reviewedAt" = now() AT TIME ZONE 'UTC',
           "reviewNote" = v_note,
           "updatedAt" = now() AT TIME ZONE 'UTC'
     WHERE id = r.id
     RETURNING * INTO r;

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_uid,
      format('Từ chối dời lịch #%s (%s)', r.id, v_old_text),
      format('Admin đã từ chối yêu cầu dời lịch từ (%s) sang (%s). Lý do: %s. Buổi dạy cũ vẫn giữ nguyên.', v_old_text, v_new_text, v_note)
    );
  ELSE
    -- Tái kiểm tra xung đột nguyên tử ngay trước khi ghi
    v_check := public.doi_lich_kiem_tra(jsonb_build_object(
      'scheduleKind', r."scheduleKind",
      'scheduleId', coalesce(r."theoryScheduleId", r."practiceScheduleId"),
      'newStartsAt', public.iso(r."newStartsAt"),
      'newEndsAt', public.iso(r."newEndsAt")
    ));
    IF NOT coalesce((v_check->>'canReschedule')::boolean, false) THEN
      PERFORM public.loi(coalesce(v_check->'errors'->>0, 'Không thể duyệt do khung giờ mới vừa bị xung đột'));
    END IF;

    IF r."scheduleKind" = 'THEORY' THEN
      UPDATE public.lich_ly_thuyet
         SET "startsAt" = r."newStartsAt",
             "endsAt" = r."newEndsAt",
             "updatedAt" = now() AT TIME ZONE 'UTC'
       WHERE id = r."theoryScheduleId";

      SELECT format('buổi Lý thuyết lớp %s', c.code),
             array_agg(DISTINCT hv."userId")
        INTO v_target_label, v_student_uids
        FROM public.lich_ly_thuyet t
        JOIN public.lop_hoc c ON c.id = t."classId"
        LEFT JOIN public.ghi_danh e ON e."classId" = c.id AND e.status = 'STUDYING'
        LEFT JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
       WHERE t.id = r."theoryScheduleId"
       GROUP BY c.code;
    ELSE
      UPDATE public.lich_thuc_hanh
         SET "startsAt" = r."newStartsAt",
             "endsAt" = r."newEndsAt",
             is_night_session = CASE
               WHEN coalesce(content, '') ~* '\ydat\y' THEN coalesce((v_check->>'isNightSession')::boolean, false)
               ELSE is_night_session
             END,
             "updatedAt" = now() AT TIME ZONE 'UTC'
       WHERE id = r."practiceScheduleId";

      SELECT format('buổi thực hành/DAT (%s)', u.name), ARRAY[hv."userId"]
        INTO v_target_label, v_student_uids
        FROM public.lich_thuc_hanh l
        JOIN public.ghi_danh e ON e.id = l."enrollmentId"
        JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
        JOIN public.nguoi_dung u ON u.id = hv."userId"
       WHERE l.id = r."practiceScheduleId";
    END IF;

    UPDATE public.yeu_cau_doi_lich
       SET status = 'APPROVED',
           "reviewedById" = v_admin_id,
           "reviewedAt" = now() AT TIME ZONE 'UTC',
           "reviewNote" = v_note,
           "updatedAt" = now() AT TIME ZONE 'UTC'
     WHERE id = r.id
     RETURNING * INTO r;

    -- Thông báo GV
    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_uid,
      format('Đã duyệt dời lịch #%s (%s)', r.id, v_new_text),
      format('Admin đã duyệt dời %s từ (%s) sang (%s). Thời khóa biểu của bạn và học viên đã được cập nhật.%s',
        coalesce(v_target_label, 'buổi dạy'), v_old_text, v_new_text,
        CASE WHEN v_note IS NOT NULL THEN ' Ghi chú: ' || v_note ELSE '' END)
    );

    -- Batch INSERT thông báo tới toàn bộ Học viên liên quan (1 câu SQL duy nhất)
    PERFORM public.gui_thong_bao_nhom(
      v_admin_id, v_student_uids,
      format('Thay đổi lịch học (%s)', v_new_text),
      format('Lịch %s đã được dời từ (%s) sang (%s). Lý do: %s. Vui lòng xem lại Thời khóa biểu mới.',
        coalesce(v_target_label, 'buổi học'), v_old_text, v_new_text, r.reason)
    );
  END IF;

  PERFORM public.ghi_nhat_ky(
    CASE WHEN v_action = 'APPROVE' THEN 'APPROVE_RESCHEDULE_REQUEST' ELSE 'REJECT_RESCHEDULE_REQUEST' END,
    'RescheduleRequest', r.id::text,
    jsonb_build_object('status', r.status, 'oldStartsAt', r."oldStartsAt", 'newStartsAt', r."newStartsAt", 'reviewNote', v_note)
  );
  RETURN public.json_doi_lich(r);
END
$function$;

-- 8. 1 RPC gộp duy nhất cho badge chờ duyệt trên Admin Sidebar (giảm round-trip)
CREATE OR REPLACE FUNCTION public.admin_dem_cho_duyet()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  RETURN jsonb_build_object(
    'scheduleRequests', (SELECT count(*)::int FROM public.teaching_schedule_requests WHERE status = 'PENDING'),
    'extraPractice', (SELECT count(*)::int FROM public.dang_ky_tap_them WHERE status = 'PENDING'),
    'leaveRequests', (SELECT count(*)::int FROM public.lich_ranh_giao_vien WHERE type = 'LEAVE' AND status = 'PENDING'),
    'rescheduleRequests', (SELECT count(*)::int FROM public.yeu_cau_doi_lich WHERE status = 'PENDING')
  );
END
$function$;

-- Grants
GRANT EXECUTE ON FUNCTION public.gui_thong_bao_nhom(integer, integer[], text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.gui_thong_bao_tat_ca_admin(integer, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lich_ranh_duyet(integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_kiem_tra(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_tao(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_huy(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_danh_sach(boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_duyet(integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_dem_cho_duyet() TO authenticated;
