-- ============================================================================
-- TỐI ƯU HIỆU NĂNG KIỂM TRA XUNG ĐỘT DỜI LỊCH + VÁ TOÀN BỘ RÀNG BUỘC ĐĂNG KÝ / DUYỆT LỊCH DẠY
--   1. Thêm partial indexes cho kiểm tra phòng học & đơn PENDING.
--   2. Đồng bộ mốc buổi học buoi_trong_ngay_vn(): chiều/tối cắt tại 17:30 (khớp lưới TKB).
--   3. Tối ưu phong_lt_xung_dot_buoi() & doi_lich_kiem_tra(): gộp 11 SELECT tuần tự thành
--      1 câu SQL CTE duy nhất dùng tsrange && (tận dụng GiST index).
--   4. Sửa lỗi lệch chuẩn hóa tên phòng ('Phòng học 101/102/103') trong dk_lich_day_tuy_chon_gv,
--      dk_lich_day_tao, dk_lich_day_kiem_tra, dk_lich_day_duyet.
--   5. Bổ sung đầy đủ ràng buộc quá khứ (startsAt >= now()), cùng ngày VN, nghỉ phép APPROVED,
--      khóa ngày cũ đã dời lịch, xung đột lớp/học viên/đơn PENDING, chặn Học Online khi còn phòng,
--      kiểm tra link https://, kiểm tra GV isActive, giới hạn reviewNote, và batch thông báo.
-- ============================================================================

-- 1. Partial indexes hỗ trợ O(log N) cho kiểm tra phòng & đơn chờ duyệt
CREATE INDEX IF NOT EXISTS idx_lt_active_room_norm
  ON public.lich_ly_thuyet (public.chuan_hoa_phong_lt(room), "startsAt", "endsAt")
  WHERE status <> 'CANCELLED' AND room IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tsr_pending_theory_room_norm
  ON public.teaching_schedule_requests (public.chuan_hoa_phong_lt("requestedRoom"), "startsAt", "endsAt")
  WHERE status = 'PENDING' AND "sessionType" = 'THEORY' AND "requestedRoom" IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tsr_pending_enrollment_starts
  ON public.teaching_schedule_requests ("enrollmentId", "startsAt", "endsAt")
  WHERE status = 'PENDING' AND "enrollmentId" IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tsr_pending_class_starts
  ON public.teaching_schedule_requests ("classId", "startsAt", "endsAt")
  WHERE status = 'PENDING' AND "classId" IS NOT NULL;

-- 2. Đồng bộ mốc buổi học giờ VN: Sáng (<12:00), Chiều (12:00 - <17:30), Tối (>=17:30)
CREATE OR REPLACE FUNCTION public.buoi_trong_ngay_vn(p_ts timestamp without time zone)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN (extract(hour FROM vn)::int * 60 + extract(minute FROM vn)::int) < 12 * 60 THEN 'MORNING'
    WHEN (extract(hour FROM vn)::int * 60 + extract(minute FROM vn)::int) < 17 * 60 + 30 THEN 'AFTERNOON'
    ELSE 'EVENING'
  END
  FROM (SELECT (p_ts AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh' AS vn) s
$function$;

-- 3. Tối ưu kiểm tra xung đột phòng học Lý thuyết theo buổi (dùng tsrange && + index chuẩn hóa)
CREATE OR REPLACE FUNCTION public.phong_lt_xung_dot_buoi(
  p_room text,
  p_starts timestamp without time zone,
  p_ends timestamp without time zone,
  p_exclude_req_id integer DEFAULT NULL::integer,
  p_exclude_lt_id integer DEFAULT NULL::integer
)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH target AS (
    SELECT
      public.chuan_hoa_phong_lt(p_room) AS room_key,
      ((p_starts AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS vn_date,
      public.buoi_trong_ngay_vn(p_starts) AS buoi,
      tsrange(p_starts, p_ends) AS tr
  ),
  conflicts AS (
    SELECT
      1 AS prio,
      format('Đang có lớp %s (%s)', cl.code, public.dinh_dang_khung_gio_vn(lt."startsAt", lt."endsAt")) AS reason
    FROM public.lich_ly_thuyet lt
    JOIN public.lop_hoc cl ON cl.id = lt."classId"
    CROSS JOIN target t
    WHERE NOT public.la_phong_online_du_phong(p_room)
      AND lt.status <> 'CANCELLED'
      AND (p_exclude_lt_id IS NULL OR lt.id <> p_exclude_lt_id)
      AND lt.room IS NOT NULL
      AND public.chuan_hoa_phong_lt(lt.room) = t.room_key
      AND (
        tsrange(lt."startsAt", lt."endsAt") && t.tr
        OR (
          ((lt."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = t.vn_date
          AND public.buoi_trong_ngay_vn(lt."startsAt") = t.buoi
        )
      )
    UNION ALL
    SELECT
      2 AS prio,
      format('GV %s đã đăng ký chờ duyệt #%s (%s)', coalesce(u.name, 'khác'), rq.id, public.dinh_dang_khung_gio_vn(rq."startsAt", rq."endsAt")) AS reason
    FROM public.teaching_schedule_requests rq
    JOIN public.ho_so_giao_vien gv ON gv.id = rq."teacherId"
    JOIN public.nguoi_dung u ON u.id = gv."userId"
    CROSS JOIN target t
    WHERE NOT public.la_phong_online_du_phong(p_room)
      AND rq."sessionType" = 'THEORY'
      AND rq.status = 'PENDING'
      AND (p_exclude_req_id IS NULL OR rq.id <> p_exclude_req_id)
      AND rq."requestedRoom" IS NOT NULL
      AND public.chuan_hoa_phong_lt(rq."requestedRoom") = t.room_key
      AND (
        tsrange(rq."startsAt", rq."endsAt") && t.tr
        OR (
          ((rq."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = t.vn_date
          AND public.buoi_trong_ngay_vn(rq."startsAt") = t.buoi
        )
      )
  )
  SELECT reason FROM conflicts ORDER BY prio ASC LIMIT 1
$function$;

-- 4. Tối ưu public.doi_lich_kiem_tra: gộp 11 SELECT tuần tự -> 1 truy vấn CTE dùng GiST tsrange &&
CREATE OR REPLACE FUNCTION public.doi_lich_kiem_tra(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_role text := public.auth_role();
  v_caller_tid int;
  v_kind text := upper(btrim(coalesce(p->>'scheduleKind', '')));
  v_sid int := nullif(btrim(coalesce(p->>'scheduleId', '')), '')::int;
  v_new_start timestamp without time zone;
  v_new_end timestamp without time zone;
  v_new_start_vn timestamp without time zone;
  v_new_end_vn timestamp without time zone;
  v_now_utc timestamp without time zone := now() AT TIME ZONE 'UTC';
  v_today_vn date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  v_tr tsrange;
  v_pre_errors text[] := ARRAY[]::text[];
  v_found boolean := false;
  v_owner_tid int;
  v_db_errors text[];
  v_db_warnings text[];
  v_is_night boolean := false;
  v_all_errors text[];
BEGIN
  IF v_role NOT IN ('TEACHER', 'ADMIN') THEN
    PERFORM public.loi('Không có quyền truy cập', '42501');
  END IF;
  IF v_role = 'TEACHER' THEN
    v_caller_tid := public.auth_teacher_id();
    IF v_caller_tid IS NULL THEN
      PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501');
    END IF;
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
    v_pre_errors := array_append(v_pre_errors, 'Thời lượng mỗi buổi dạy không vượt quá 12 giờ');
  END IF;

  v_new_start_vn := (v_new_start AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_new_end_vn := (v_new_end AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';

  IF v_new_start_vn::date <> v_new_end_vn::date THEN
    v_pre_errors := array_append(v_pre_errors, 'Buổi dạy mới phải bắt đầu và kết thúc trong cùng một ngày');
  END IF;
  IF v_new_start_vn::date < v_today_vn THEN
    v_pre_errors := array_append(v_pre_errors, 'Không thể dời lịch về ngày trong quá khứ');
  ELSIF v_new_start < v_now_utc THEN
    v_pre_errors := array_append(v_pre_errors, 'Khung giờ dời mới đã qua thời điểm hiện tại');
  END IF;

  v_tr := tsrange(v_new_start, v_new_end);

  IF v_kind = 'THEORY' THEN
    WITH target AS (
      SELECT
        t.id, t."teacherId" AS tid, t."classId" AS cid, t."startsAt", t."endsAt", t.room,
        c.code AS cls_code, c.status AS cls_status, c."startDate" AS cls_start, c."endDate" AS cls_end
      FROM public.lich_ly_thuyet t
      LEFT JOIN public.lop_hoc c ON c.id = t."classId"
      WHERE t.id = v_sid AND t.status <> 'CANCELLED'
    ),
    errs AS (
      SELECT msg FROM (
        SELECT 'Khung giờ mới phải khác khung giờ hiện tại' AS msg
          FROM target tg WHERE tg."startsAt" = v_new_start AND tg."endsAt" = v_new_end
        UNION ALL
        SELECT format('Khóa %s hiện không hoạt động (%s)', tg.cls_code, tg.cls_status)
          FROM target tg WHERE tg.cls_status IS NOT NULL AND tg.cls_status NOT IN ('OPEN', 'IN_PROGRESS')
        UNION ALL
        SELECT format('Ngày dời (%s) sớm hơn ngày khai giảng khóa (%s)', to_char(v_new_start_vn::date, 'DD/MM/YYYY'), to_char(tg.cls_start, 'DD/MM/YYYY'))
          FROM target tg WHERE tg.cls_start IS NOT NULL AND v_new_start_vn::date < tg.cls_start
        UNION ALL
        SELECT format('Ngày dời (%s) vượt quá ngày kết thúc khóa (%s)', to_char(v_new_start_vn::date, 'DD/MM/YYYY'), to_char(tg.cls_end, 'DD/MM/YYYY'))
          FROM target tg WHERE tg.cls_end IS NOT NULL AND v_new_start_vn::date > tg.cls_end
        UNION ALL
        SELECT (
          SELECT format('Lớp đã có buổi Lý thuyết #%s (%s)', x.id, public.dinh_dang_khung_gio_vn(x."startsAt", x."endsAt"))
          FROM public.lich_ly_thuyet x
          WHERE x.id <> tg.id AND x.status <> 'CANCELLED' AND x."classId" = tg.cid
            AND tsrange(x."startsAt", x."endsAt") && v_tr
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Học viên %s thuộc lớp này đã có lịch thực hành (%s)', u.name, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt"))
          FROM public.lich_thuc_hanh l
          JOIN public.ghi_danh e ON e.id = l."enrollmentId"
          JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
          JOIN public.nguoi_dung u ON u.id = hv."userId"
          WHERE e."classId" = tg.cid AND l.status <> 'CANCELLED'
            AND tsrange(l."startsAt", l."endsAt") && v_tr
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Phòng %s bị trùng: %s', tg.room, rc)
          FROM (SELECT public.phong_lt_xung_dot_buoi(tg.room, v_new_start, v_new_end, NULL, tg.id) AS rc) r
          WHERE tg.room IS NOT NULL AND btrim(tg.room) <> '' AND r.rc IS NOT NULL
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Bạn đã được duyệt nghỉ phép vào khung giờ này (%s)', public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt"))
          FROM public.lich_ranh_giao_vien a
          WHERE a."teacherId" = tg.tid AND a.type = 'LEAVE' AND a.status = 'APPROVED'
            AND a."startsAt" < v_new_end AND a."endsAt" > v_new_start
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Bạn đã báo bận / dời lịch cũ khỏi khung giờ này (%s — %s)', public.dinh_dang_khung_gio_vn(d."oldStartsAt", d."oldEndsAt"), d.reason)
          FROM public.yeu_cau_doi_lich d
          WHERE d."teacherId" = tg.tid AND d.status = 'APPROVED'
            AND d."oldStartsAt" < v_new_end AND d."oldEndsAt" > v_new_start
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Giáo viên đã có buổi Lý thuyết #%s (%s)', x.id, public.dinh_dang_khung_gio_vn(x."startsAt", x."endsAt"))
          FROM public.lich_ly_thuyet x
          WHERE x."teacherId" = tg.tid AND x.status <> 'CANCELLED' AND x.id <> tg.id
            AND tsrange(x."startsAt", x."endsAt") && v_tr
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Giáo viên đã có buổi thực hành/DAT #%s (%s)', l.id, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt"))
          FROM public.lich_thuc_hanh l
          WHERE l."teacherId" = tg.tid AND l.status <> 'CANCELLED'
            AND tsrange(l."startsAt", l."endsAt") && v_tr
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Giáo viên đã có đơn đăng ký lịch dạy #%s đang chờ duyệt trùng khung giờ này', rq.id)
          FROM public.teaching_schedule_requests rq
          WHERE rq."teacherId" = tg.tid AND rq.status = 'PENDING'
            AND rq."startsAt" < v_new_end AND rq."endsAt" > v_new_start
          LIMIT 1
        ) FROM target tg
      ) s WHERE msg IS NOT NULL
    ),
    warns AS (
      SELECT format('Bạn đang có đơn xin nghỉ phép CHỜ DUYỆT trùng khung giờ này (%s)', public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt")) AS msg
      FROM target tg
      JOIN public.lich_ranh_giao_vien a ON a."teacherId" = tg.tid
      WHERE a.type = 'LEAVE' AND a.status = 'PENDING'
        AND a."startsAt" < v_new_end AND a."endsAt" > v_new_start
      LIMIT 1
    )
    SELECT
      (tg.id IS NOT NULL),
      tg.tid,
      coalesce((SELECT array_agg(msg) FROM errs), ARRAY[]::text[]),
      coalesce((SELECT array_agg(msg) FROM warns), ARRAY[]::text[]),
      false
    INTO v_found, v_owner_tid, v_db_errors, v_db_warnings, v_is_night
    FROM (SELECT 1) dummy
    LEFT JOIN target tg ON true;

    IF NOT coalesce(v_found, false) THEN
      RETURN jsonb_build_object('canReschedule', false, 'errors', jsonb_build_array('Không tìm thấy buổi Lý thuyết hoặc buổi đã bị hủy'), 'warnings', '[]'::jsonb, 'isNightSession', false);
    END IF;
  ELSE
    WITH target AS (
      SELECT
        l.id, l."teacherId" AS tid, l."enrollmentId" AS eid, l."vehicleId" AS vid,
        l."startsAt", l."endsAt", l.content,
        e."classId" AS cid,
        c.code AS cls_code, c.status AS cls_status, c."startDate" AS cls_start, c."endDate" AS cls_end
      FROM public.lich_thuc_hanh l
      LEFT JOIN public.ghi_danh e ON e.id = l."enrollmentId"
      LEFT JOIN public.lop_hoc c ON c.id = e."classId"
      WHERE l.id = v_sid AND l.status <> 'CANCELLED'
    ),
    errs AS (
      SELECT msg FROM (
        SELECT 'Khung giờ mới phải khác khung giờ hiện tại' AS msg
          FROM target tg WHERE tg."startsAt" = v_new_start AND tg."endsAt" = v_new_end
        UNION ALL
        SELECT format('Khóa %s hiện không hoạt động (%s)', tg.cls_code, tg.cls_status)
          FROM target tg WHERE tg.cls_status IS NOT NULL AND tg.cls_status NOT IN ('OPEN', 'IN_PROGRESS')
        UNION ALL
        SELECT format('Ngày dời (%s) sớm hơn ngày khai giảng khóa (%s)', to_char(v_new_start_vn::date, 'DD/MM/YYYY'), to_char(tg.cls_start, 'DD/MM/YYYY'))
          FROM target tg WHERE tg.cls_start IS NOT NULL AND v_new_start_vn::date < tg.cls_start
        UNION ALL
        SELECT format('Ngày dời (%s) vượt quá ngày kết thúc khóa (%s)', to_char(v_new_start_vn::date, 'DD/MM/YYYY'), to_char(tg.cls_end, 'DD/MM/YYYY'))
          FROM target tg WHERE tg.cls_end IS NOT NULL AND v_new_start_vn::date > tg.cls_end
        UNION ALL
        SELECT (
          SELECT format('Học viên đã có lịch thực hành/DAT #%s (%s)', l.id, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt"))
          FROM public.lich_thuc_hanh l
          WHERE l.id <> tg.id AND l.status <> 'CANCELLED' AND l."enrollmentId" = tg.eid
            AND tsrange(l."startsAt", l."endsAt") && v_tr
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Lớp của học viên đã có buổi Lý thuyết #%s (%s)', t.id, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt"))
          FROM public.lich_ly_thuyet t
          WHERE tg.cid IS NOT NULL AND t."classId" = tg.cid AND t.status <> 'CANCELLED'
            AND tsrange(t."startsAt", t."endsAt") && v_tr
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Xe tập lái đã có lịch #%s cùng GV %s (%s)', l.id, u.name, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt"))
          FROM public.lich_thuc_hanh l
          JOIN public.ho_so_giao_vien gv ON gv.id = l."teacherId"
          JOIN public.nguoi_dung u ON u.id = gv."userId"
          WHERE tg.vid IS NOT NULL AND l.id <> tg.id AND l.status <> 'CANCELLED' AND l."vehicleId" = tg.vid
            AND tsrange(l."startsAt", l."endsAt") && v_tr
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Bạn đã được duyệt nghỉ phép vào khung giờ này (%s)', public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt"))
          FROM public.lich_ranh_giao_vien a
          WHERE a."teacherId" = tg.tid AND a.type = 'LEAVE' AND a.status = 'APPROVED'
            AND a."startsAt" < v_new_end AND a."endsAt" > v_new_start
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Bạn đã báo bận / dời lịch cũ khỏi khung giờ này (%s — %s)', public.dinh_dang_khung_gio_vn(d."oldStartsAt", d."oldEndsAt"), d.reason)
          FROM public.yeu_cau_doi_lich d
          WHERE d."teacherId" = tg.tid AND d.status = 'APPROVED'
            AND d."oldStartsAt" < v_new_end AND d."oldEndsAt" > v_new_start
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Giáo viên đã có buổi Lý thuyết #%s (%s)', t.id, public.dinh_dang_khung_gio_vn(t."startsAt", t."endsAt"))
          FROM public.lich_ly_thuyet t
          WHERE t."teacherId" = tg.tid AND t.status <> 'CANCELLED'
            AND tsrange(t."startsAt", t."endsAt") && v_tr
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Giáo viên đã có buổi thực hành/DAT #%s (%s)', l.id, public.dinh_dang_khung_gio_vn(l."startsAt", l."endsAt"))
          FROM public.lich_thuc_hanh l
          WHERE l."teacherId" = tg.tid AND l.status <> 'CANCELLED' AND l.id <> tg.id
            AND tsrange(l."startsAt", l."endsAt") && v_tr
          LIMIT 1
        ) FROM target tg
        UNION ALL
        SELECT (
          SELECT format('Giáo viên đã có đơn đăng ký lịch dạy #%s đang chờ duyệt trùng khung giờ này', rq.id)
          FROM public.teaching_schedule_requests rq
          WHERE rq."teacherId" = tg.tid AND rq.status = 'PENDING'
            AND rq."startsAt" < v_new_end AND rq."endsAt" > v_new_start
          LIMIT 1
        ) FROM target tg
      ) s WHERE msg IS NOT NULL
    ),
    warns AS (
      SELECT format('Bạn đang có đơn xin nghỉ phép CHỜ DUYỆT trùng khung giờ này (%s)', public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt")) AS msg
      FROM target tg
      JOIN public.lich_ranh_giao_vien a ON a."teacherId" = tg.tid
      WHERE a.type = 'LEAVE' AND a.status = 'PENDING'
        AND a."startsAt" < v_new_end AND a."endsAt" > v_new_start
      LIMIT 1
    )
    SELECT
      (tg.id IS NOT NULL),
      tg.tid,
      coalesce((SELECT array_agg(msg) FROM errs), ARRAY[]::text[]),
      coalesce((SELECT array_agg(msg) FROM warns), ARRAY[]::text[]),
      CASE WHEN tg.id IS NOT NULL THEN public.la_buoi_chay_dem(v_new_start, v_new_end, tg.content, NULL) ELSE false END
    INTO v_found, v_owner_tid, v_db_errors, v_db_warnings, v_is_night
    FROM (SELECT 1) dummy
    LEFT JOIN target tg ON true;

    IF NOT coalesce(v_found, false) THEN
      RETURN jsonb_build_object('canReschedule', false, 'errors', jsonb_build_array('Không tìm thấy buổi Thực hành/DAT hoặc buổi đã bị hủy'), 'warnings', '[]'::jsonb, 'isNightSession', false);
    END IF;
  END IF;

  IF v_role = 'TEACHER' AND v_owner_tid <> v_caller_tid THEN
    PERFORM public.loi('Bạn chỉ được dời buổi dạy của chính mình', '42501');
  END IF;

  v_all_errors := v_pre_errors || coalesce(v_db_errors, ARRAY[]::text[]);

  RETURN jsonb_build_object(
    'canReschedule', coalesce(array_length(v_all_errors, 1), 0) = 0,
    'errors', to_jsonb(v_all_errors),
    'warnings', to_jsonb(coalesce(v_db_warnings, ARRAY[]::text[])),
    'isNightSession', coalesce(v_is_night, false)
  );
END
$function$;

-- 5. Sửa tên phòng và bộ lọc bookedTheorySlots trong dk_lich_day_tuy_chon_gv
CREATE OR REPLACE FUNCTION public.dk_lich_day_tuy_chon_gv()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_teacher_id integer;
BEGIN
  PERFORM public.yeu_cau_vai_tro('TEACHER');
  v_teacher_id := public.auth_teacher_id();
  IF v_teacher_id IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501');
  END IF;

  RETURN jsonb_build_object(
    'rooms', jsonb_build_array('Phòng học 101', 'Phòng học 102', 'Phòng học 103'),
    'bookedTheorySlots', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'date', s.vn_date::text,
          'session', s.buoi,
          'room', s.room_name,
          'source', s.source,
          'isMine', s.is_mine
        )
      )
      FROM (
        SELECT DISTINCT
          ((lt."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS vn_date,
          public.buoi_trong_ngay_vn(lt."startsAt") AS buoi,
          public.ten_phong_online_lt(lt.room) AS room_name,
          'SCHEDULED'::text AS source,
          (lt."teacherId" = v_teacher_id) AS is_mine
        FROM public.lich_ly_thuyet lt
        WHERE lt.status <> 'CANCELLED'
          AND lt.room IS NOT NULL
          AND public.chuan_hoa_phong_lt(lt.room) IN ('phòng học 101', 'phòng học 102', 'phòng học 103')
          AND lt."endsAt" >= (now() AT TIME ZONE 'UTC') - interval '1 day'
        UNION
        SELECT DISTINCT
          ((rq."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS vn_date,
          public.buoi_trong_ngay_vn(rq."startsAt") AS buoi,
          public.ten_phong_online_lt(rq."requestedRoom") AS room_name,
          'PENDING'::text AS source,
          (rq."teacherId" = v_teacher_id) AS is_mine
        FROM public.teaching_schedule_requests rq
        WHERE rq."sessionType" = 'THEORY'
          AND rq.status = 'PENDING'
          AND rq."requestedRoom" IS NOT NULL
          AND public.chuan_hoa_phong_lt(rq."requestedRoom") IN ('phòng học 101', 'phòng học 102', 'phòng học 103')
          AND rq."endsAt" >= (now() AT TIME ZONE 'UTC') - interval '1 day'
      ) s
    ), '[]'::jsonb),
    'classes', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', c.id,
          'code', c.code,
          'name', c.name,
          'licenseClassCode', c."licenseClassCode",
          'transmission', c.transmission,
          'status', c.status,
          'startDate', c."startDate"::text,
          'endDate', c."endDate"::text,
          'hasMyStudents', EXISTS (
            SELECT 1
            FROM public.ghi_danh e
            JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL
            WHERE e."classId" = c.id AND pc."teacherId" = v_teacher_id AND e.status = 'STUDYING'
          )
        )
        ORDER BY
          EXISTS (
            SELECT 1
            FROM public.ghi_danh e
            JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL
            WHERE e."classId" = c.id AND pc."teacherId" = v_teacher_id AND e.status = 'STUDYING'
          ) DESC,
          c."startDate" DESC,
          c.id DESC
      )
      FROM public.lop_hoc c
      WHERE c.status IN ('OPEN', 'IN_PROGRESS')
    ), '[]'::jsonb),
    'enrollments', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'studentName', u.name,
          'licenseClassCode', k."licenseClassCode",
          'transmission', k.transmission,
          'classId', c.id,
          'classCode', c.code,
          'className', c.name,
          'courseStartDate', c."startDate"::text,
          'courseEndDate', c."endDate"::text
        )
        ORDER BY c."startDate" DESC, u.name ASC
      )
      FROM public.phan_cong_giao_vien pc
      JOIN public.ghi_danh e ON e.id = pc."enrollmentId"
      JOIN public.lop_hoc c ON c.id = e."classId"
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
      JOIN public.nguoi_dung u ON u.id = hv."userId"
      JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
      JOIN public.khoa_hoc k ON k.id = hs."courseId"
      WHERE pc."teacherId" = v_teacher_id
        AND pc."endedAt" IS NULL
        AND e.status = 'STUDYING'
        AND c.status IN ('OPEN', 'IN_PROGRESS')
        AND public.ho_so_da_kich_hoat(e."registrationId")
    ), '[]'::jsonb),
    'vehicles', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', v.id,
          'plate', v.plate,
          'licenseClassCode', v."licenseClassCode",
          'transmission', v.transmission,
          'note', v.note
        )
        ORDER BY v."licenseClassCode", v.transmission, v.plate
      )
      FROM public.xe_tap_lai v
      WHERE v."isActive" = true
    ), '[]'::jsonb)
  );
END
$function$;

-- 6. Siết đủ ràng buộc cho dk_lich_day_tao (quá khứ, cùng ngày, phòng 101/102/103, nghỉ phép, khóa ngày cũ, trùng lớp/HV/đơn PENDING, batch notif)
CREATE OR REPLACE FUNCTION public.dk_lich_day_tao(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id integer := public.yeu_cau_vai_tro('TEACHER');
  v_teacher_id integer := public.auth_teacher_id();
  v_teacher_name text;
  v_teacher_active boolean;
  v_type text := upper(btrim(coalesce(p->>'sessionType', '')));
  v_class_id integer := NULL;
  v_enrollment_id integer := NULL;
  v_room text := NULL;
  v_vehicle_id integer := NULL;
  v_note text := nullif(btrim(coalesce(p->>'teacherNote', '')), '');
  v_start timestamp without time zone;
  v_end timestamp without time zone;
  v_start_vn timestamp without time zone;
  v_end_vn timestamp without time zone;
  v_tr tsrange;
  v_target_label text;
  v_conflict record;
  v_room_conflict text;
  v_free_rooms text;
  v_lock_reason text;
  v_vn_date date;
  v_buoi text;
  v_req public.teaching_schedule_requests;
  v_vehicle_ok boolean;
  v_enr_class_id integer;
  v_is_night boolean := false;
BEGIN
  IF v_teacher_id IS NULL THEN
    PERFORM public.loi('Không tìm thấy hồ sơ giáo viên', '42501');
  END IF;

  SELECT name, "isActive" INTO v_teacher_name, v_teacher_active
    FROM public.nguoi_dung WHERE id = v_user_id;
  IF NOT coalesce(v_teacher_active, false) THEN
    PERFORM public.loi('Tài khoản giáo viên đang bị khóa', '42501');
  END IF;

  IF v_type NOT IN ('THEORY', 'PRACTICE', 'SA_HINH', 'DAT') THEN
    PERFORM public.loi('Loại buổi dạy không hợp lệ');
  END IF;

  v_start := (p->>'startsAt')::timestamptz AT TIME ZONE 'UTC';
  v_end := (p->>'endsAt')::timestamptz AT TIME ZONE 'UTC';
  IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN
    PERFORM public.loi('Giờ kết thúc phải sau giờ bắt đầu');
  END IF;
  IF extract(epoch FROM (v_end - v_start)) > 12 * 3600 THEN
    PERFORM public.loi('Một buổi dạy không được vượt quá 12 giờ');
  END IF;
  IF v_start < (now() AT TIME ZONE 'UTC') THEN
    PERFORM public.loi('Không thể đăng ký lịch dạy cho ngày/giờ đã qua thời điểm hiện tại');
  END IF;

  v_start_vn := (v_start AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  v_end_vn := (v_end AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  IF v_start_vn::date <> v_end_vn::date THEN
    PERFORM public.loi('Buổi dạy phải bắt đầu và kết thúc trong cùng một ngày');
  END IF;

  IF length(coalesce(v_note, '')) > 1000 THEN
    PERFORM public.loi('Ghi chú tối đa 1000 ký tự');
  END IF;

  v_tr := tsrange(v_start, v_end);
  PERFORM pg_advisory_xact_lock(hashtext('phong_lt_dk'));

  IF v_type = 'THEORY' THEN
    v_class_id := nullif(btrim(coalesce(p->>'classId', '')), '')::integer;
    IF v_class_id IS NULL THEN
      PERFORM public.loi('Vui lòng chọn khóa/lớp học cho buổi Lý thuyết');
    END IF;
    PERFORM public.kiem_khoa_dang_hoat_dong(v_class_id, v_start, v_end);
    SELECT code || ' - ' || name INTO v_target_label FROM public.lop_hoc WHERE id = v_class_id;

    v_room := public.ten_phong_online_lt(nullif(btrim(coalesce(p->>'requestedRoom', '')), ''));
    IF v_room IS NOT NULL
       AND NOT public.la_phong_online_du_phong(v_room)
       AND public.chuan_hoa_phong_lt(v_room) NOT IN ('phòng học 101', 'phòng học 102', 'phòng học 103') THEN
      PERFORM public.loi('Phòng học dự kiến không thuộc danh sách phòng quy định (Phòng học 101, 102, 103 hoặc Học Online)');
    END IF;

    v_vn_date := v_start_vn::date;
    v_buoi := public.buoi_trong_ngay_vn(v_start);

    SELECT string_agg(rm, ', ') INTO v_free_rooms
    FROM unnest(ARRAY['Phòng học 101', 'Phòng học 102', 'Phòng học 103']) AS rm
    WHERE public.phong_lt_xung_dot_buoi(rm, v_start, v_end) IS NULL;

    IF v_free_rooms IS NULL THEN
      IF v_room IS NULL OR NOT public.la_phong_online_du_phong(v_room) THEN
        PERFORM public.loi(
          format(
            'Cả 3 phòng (101, 102, 103) đều đã có giáo viên đăng ký trong %s ngày %s. Bắt buộc phải chọn tạo phòng Học Online.',
            public.ten_buoi_vn(v_buoi),
            to_char(v_vn_date, 'DD/MM/YYYY')
          ),
          '23505'
        );
      END IF;
    ELSIF public.la_phong_online_du_phong(v_room) THEN
      PERFORM public.loi(
        format(
          'Vẫn còn phòng trống trong %s ngày %s (%s). Vui lòng đăng ký phòng trống trước khi tạo phòng Học Online.',
          public.ten_buoi_vn(v_buoi),
          to_char(v_vn_date, 'DD/MM/YYYY'),
          v_free_rooms
        )
      );
    ELSIF v_room IS NOT NULL THEN
      v_room_conflict := public.phong_lt_xung_dot_buoi(v_room, v_start, v_end);
      IF v_room_conflict IS NOT NULL THEN
        PERFORM public.loi(
          format(
            '%s đã được đăng ký trong %s ngày %s (%s). Vui lòng chọn phòng trống khác: %s.',
            v_room,
            public.ten_buoi_vn(v_buoi),
            to_char(v_vn_date, 'DD/MM/YYYY'),
            v_room_conflict,
            v_free_rooms
          ),
          '23505'
        );
      END IF;
    END IF;

    -- Chặn xung đột phía lớp học
    SELECT id INTO v_conflict
      FROM public.lich_ly_thuyet
     WHERE "classId" = v_class_id AND status <> 'CANCELLED'
       AND tsrange("startsAt", "endsAt") && v_tr
     LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi('Lớp học đã có buổi Lý thuyết #' || v_conflict.id || ' trùng khung giờ này', '23505');
    END IF;

    SELECT th.id INTO v_conflict
      FROM public.lich_thuc_hanh th
      JOIN public.ghi_danh e ON e.id = th."enrollmentId"
     WHERE e."classId" = v_class_id AND th.status <> 'CANCELLED'
       AND tsrange(th."startsAt", th."endsAt") && v_tr
     LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi('Học viên trong lớp đã có lịch Thực hành/DAT #' || v_conflict.id || ' trùng khung giờ này', '23505');
    END IF;

    SELECT id INTO v_conflict
      FROM public.teaching_schedule_requests
     WHERE "classId" = v_class_id AND status = 'PENDING'
       AND "startsAt" < v_end AND "endsAt" > v_start
     LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi('Lớp này đã có đơn đăng ký lịch dạy #' || v_conflict.id || ' đang chờ duyệt trùng khung giờ', '23505');
    END IF;
  ELSE
    v_enrollment_id := nullif(btrim(coalesce(p->>'enrollmentId', '')), '')::integer;
    IF v_enrollment_id IS NULL THEN
      PERFORM public.loi('Vui lòng chọn học viên cho buổi ' || public.ten_loai_buoi_day(v_type));
    END IF;

    SELECT e."classId", u.name || ' (Hạng ' || k."licenseClassCode" || ' - ' || CASE k.transmission WHEN 'AUTO' THEN 'Số tự động' ELSE 'Số sàn' END || ')'
    INTO v_enr_class_id, v_target_label
    FROM public.ghi_danh e
    JOIN public.phan_cong_giao_vien pc ON pc."enrollmentId" = e.id AND pc."endedAt" IS NULL
    JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
    JOIN public.nguoi_dung u ON u.id = hv."userId"
    JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
    JOIN public.khoa_hoc k ON k.id = hs."courseId"
    WHERE e.id = v_enrollment_id
      AND pc."teacherId" = v_teacher_id
      AND e.status = 'STUDYING'
      AND public.ho_so_da_kich_hoat(e."registrationId");

    IF v_target_label IS NULL THEN
      PERFORM public.loi('Học viên không thuộc danh sách phụ trách, không ở trạng thái đang học hoặc chưa hoàn tất học phí (BR-27)');
    END IF;

    PERFORM public.kiem_khoa_dang_hoat_dong(v_enr_class_id, v_start, v_end);

    v_vehicle_id := nullif(btrim(coalesce(p->>'requestedVehicleId', '')), '')::integer;
    IF v_vehicle_id IS NOT NULL THEN
      SELECT (v."isActive" AND v."licenseClassCode" = k."licenseClassCode" AND v.transmission = k.transmission)
      INTO v_vehicle_ok
      FROM public.xe_tap_lai v,
           public.ghi_danh e
           JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
           JOIN public.khoa_hoc k ON k.id = hs."courseId"
      WHERE v.id = v_vehicle_id AND e.id = v_enrollment_id;
      IF NOT coalesce(v_vehicle_ok, false) THEN
        PERFORM public.loi('Xe dự kiến không hoạt động hoặc không khớp hạng/hộp số của học viên');
      END IF;
    END IF;

    -- Chặn xung đột phía học viên
    SELECT id INTO v_conflict
      FROM public.lich_thuc_hanh
     WHERE "enrollmentId" = v_enrollment_id AND status <> 'CANCELLED'
       AND tsrange("startsAt", "endsAt") && v_tr
     LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi('Học viên đã có lịch Thực hành/DAT #' || v_conflict.id || ' trùng khung giờ này', '23505');
    END IF;

    IF v_enr_class_id IS NOT NULL THEN
      SELECT id INTO v_conflict
        FROM public.lich_ly_thuyet
       WHERE "classId" = v_enr_class_id AND status <> 'CANCELLED'
         AND tsrange("startsAt", "endsAt") && v_tr
       LIMIT 1;
      IF FOUND THEN
        PERFORM public.loi('Lớp của học viên đã có buổi Lý thuyết #' || v_conflict.id || ' trùng khung giờ này', '23505');
      END IF;
    END IF;

    SELECT id INTO v_conflict
      FROM public.teaching_schedule_requests
     WHERE "enrollmentId" = v_enrollment_id AND status = 'PENDING'
       AND "startsAt" < v_end AND "endsAt" > v_start
     LIMIT 1;
    IF FOUND THEN
      PERFORM public.loi('Học viên này đã có đơn đăng ký lịch dạy #' || v_conflict.id || ' đang chờ duyệt trùng khung giờ', '23505');
    END IF;
  END IF;

  -- Chặn xung đột phía giáo viên (lịch chính thức, đơn chờ duyệt, nghỉ phép đã duyệt, khung giờ cũ đã dời lịch)
  SELECT 'Lý thuyết #' || id || ' (' || public.dinh_dang_khung_gio_vn("startsAt", "endsAt") || ')' AS label
  INTO v_conflict
  FROM public.lich_ly_thuyet
  WHERE "teacherId" = v_teacher_id AND status <> 'CANCELLED' AND tsrange("startsAt", "endsAt") && v_tr
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi('Bạn đã có lịch dạy ' || v_conflict.label || ' trùng khung giờ này', '23505');
  END IF;

  SELECT 'Thực hành #' || id || ' (' || public.dinh_dang_khung_gio_vn("startsAt", "endsAt") || ')' AS label
  INTO v_conflict
  FROM public.lich_thuc_hanh
  WHERE "teacherId" = v_teacher_id AND status <> 'CANCELLED' AND tsrange("startsAt", "endsAt") && v_tr
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi('Bạn đã có lịch dạy ' || v_conflict.label || ' trùng khung giờ này', '23505');
  END IF;

  SELECT id INTO v_conflict
  FROM public.teaching_schedule_requests
  WHERE "teacherId" = v_teacher_id AND status = 'PENDING' AND "startsAt" < v_end AND "endsAt" > v_start
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi('Bạn đã gửi yêu cầu #' || v_conflict.id || ' đang chờ duyệt trùng khung giờ này', '23505');
  END IF;

  SELECT id INTO v_conflict
  FROM public.lich_ranh_giao_vien
  WHERE "teacherId" = v_teacher_id AND type = 'LEAVE' AND status = 'APPROVED'
    AND "startsAt" < v_end AND "endsAt" > v_start
  LIMIT 1;
  IF FOUND THEN
    PERFORM public.loi('Bạn đã được duyệt nghỉ phép trong khung giờ này, không thể đăng ký lịch dạy', '23505');
  END IF;

  v_lock_reason := public.gv_bi_khoa_doi_lich(v_teacher_id, v_start, v_end);
  IF v_lock_reason IS NOT NULL THEN
    PERFORM public.loi('Khung giờ này đã được khóa báo bận sau khi bạn dời lịch cũ (' || v_lock_reason || ')', '23505');
  END IF;

  v_is_night := public.la_buoi_chay_dem(v_start, v_end, v_note, v_type);

  INSERT INTO public.teaching_schedule_requests (
    "teacherId", "sessionType", "classId", "enrollmentId", "startsAt", "endsAt",
    "requestedRoom", "requestedVehicleId", "teacherNote", is_night_session, status
  )
  VALUES (
    v_teacher_id, v_type, v_class_id, v_enrollment_id, v_start, v_end,
    v_room, v_vehicle_id, v_note, v_is_night, 'PENDING'
  )
  RETURNING * INTO v_req;

  PERFORM public.ghi_nhat_ky(
    'CREATE_TEACHING_SCHEDULE_REQUEST',
    'TeachingScheduleRequest',
    v_req.id::text,
    jsonb_build_object('sessionType', v_type, 'classId', v_class_id, 'enrollmentId', v_enrollment_id, 'room', v_room, 'isNightSession', v_is_night)
  );

  PERFORM public.gui_thong_bao_tat_ca_admin(
    v_user_id,
    format('Đơn đăng ký lịch dạy mới (#%s)%s', v_req.id, CASE WHEN v_is_night THEN ' [Chạy đêm DAT]' ELSE '' END),
    format('Giáo viên %s vừa đăng ký lịch dạy %s%s cho %s vào khung giờ %s.%s%s',
      coalesce(v_teacher_name, 'Giáo viên'),
      public.ten_loai_buoi_day(v_type),
      CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END,
      v_target_label,
      public.dinh_dang_khung_gio_vn(v_start, v_end),
      CASE WHEN v_room IS NOT NULL THEN ' Phòng: ' || v_room || '.' ELSE '' END,
      CASE WHEN v_note IS NOT NULL THEN ' Ghi chú: ' || v_note ELSE '' END)
  );

  RETURN public.json_dk_lich_day(v_req);
END
$function$;

-- 7. Cập nhật dk_lich_day_kiem_tra (Phòng học 101/102/103, quá giờ, GV isActive, tsrange &&)
CREATE OR REPLACE FUNCTION public.dk_lich_day_kiem_tra(p_id integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  r public.teaching_schedule_requests;
  v_teacher_conflicts jsonb := '[]'::jsonb;
  v_target_conflicts jsonb := '[]'::jsonb;
  v_teacher_warnings jsonb := '[]'::jsonb;
  v_rooms jsonb := '[]'::jsonb;
  v_available_rooms jsonb := '[]'::jsonb;
  v_vehicles jsonb := '[]'::jsonb;
  v_available_vehicles jsonb := '[]'::jsonb;
  v_course_class text;
  v_course_tx public."Transmission";
  v_enrollment_class_id integer;
  v_enrollment_status text;
  v_enrollment_activated boolean;
  v_teacher_active boolean;
  v_cls public.lop_hoc;
  v_tr tsrange;
  v_d1 date;
  v_d2 date;
  v_can_approve boolean := true;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');

  SELECT * INTO r FROM public.teaching_schedule_requests WHERE id = p_id;
  IF r.id IS NULL THEN
    PERFORM public.loi('Không tìm thấy đơn đăng ký lịch dạy', 'P0002');
  END IF;

  v_tr := tsrange(r."startsAt", r."endsAt");
  v_d1 := ((r."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  v_d2 := ((r."endsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;

  SELECT u."isActive" INTO v_teacher_active
    FROM public.ho_so_giao_vien gv
    JOIN public.nguoi_dung u ON u.id = gv."userId"
   WHERE gv.id = r."teacherId";

  SELECT coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_teacher_conflicts
  FROM (
    SELECT 'Tài khoản giáo viên đang bị khóa.' AS msg WHERE NOT coalesce(v_teacher_active, false)
    UNION ALL
    SELECT 'Trùng lịch Lý thuyết #' || lt.id || ' (' || public.dinh_dang_khung_gio_vn(lt."startsAt", lt."endsAt") || ')' AS msg
    FROM public.lich_ly_thuyet lt
    WHERE lt."teacherId" = r."teacherId" AND lt.status <> 'CANCELLED' AND tsrange(lt."startsAt", lt."endsAt") && v_tr
    UNION ALL
    SELECT 'Trùng lịch Thực hành #' || th.id || ' (' || public.dinh_dang_khung_gio_vn(th."startsAt", th."endsAt") || ')' AS msg
    FROM public.lich_thuc_hanh th
    WHERE th."teacherId" = r."teacherId" AND th.status <> 'CANCELLED' AND tsrange(th."startsAt", th."endsAt") && v_tr
    UNION ALL
    SELECT 'Giáo viên đã được duyệt nghỉ phép (' || public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt") || ')' AS msg
    FROM public.lich_ranh_giao_vien a
    WHERE a."teacherId" = r."teacherId" AND a.type = 'LEAVE' AND a.status = 'APPROVED' AND a."startsAt" < r."endsAt" AND a."endsAt" > r."startsAt"
    UNION ALL
    SELECT 'Giáo viên đã báo bận / dời lịch cũ (' || public.dinh_dang_khung_gio_vn(d."oldStartsAt", d."oldEndsAt") || ') — ' || d.reason AS msg
    FROM public.yeu_cau_doi_lich d
    WHERE d."teacherId" = r."teacherId" AND d.status = 'APPROVED' AND d."oldStartsAt" < r."endsAt" AND d."oldEndsAt" > r."startsAt"
  ) t;

  SELECT coalesce(jsonb_agg(
    'Giáo viên đang có đơn xin nghỉ phép CHỜ DUYỆT (' || public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt") || ')' ||
    CASE WHEN a.note IS NOT NULL THEN ' - ' || a.note ELSE '' END
  ), '[]'::jsonb)
  INTO v_teacher_warnings
  FROM public.lich_ranh_giao_vien a
  WHERE a."teacherId" = r."teacherId" AND a.type = 'LEAVE' AND a.status = 'PENDING' AND a."startsAt" < r."endsAt" AND a."endsAt" > r."startsAt";

  IF r."startsAt" < (now() AT TIME ZONE 'UTC') THEN
    v_target_conflicts := v_target_conflicts || jsonb_build_array('Khung giờ dạy của đơn này đã qua thời điểm hiện tại, không thể duyệt.');
  END IF;

  IF r."sessionType" = 'THEORY' THEN
    SELECT * INTO v_cls FROM public.lop_hoc WHERE id = r."classId";
    IF v_cls.id IS NULL THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array('Khóa/lớp học không tồn tại.');
    ELSIF v_cls.status NOT IN ('OPEN', 'IN_PROGRESS') THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Khóa %s hiện không hoạt động (%s).', v_cls.code, v_cls.status));
    ELSE
      IF v_cls."startDate" IS NOT NULL AND v_d1 < v_cls."startDate" THEN
        v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Ngày dạy sớm hơn khai giảng khóa %s (%s).', v_cls.code, to_char(v_cls."startDate", 'DD/MM/YYYY')));
      END IF;
      IF v_cls."endDate" IS NOT NULL AND v_d2 > v_cls."endDate" THEN
        v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Ngày dạy vượt quá ngày kết thúc khóa %s (%s).', v_cls.code, to_char(v_cls."endDate", 'DD/MM/YYYY')));
      END IF;
    END IF;

    SELECT v_target_conflicts || coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_target_conflicts
    FROM (
      SELECT 'Lớp đã có buổi Lý thuyết #' || lt.id || ' (' || public.dinh_dang_khung_gio_vn(lt."startsAt", lt."endsAt") || ')' AS msg
      FROM public.lich_ly_thuyet lt
      WHERE lt."classId" = r."classId" AND lt.status <> 'CANCELLED' AND tsrange(lt."startsAt", lt."endsAt") && v_tr
      UNION ALL
      SELECT 'Học viên trong lớp đã có lịch Thực hành #' || th.id || ' (' || public.dinh_dang_khung_gio_vn(th."startsAt", th."endsAt") || ')' AS msg
      FROM public.lich_thuc_hanh th
      JOIN public.ghi_danh e ON e.id = th."enrollmentId"
      WHERE e."classId" = r."classId" AND th.status <> 'CANCELLED' AND tsrange(th."startsAt", th."endsAt") && v_tr
    ) c;

    WITH room_list(room_name) AS (
      VALUES ('Phòng học 101'), ('Phòng học 102'), ('Phòng học 103')
    ),
    room_status AS (
      SELECT
        rl.room_name,
        public.phong_lt_xung_dot_buoi(rl.room_name, r."startsAt", r."endsAt", r.id, NULL) AS busy_reason
      FROM room_list rl
    )
    SELECT
      coalesce(jsonb_agg(jsonb_build_object('room', room_name, 'available', (busy_reason IS NULL), 'busyReason', busy_reason)), '[]'::jsonb),
      coalesce(jsonb_agg(room_name) FILTER (WHERE busy_reason IS NULL), '[]'::jsonb)
    INTO v_rooms, v_available_rooms
    FROM room_status;

    v_can_approve := (
      r.status = 'PENDING'
      AND jsonb_array_length(v_teacher_conflicts) = 0
      AND jsonb_array_length(v_target_conflicts) = 0
    );
  ELSE
    SELECT k."licenseClassCode", k.transmission, e."classId", e.status::text, public.ho_so_da_kich_hoat(e."registrationId")
    INTO v_course_class, v_course_tx, v_enrollment_class_id, v_enrollment_status, v_enrollment_activated
    FROM public.ghi_danh e
    JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId"
    JOIN public.khoa_hoc k ON k.id = hs."courseId"
    WHERE e.id = r."enrollmentId";

    IF v_enrollment_status IS DISTINCT FROM 'STUDYING' THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array('Học viên không còn ở trạng thái Đang học.');
    END IF;
    IF NOT coalesce(v_enrollment_activated, false) THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array('Học viên chưa hoàn tất đóng học phí (BR-27).');
    END IF;

    SELECT * INTO v_cls FROM public.lop_hoc WHERE id = v_enrollment_class_id;
    IF v_cls.id IS NULL THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array('Học viên chưa được xếp khóa học.');
    ELSIF v_cls.status NOT IN ('OPEN', 'IN_PROGRESS') THEN
      v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Khóa %s của học viên không còn hoạt động (%s).', v_cls.code, v_cls.status));
    ELSE
      IF v_cls."startDate" IS NOT NULL AND v_d1 < v_cls."startDate" THEN
        v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Ngày dạy sớm hơn khai giảng khóa %s (%s).', v_cls.code, to_char(v_cls."startDate", 'DD/MM/YYYY')));
      END IF;
      IF v_cls."endDate" IS NOT NULL AND v_d2 > v_cls."endDate" THEN
        v_target_conflicts := v_target_conflicts || jsonb_build_array(format('Ngày dạy vượt quá kết thúc khóa %s (%s).', v_cls.code, to_char(v_cls."endDate", 'DD/MM/YYYY')));
      END IF;
    END IF;

    SELECT v_target_conflicts || coalesce(jsonb_agg(msg), '[]'::jsonb) INTO v_target_conflicts
    FROM (
      SELECT 'Học viên đã có lịch Thực hành #' || th.id || ' (' || public.dinh_dang_khung_gio_vn(th."startsAt", th."endsAt") || ')' AS msg
      FROM public.lich_thuc_hanh th
      WHERE th."enrollmentId" = r."enrollmentId" AND th.status <> 'CANCELLED' AND tsrange(th."startsAt", th."endsAt") && v_tr
      UNION ALL
      SELECT 'Lớp của học viên có buổi Lý thuyết #' || lt.id || ' (' || public.dinh_dang_khung_gio_vn(lt."startsAt", lt."endsAt") || ')' AS msg
      FROM public.lich_ly_thuyet lt
      WHERE v_enrollment_class_id IS NOT NULL AND lt."classId" = v_enrollment_class_id AND lt.status <> 'CANCELLED' AND tsrange(lt."startsAt", lt."endsAt") && v_tr
    ) s;

    WITH veh_status AS (
      SELECT
        v.id, v.plate, v."licenseClassCode", v.transmission, v.note,
        NOT EXISTS (
          SELECT 1 FROM public.lich_thuc_hanh th
          WHERE th."vehicleId" = v.id AND th.status <> 'CANCELLED' AND tsrange(th."startsAt", th."endsAt") && v_tr
        ) AS available,
        (
          SELECT 'Đang xếp lịch #' || th.id || ' (' || public.dinh_dang_khung_gio_vn(th."startsAt", th."endsAt") || ')'
          FROM public.lich_thuc_hanh th
          WHERE th."vehicleId" = v.id AND th.status <> 'CANCELLED' AND tsrange(th."startsAt", th."endsAt") && v_tr
          LIMIT 1
        ) AS busy_reason
      FROM public.xe_tap_lai v
      WHERE v."isActive" = true AND v."licenseClassCode" = v_course_class AND v.transmission = v_course_tx
      ORDER BY v.plate ASC
    )
    SELECT
      coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'plate', plate, 'licenseClassCode', "licenseClassCode", 'transmission', transmission, 'note', note,
        'available', available, 'busyReason', busy_reason
      )), '[]'::jsonb),
      coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'plate', plate, 'licenseClassCode', "licenseClassCode", 'transmission', transmission, 'note', note
      )) FILTER (WHERE available), '[]'::jsonb)
    INTO v_vehicles, v_available_vehicles
    FROM veh_status;

    v_can_approve := (
      r.status = 'PENDING'
      AND jsonb_array_length(v_teacher_conflicts) = 0
      AND jsonb_array_length(v_target_conflicts) = 0
      AND jsonb_array_length(v_available_vehicles) > 0
    );
  END IF;

  RETURN jsonb_build_object(
    'requestId', r.id,
    'sessionType', r."sessionType",
    'status', r.status,
    'isNightSession', r.is_night_session,
    'licenseClassCode', v_course_class,
    'transmission', v_course_tx,
    'canApprove', v_can_approve,
    'teacherConflicts', v_teacher_conflicts,
    'targetConflicts', v_target_conflicts,
    'teacherWarnings', v_teacher_warnings,
    'rooms', v_rooms,
    'availableRooms', v_available_rooms,
    'vehicles', v_vehicles,
    'availableVehicles', v_available_vehicles
  );
END
$function$;

-- 8. Siết đủ ràng buộc cho dk_lich_day_duyet (quá giờ, GV active, chặn Học Online khi còn phòng, check https://, reviewNote <= 1000, batch notif)
CREATE OR REPLACE FUNCTION public.dk_lich_day_duyet(p_id integer, p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_admin_id integer := public.yeu_cau_vai_tro('ADMIN');
  r public.teaching_schedule_requests;
  v_action text := upper(btrim(coalesce(p->>'action', '')));
  v_review_note text := nullif(btrim(coalesce(p->>'reviewNote', '')), '');
  v_teacher_user_id integer;
  v_teacher_name text;
  v_teacher_active boolean;
  v_student_user_id integer;
  v_student_name text;
  v_student_uids integer[];
  v_class_code text;
  v_class_name text;
  v_room text;
  v_free_rooms text;
  v_room_conflict text;
  v_meeting_url text;
  v_vehicle_id integer;
  v_vehicle_plate text;
  v_vehicle_ok boolean;
  v_content text;
  v_theory_id integer;
  v_practice_id integer;
  v_conflict record;
  v_lock_reason text;
  v_slot_text text;
  v_enr_class_id integer;
  v_is_night boolean := false;
  v_tr tsrange;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('lich_hoc'));
  PERFORM pg_advisory_xact_lock(hashtext('phong_lt_dk'));

  SELECT * INTO r FROM public.teaching_schedule_requests WHERE id = p_id FOR UPDATE;
  IF r.id IS NULL THEN PERFORM public.loi('Không tìm thấy đơn đăng ký lịch dạy', 'P0002'); END IF;
  IF r.status <> 'PENDING' THEN PERFORM public.loi('Đơn này đã được xử lý trước đó', '23505'); END IF;
  IF v_action NOT IN ('APPROVE', 'REJECT') THEN PERFORM public.loi('Thao tác duyệt không hợp lệ (APPROVE hoặc REJECT)'); END IF;
  IF length(coalesce(v_review_note, '')) > 1000 THEN
    PERFORM public.loi('Ghi chú / lý do tối đa 1000 ký tự');
  END IF;

  SELECT gv."userId", u.name, u."isActive" INTO v_teacher_user_id, v_teacher_name, v_teacher_active
  FROM public.ho_so_giao_vien gv JOIN public.nguoi_dung u ON u.id = gv."userId"
  WHERE gv.id = r."teacherId";

  v_slot_text := public.dinh_dang_khung_gio_vn(r."startsAt", r."endsAt");

  IF v_action = 'REJECT' THEN
    IF v_review_note IS NULL THEN
      PERFORM public.loi('Vui lòng chọn hoặc nhập lý do không duyệt');
    END IF;

    UPDATE public.teaching_schedule_requests
    SET status = 'REJECTED', "reviewedById" = v_admin_id, "reviewedAt" = now() AT TIME ZONE 'UTC',
        "reviewNote" = v_review_note, "updatedAt" = now() AT TIME ZONE 'UTC'
    WHERE id = r.id RETURNING * INTO r;

    PERFORM public.ghi_nhat_ky('REJECT_TEACHING_SCHEDULE_REQUEST', 'TeachingScheduleRequest', r.id::text, jsonb_build_object('reviewNote', v_review_note));

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_user_id,
      format('Không duyệt đăng ký lịch dạy #%s', r.id),
      format('Đơn đăng ký dạy %s khung giờ %s không được duyệt. Lý do: %s.',
        public.ten_loai_buoi_day(r."sessionType"), v_slot_text, v_review_note)
    );
    RETURN public.json_dk_lich_day(r);
  END IF;

  IF NOT coalesce(v_teacher_active, false) THEN
    PERFORM public.loi('Tài khoản giáo viên đang bị khóa, không thể duyệt lịch dạy');
  END IF;
  IF r."startsAt" < (now() AT TIME ZONE 'UTC') THEN
    PERFORM public.loi('Khung giờ dạy của đơn này đã qua thời điểm hiện tại, không thể duyệt');
  END IF;

  v_tr := tsrange(r."startsAt", r."endsAt");

  SELECT id INTO v_conflict FROM public.lich_ly_thuyet
  WHERE "teacherId" = r."teacherId" AND status <> 'CANCELLED' AND tsrange("startsAt", "endsAt") && v_tr LIMIT 1;
  IF FOUND THEN PERFORM public.loi('Giáo viên đã có lịch Lý thuyết #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

  SELECT id INTO v_conflict FROM public.lich_thuc_hanh
  WHERE "teacherId" = r."teacherId" AND status <> 'CANCELLED' AND tsrange("startsAt", "endsAt") && v_tr LIMIT 1;
  IF FOUND THEN PERFORM public.loi('Giáo viên đã có lịch Thực hành #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

  SELECT id INTO v_conflict FROM public.lich_ranh_giao_vien
  WHERE "teacherId" = r."teacherId" AND type = 'LEAVE' AND status = 'APPROVED' AND "startsAt" < r."endsAt" AND "endsAt" > r."startsAt" LIMIT 1;
  IF FOUND THEN PERFORM public.loi('Giáo viên đã được duyệt nghỉ phép trong khung giờ này', '23505'); END IF;

  v_lock_reason := public.gv_bi_khoa_doi_lich(r."teacherId", r."startsAt", r."endsAt");
  IF v_lock_reason IS NOT NULL THEN
    PERFORM public.loi('Giáo viên đã báo bận / dời lịch cũ khỏi khung giờ này (' || v_lock_reason || ')', '23505');
  END IF;

  IF r."sessionType" = 'THEORY' THEN
    PERFORM public.kiem_khoa_dang_hoat_dong(r."classId", r."startsAt", r."endsAt");
    v_room := nullif(btrim(coalesce(p->>'room', r."requestedRoom", '')), '');
    IF v_room IS NULL THEN PERFORM public.loi('Vui lòng chọn phòng học trống (hoặc tạo phòng Học Online khi hết phòng) trước khi duyệt'); END IF;

    IF public.la_phong_online_du_phong(v_room) THEN
      SELECT string_agg(rm, ', ') INTO v_free_rooms
      FROM unnest(ARRAY['Phòng học 101', 'Phòng học 102', 'Phòng học 103']) AS rm
      WHERE public.phong_lt_xung_dot_buoi(rm, r."startsAt", r."endsAt", r.id, NULL) IS NULL;

      IF v_free_rooms IS NOT NULL THEN
        PERFORM public.loi(format('Vẫn còn phòng học trực tiếp trống trong buổi này (%s). Vui lòng chọn phòng trống thay vì tạo phòng Học Online.', v_free_rooms));
      END IF;

      v_room := 'Học Online';
      v_meeting_url := coalesce(
        nullif(btrim(coalesce(p->>'meetingUrl', '')), ''),
        substring(coalesce(r."teacherNote", '') from 'https://[^[:space:]]+'),
        'https://meet.google.com/minhhuy-online'
      );
      IF v_meeting_url !~ '^https://[^ ]+$' THEN
        PERFORM public.loi('Link phòng Học Online phải bắt đầu bằng https:// và không chứa khoảng trắng');
      END IF;
    ELSE
      v_room := public.ten_phong_online_lt(v_room);
      IF public.chuan_hoa_phong_lt(v_room) NOT IN ('phòng học 101', 'phòng học 102', 'phòng học 103') THEN
        PERFORM public.loi('Phòng học không thuộc danh sách quy định (Phòng học 101, 102, 103 hoặc Học Online)');
      END IF;
      v_room_conflict := public.phong_lt_xung_dot_buoi(v_room, r."startsAt", r."endsAt", r.id, NULL);
      IF v_room_conflict IS NOT NULL THEN
        PERFORM public.loi(format('Phòng %s đã được xếp/đăng ký trong buổi này (%s). Vui lòng chọn phòng trống khác hoặc tạo phòng Học Online nếu đã hết phòng.', v_room, v_room_conflict), '23505');
      END IF;
      v_meeting_url := nullif(btrim(coalesce(p->>'meetingUrl', '')), '');
      IF v_meeting_url IS NOT NULL AND v_meeting_url !~ '^https://[^ ]+$' THEN
        PERFORM public.loi('Link học online phải bắt đầu bằng https:// và không chứa khoảng trắng');
      END IF;
    END IF;

    SELECT id INTO v_conflict FROM public.lich_ly_thuyet
    WHERE "classId" = r."classId" AND status <> 'CANCELLED' AND tsrange("startsAt", "endsAt") && v_tr LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Lớp học đã có buổi Lý thuyết #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

    SELECT th.id INTO v_conflict FROM public.lich_thuc_hanh th JOIN public.ghi_danh e ON e.id = th."enrollmentId"
    WHERE e."classId" = r."classId" AND th.status <> 'CANCELLED' AND tsrange(th."startsAt", th."endsAt") && v_tr LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Học viên trong lớp đã có lịch Thực hành #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

    SELECT code, name INTO v_class_code, v_class_name FROM public.lop_hoc WHERE id = r."classId";
    v_content := coalesce(r."teacherNote", 'Lý thuyết ' || v_class_code);

    INSERT INTO public.lich_ly_thuyet ("classId", "teacherId", "startsAt", "endsAt", room, "meetingUrl", content, status, "createdById")
    VALUES (r."classId", r."teacherId", r."startsAt", r."endsAt", v_room, v_meeting_url, v_content, 'SCHEDULED', v_admin_id)
    RETURNING id INTO v_theory_id;

    UPDATE public.teaching_schedule_requests
    SET status = 'APPROVED', "approvedRoom" = v_room, "createdTheoryScheduleId" = v_theory_id,
        "reviewedById" = v_admin_id, "reviewedAt" = now() AT TIME ZONE 'UTC',
        "reviewNote" = v_review_note, "updatedAt" = now() AT TIME ZONE 'UTC'
    WHERE id = r.id RETURNING * INTO r;

    PERFORM public.ghi_nhat_ky('APPROVE_TEACHING_SCHEDULE_REQUEST', 'TeachingScheduleRequest', r.id::text, jsonb_build_object('theoryScheduleId', v_theory_id, 'room', v_room));

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_user_id,
      format('Đã duyệt lịch dạy Lý thuyết #%s', r.id),
      format('Đơn đăng ký dạy Lý thuyết lớp %s (%s) khung giờ %s đã được duyệt. Phòng xếp: %s.',
        v_class_code, v_class_name, v_slot_text, v_room)
    );

    SELECT array_agg(DISTINCT hv."userId") INTO v_student_uids
      FROM public.ghi_danh e
      JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId"
     WHERE e."classId" = r."classId"
       AND e.status = 'STUDYING'
       AND public.ho_so_da_kich_hoat(e."registrationId");

    PERFORM public.gui_thong_bao_nhom(
      v_admin_id,
      v_student_uids,
      format('Lịch học Lý thuyết mới — %s', v_class_code),
      format('Lớp %s có buổi học Lý thuyết cùng GV %s vào %s tại %s.', v_class_code, v_teacher_name, v_slot_text, v_room)
    );
  ELSE
    SELECT hv."userId", u.name, e."classId" INTO v_student_user_id, v_student_name, v_enr_class_id
    FROM public.ghi_danh e JOIN public.ho_so_hoc_vien hv ON hv.id = e."studentId" JOIN public.nguoi_dung u ON u.id = hv."userId"
    WHERE e.id = r."enrollmentId" AND e.status = 'STUDYING' AND public.ho_so_da_kich_hoat(e."registrationId");
    IF v_student_user_id IS NULL THEN
      PERFORM public.loi('Học viên không còn ở trạng thái Đang học hoặc chưa đóng học phí (BR-27)');
    END IF;

    PERFORM public.kiem_khoa_dang_hoat_dong(v_enr_class_id, r."startsAt", r."endsAt");

    v_vehicle_id := nullif(btrim(coalesce(p->>'vehicleId', r."requestedVehicleId"::text, '')), '')::integer;
    IF v_vehicle_id IS NULL THEN PERFORM public.loi('Vui lòng chọn xe tập lái rảnh trước khi duyệt'); END IF;

    SELECT v.plate, (v."isActive" AND v."licenseClassCode" = k."licenseClassCode" AND v.transmission = k.transmission)
    INTO v_vehicle_plate, v_vehicle_ok
    FROM public.xe_tap_lai v,
         public.ghi_danh e JOIN public.ho_so_dang_ky hs ON hs.id = e."registrationId" JOIN public.khoa_hoc k ON k.id = hs."courseId"
    WHERE v.id = v_vehicle_id AND e.id = r."enrollmentId";
    IF NOT coalesce(v_vehicle_ok, false) THEN
      PERFORM public.loi('Xe đã chọn không hoạt động hoặc không khớp hạng/hộp số của học viên');
    END IF;

    SELECT id INTO v_conflict FROM public.lich_thuc_hanh
    WHERE "vehicleId" = v_vehicle_id AND status <> 'CANCELLED' AND tsrange("startsAt", "endsAt") && v_tr LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Xe ' || v_vehicle_plate || ' đã bị trùng lịch Thực hành #' || v_conflict.id, '23505'); END IF;

    SELECT id INTO v_conflict FROM public.lich_thuc_hanh
    WHERE "enrollmentId" = r."enrollmentId" AND status <> 'CANCELLED' AND tsrange("startsAt", "endsAt") && v_tr LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Học viên đã có lịch Thực hành #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

    SELECT id INTO v_conflict FROM public.lich_ly_thuyet
    WHERE "classId" = v_enr_class_id AND status <> 'CANCELLED' AND tsrange("startsAt", "endsAt") && v_tr LIMIT 1;
    IF FOUND THEN PERFORM public.loi('Lớp của học viên đã có buổi Lý thuyết #' || v_conflict.id || ' trùng khung giờ', '23505'); END IF;

    v_is_night := public.la_buoi_chay_dem(r."startsAt", r."endsAt", r."teacherNote", r."sessionType");
    v_content := CASE r."sessionType"
      WHEN 'DAT' THEN CASE WHEN v_is_night THEN 'Chạy DAT (Chạy đêm)' ELSE 'Chạy DAT' END
      WHEN 'SA_HINH' THEN 'Sa hình'
      ELSE 'Thực hành'
    END || CASE WHEN r."teacherNote" IS NOT NULL THEN ' — ' || r."teacherNote" ELSE '' END;

    INSERT INTO public.lich_thuc_hanh ("enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, is_night_session, status, "confirmedAt", "createdById")
    VALUES (r."enrollmentId", r."teacherId", v_vehicle_id, r."startsAt", r."endsAt", v_content, v_is_night, 'CONFIRMED', now() AT TIME ZONE 'UTC', v_admin_id)
    RETURNING id INTO v_practice_id;

    UPDATE public.teaching_schedule_requests
    SET status = 'APPROVED', "approvedVehicleId" = v_vehicle_id, "createdPracticeScheduleId" = v_practice_id,
        is_night_session = v_is_night,
        "reviewedById" = v_admin_id, "reviewedAt" = now() AT TIME ZONE 'UTC',
        "reviewNote" = v_review_note, "updatedAt" = now() AT TIME ZONE 'UTC'
    WHERE id = r.id RETURNING * INTO r;

    PERFORM public.ghi_nhat_ky('APPROVE_TEACHING_SCHEDULE_REQUEST', 'TeachingScheduleRequest', r.id::text,
      jsonb_build_object('practiceScheduleId', v_practice_id, 'vehicleId', v_vehicle_id, 'isNightSession', v_is_night));

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_teacher_user_id,
      format('Đã duyệt lịch dạy %s%s #%s', public.ten_loai_buoi_day(r."sessionType"), CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END, r.id),
      format('Đơn đăng ký %s%s cùng học viên %s khung giờ %s đã được duyệt. Xe tập lái: %s.',
        public.ten_loai_buoi_day(r."sessionType"), CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END, v_student_name, v_slot_text, v_vehicle_plate)
    );

    PERFORM public.gui_thong_bao_he_thong(
      v_admin_id, v_student_user_id,
      format('Lịch học %s%s mới', public.ten_loai_buoi_day(r."sessionType"), CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END),
      format('Bạn có buổi %s%s cùng GV %s vào %s, xe tập lái: %s.',
        public.ten_loai_buoi_day(r."sessionType"), CASE WHEN v_is_night THEN ' (Chạy đêm)' ELSE '' END, v_teacher_name, v_slot_text, v_vehicle_plate)
    );
  END IF;

  RETURN public.json_dk_lich_day(r);
END
$function$;

-- 9. Bảo mật quyền EXECUTE
REVOKE EXECUTE ON FUNCTION public.phong_lt_xung_dot_buoi(text, timestamp without time zone, timestamp without time zone, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.doi_lich_kiem_tra(jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.dk_lich_day_tuy_chon_gv() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.dk_lich_day_tao(jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.dk_lich_day_kiem_tra(integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.dk_lich_day_duyet(integer, jsonb) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.doi_lich_kiem_tra(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_tuy_chon_gv() TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_tao(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_kiem_tra(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dk_lich_day_duyet(integer, jsonb) TO authenticated;
