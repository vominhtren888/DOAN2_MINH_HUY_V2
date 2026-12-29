ALTER TABLE public.dang_ky_tap_them
  ADD COLUMN IF NOT EXISTS "paymentExpiresAt" timestamp without time zone,
  ADD COLUMN IF NOT EXISTS "paymentOrderCode" integer,
  ADD COLUMN IF NOT EXISTS "paymentCheckoutUrl" text,
  ADD COLUMN IF NOT EXISTS "paidAt" timestamp without time zone;

CREATE OR REPLACE FUNCTION public.tap_them_huy_het_han()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  r record;
  v_count int := 0;
  v_student_user_id int;
  v_time_label text;
BEGIN
  FOR r IN
    SELECT b.*
    FROM public.dang_ky_tap_them b
    WHERE b.status = 'AWAITING_PAYMENT'
      AND b."paymentExpiresAt" IS NOT NULL
      AND b."paymentExpiresAt" <= (now() AT TIME ZONE 'UTC')
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.dang_ky_tap_them
    SET status = 'CANCELLED',
        "reviewNote" = CASE
          WHEN nullif(btrim(coalesce("reviewNote", '')), '') IS NULL THEN 'Hết hạn thanh toán 15 phút — đơn tự động hủy'
          ELSE "reviewNote" || ' · Hết hạn thanh toán 15 phút — tự động hủy'
        END,
        "updatedAt" = now()
    WHERE id = r.id;

    IF r."feeId" IS NOT NULL THEN
      UPDATE public.phi_phat_sinh
      SET status = 'CANCELLED', "updatedAt" = now()
      WHERE id = r."feeId" AND status = 'UNPAID';
    END IF;

    IF r."paymentOrderCode" IS NOT NULL THEN
      UPDATE public.giao_dich_thanh_toan
      SET status = 'EXPIRED', "updatedAt" = now()
      WHERE "orderCode" = r."paymentOrderCode" AND status = 'PENDING';
    END IF;

    SELECT sp."userId" INTO v_student_user_id
    FROM public.ghi_danh e
    JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
    WHERE e.id = r."enrollmentId";

    v_time_label := public.dinh_dang_khung_gio_vn(r."startsAt", r."endsAt");
    IF v_student_user_id IS NOT NULL THEN
      PERFORM public.gui_thong_bao_he_thong(
        coalesce(r."reviewedById", 1),
        v_student_user_id,
        'Đơn tập thêm sa hình đã tự động hủy (quá 15 phút)',
        format('Quá 15 phút chưa hoàn tất thanh toán PayOS (2.000đ), đơn tập thêm %s giờ sa hình khung giờ %s đã tự động hủy.',
          r.hours, v_time_label)
      );
    END IF;

    INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after)
    VALUES (coalesce(r."reviewedById", 1), 'EXPIRE_EXTRA_BOOKING_PAYMENT', 'ExtraPracticeBooking', r.id::text,
      jsonb_build_object('orderCode', r."paymentOrderCode", 'expiredAt', public.iso(r."paymentExpiresAt")));

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END
$function$;

CREATE OR REPLACE FUNCTION public.json_dat_them(b public.dang_ky_tap_them)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'id', b.id,
    'enrollmentId', b."enrollmentId",
    'startsAt', public.iso(b."startsAt"),
    'endsAt', public.iso(b."endsAt"),
    'hours', b.hours,
    'hourlyRate', b."hourlyRate",
    'amount', b.amount,
    'status', b.status,
    'studentNote', b."studentNote",
    'reviewNote', b."reviewNote",
    'reviewedAt', public.iso(b."reviewedAt"),
    'paymentExpiresAt', public.iso(b."paymentExpiresAt"),
    'paymentOrderCode', b."paymentOrderCode",
    'paymentCheckoutUrl', b."paymentCheckoutUrl",
    'paidAt', public.iso(b."paidAt"),
    'scheduleId', b."scheduleId",
    'feeId', b."feeId",
    'createdAt', public.iso(b."createdAt"),
    'enrollment', (SELECT jsonb_build_object('student', jsonb_build_object('user', public.ten_nguoi_dung(p."userId"))) FROM public.ghi_danh e JOIN public.ho_so_hoc_vien p ON p.id = e."studentId" WHERE e.id = b."enrollmentId"),
    'vehicle', (SELECT jsonb_build_object('id', v.id, 'plate', v.plate) FROM public.xe_tap_lai v WHERE v.id = b."vehicleId"),
    'teacher', public.json_giao_vien(b."teacherId"),
    'fee', (SELECT jsonb_build_object('id', f.id, 'status', f.status, 'amount', f.amount) FROM public.phi_phat_sinh f WHERE f.id = b."feeId")
  )
$function$;

CREATE OR REPLACE FUNCTION public.tap_them_danh_sach(p_admin boolean, p_status text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF p_admin THEN PERFORM public.yeu_cau_vai_tro('ADMIN'); ELSE PERFORM public.yeu_cau_da_kich_hoat(); END IF;
  PERFORM public.tap_them_huy_het_han();
  RETURN coalesce((SELECT jsonb_agg(public.json_dat_them(b) ORDER BY CASE WHEN p_admin THEN b.status END, CASE WHEN p_admin THEN b."startsAt" END, b."startsAt" DESC)
    FROM public.dang_ky_tap_them b JOIN public.ghi_danh e ON e.id = b."enrollmentId"
    WHERE public.trong_pham_vi(e) AND (p_status IS NULL OR b.status::text = p_status)), '[]');
END
$function$;

CREATE OR REPLACE FUNCTION public.tap_them_kiem_tra(p_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  b public.dang_ky_tap_them;
  v_res jsonb;
BEGIN
  PERFORM public.yeu_cau_vai_tro('ADMIN');
  PERFORM public.tap_them_huy_het_han();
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
$function$;

CREATE OR REPLACE FUNCTION public.tap_them_duyet(p_id integer, p_status text, p_vehicle integer, p_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  me int := public.yeu_cau_vai_tro('ADMIN');
  b public.dang_ky_tap_them;
  e public.ghi_danh;
  l public.lich_thuc_hanh;
  fee int;
  v_student_user_id int;
  v_student_name text;
  v_plate text;
  v_time_label text;
  v_expires_at timestamp;
BEGIN
  PERFORM public.tap_them_huy_het_han();
  IF p_status IS NULL OR p_status NOT IN ('APPROVED', 'REJECTED') THEN PERFORM public.loi('Chỉ duyệt hoặc từ chối'); END IF;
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
  IF l."vehicleId" IS NULL THEN PERFORM public.loi('Vui lòng chọn xe tập lái rảnh đúng hạng trước khi duyệt'); END IF;
  l."startsAt" := b."startsAt";
  l."endsAt" := b."endsAt";
  PERFORM public.kiem_lich_thuc_hanh(l);

  IF EXISTS (
    SELECT 1 FROM public.dang_ky_tap_them o
    WHERE o.id <> p_id
      AND o.status = 'AWAITING_PAYMENT'
      AND o."paymentExpiresAt" > (now() AT TIME ZONE 'UTC')
      AND o."startsAt" < b."endsAt"
      AND o."endsAt" > b."startsAt"
      AND (o."vehicleId" = l."vehicleId" OR o."enrollmentId" = e.id)
  ) THEN
    PERFORM public.loi('Xe hoặc học viên đang có đơn chờ thanh toán trùng khung giờ này', '23505');
  END IF;

  SELECT plate INTO v_plate FROM public.xe_tap_lai WHERE id = l."vehicleId";
  v_expires_at := (now() AT TIME ZONE 'UTC') + interval '15 minutes';

  INSERT INTO public.phi_phat_sinh ("registrationId", type, amount, description, "createdById")
  VALUES (e."registrationId", 'EXTRA_PRACTICE', 2000, format('Tập sa hình thêm %s giờ (PayOS demo 2.000đ)', b.hours), me)
  RETURNING id INTO fee;

  UPDATE public.dang_ky_tap_them
  SET status = 'AWAITING_PAYMENT',
      "teacherId" = l."teacherId",
      "vehicleId" = l."vehicleId",
      "scheduleId" = NULL,
      "feeId" = fee,
      "paymentExpiresAt" = v_expires_at,
      "reviewedById" = me,
      "reviewedAt" = now(),
      "reviewNote" = nullif(btrim(p_note), ''),
      "updatedAt" = now()
  WHERE id = p_id;

  PERFORM public.ghi_nhat_ky('APPROVE_EXTRA_BOOKING_AWAITING_PAYMENT', 'ExtraPracticeBooking', p_id::text,
    jsonb_build_object('vehicleId', l."vehicleId", 'feeId', fee, 'paymentExpiresAt', public.iso(v_expires_at)));

  PERFORM public.gui_thong_bao_he_thong(
    me, v_student_user_id,
    'Đơn tập thêm sa hình đã được duyệt — Chờ thanh toán PayOS (15 phút)',
    format('Admin đã duyệt đơn tập thêm %s giờ sa hình khung giờ %s (Xe %s). Vui lòng thanh toán PayOS 2.000đ trong vòng 15 phút tại trang Đăng ký giờ sa hình để lịch được đưa lên Thời khóa biểu.',
      b.hours, v_time_label, coalesce(v_plate, 'chưa gán'))
  );

  RETURN jsonb_build_object(
    'id', p_id,
    'status', 'AWAITING_PAYMENT',
    'feeId', fee,
    'paymentExpiresAt', public.iso(v_expires_at),
    'teacherBusyWarnings', public.giao_vien_ban(l."teacherId", b."startsAt", b."endsAt")
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.tap_them_chuan_bi_payos(p_booking_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  b public.dang_ky_tap_them;
  e public.ghi_danh;
  o public.giao_dich_thanh_toan;
  v_new public.giao_dich_thanh_toan;
  v_exp_unix int;
BEGIN
  PERFORM public.tap_them_huy_het_han();
  SELECT * INTO b FROM public.dang_ky_tap_them WHERE id = p_booking_id FOR UPDATE;
  IF b.id IS NULL THEN PERFORM public.loi('Không tìm thấy đơn tập thêm sa hình', 'P0002'); END IF;

  SELECT * INTO e FROM public.ghi_danh WHERE id = b."enrollmentId";
  IF NOT public.trong_pham_vi(e) THEN
    RAISE EXCEPTION 'Không có quyền thanh toán đơn này' USING ERRCODE = '42501';
  END IF;

  IF b.status <> 'AWAITING_PAYMENT' OR b."paymentExpiresAt" IS NULL OR b."paymentExpiresAt" <= (now() AT TIME ZONE 'UTC') THEN
    PERFORM public.loi('Đơn không còn ở trạng thái chờ thanh toán hoặc đã quá hạn 15 phút', '23505');
  END IF;

  v_exp_unix := floor(extract(epoch from (b."paymentExpiresAt" AT TIME ZONE 'UTC')))::int;

  IF b."paymentOrderCode" IS NOT NULL THEN
    SELECT * INTO o FROM public.giao_dich_thanh_toan
    WHERE "orderCode" = b."paymentOrderCode" AND channel = 'PAYOS' AND status = 'PENDING';
    IF FOUND AND o."checkoutUrl" IS NOT NULL THEN
      RETURN jsonb_build_object(
        'reuse', true,
        'orderCode', o."orderCode",
        'amount', o.amount,
        'checkoutUrl', o."checkoutUrl",
        'expiresAtUnix', v_exp_unix
      );
    END IF;
  END IF;

  UPDATE public.giao_dich_thanh_toan
  SET status = 'CANCELLED', "updatedAt" = now()
  WHERE "registrationId" = e."registrationId" AND channel = 'PAYOS' AND status = 'PENDING';

  INSERT INTO public.giao_dich_thanh_toan ("registrationId", installment, amount, channel)
  VALUES (e."registrationId", 99, 2000, 'PAYOS')
  RETURNING * INTO v_new;

  UPDATE public.dang_ky_tap_them
  SET "paymentOrderCode" = v_new."orderCode", "paymentCheckoutUrl" = NULL, "updatedAt" = now()
  WHERE id = p_booking_id;

  RETURN jsonb_build_object(
    'reuse', false,
    'orderCode', v_new."orderCode",
    'amount', v_new.amount,
    'paymentId', v_new.id,
    'expiresAtUnix', v_exp_unix
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.payos_hoan_tat_lien_ket(p_order integer, p_url text, p_actor integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p public.giao_dich_thanh_toan;
BEGIN
  UPDATE public.giao_dich_thanh_toan SET "checkoutUrl" = p_url, "updatedAt" = now()
  WHERE "orderCode" = p_order AND channel = 'PAYOS' AND status = 'PENDING' RETURNING * INTO p;
  IF FOUND THEN
    UPDATE public.dang_ky_tap_them SET "paymentCheckoutUrl" = p_url, "updatedAt" = now()
    WHERE "paymentOrderCode" = p_order;
    INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after)
    VALUES (p_actor, 'CREATE_PAYOS_LINK', 'Payment', p.id::text,
      jsonb_build_object('registrationId', p."registrationId", 'orderCode', p_order, 'installment', p.installment, 'amount', p.amount));
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION public.ghi_nhan_da_tra(p_order_code integer, p_so_tien_nhan integer, p_tham_chieu text, p_thoi_gian text, p_du_lieu_goc jsonb, p_nguon text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  p public.giao_dich_thanh_toan;
  b public.dang_ky_tap_them;
  n int;
  v_at timestamp;
  v_schedule_id int;
  v_student_user_id int;
  v_student_name text;
  v_teacher_user_id int;
  v_plate text;
  v_time_label text;
BEGIN
  SELECT * INTO p FROM public.giao_dich_thanh_toan WHERE "orderCode" = p_order_code FOR UPDATE;
  IF NOT FOUND OR p.channel <> 'PAYOS' THEN
    INSERT INTO public.nhat_ky_thao_tac (action, entity, "entityId", after) VALUES ('PAYOS_WEBHOOK_UNKNOWN_ORDER', 'Payment', 'order:' || p_order_code, jsonb_build_object('orderCode', p_order_code, 'amount', p_so_tien_nhan));
    RETURN 'UNKNOWN_ORDER';
  END IF;
  IF p_so_tien_nhan < p.amount THEN
    INSERT INTO public.nhat_ky_thao_tac (action, entity, "entityId", after) VALUES ('PAYOS_AMOUNT_MISMATCH', 'Payment', p.id::text, jsonb_build_object('orderCode', p_order_code, 'expected', p.amount, 'received', p_so_tien_nhan));
    RETURN 'AMOUNT_MISMATCH';
  END IF;
  IF p.status = 'PAID' THEN RETURN 'ALREADY_PAID'; END IF;
  IF p.status IN ('CANCELLED', 'EXPIRED') THEN
    UPDATE public.giao_dich_thanh_toan SET "webhookData" = p_du_lieu_goc, "transactionRef" = coalesce(p_tham_chieu, "transactionRef"), "updatedAt" = now() WHERE id = p.id;
    INSERT INTO public.nhat_ky_thao_tac (action, entity, "entityId", after) VALUES ('PAYOS_LATE_PAYMENT', 'Payment', p.id::text, jsonb_build_object('orderCode', p_order_code, 'amount', p_so_tien_nhan, 'reference', p_tham_chieu, 'linkStatus', p.status, 'source', p_nguon));
    WITH tb AS (INSERT INTO public.thong_bao (title, body) VALUES ('PayOS: tiền về cho link đã đóng', format('Đơn %s (%sđ) đã được trả sau khi link bị %s. Cần kế toán đối soát.', p_order_code, p_so_tien_nhan, p.status)) RETURNING id)
      INSERT INTO public.nguoi_nhan_thong_bao ("notificationId", "userId") SELECT tb.id, u.id FROM tb, public.nguoi_dung u WHERE u.role IN ('ACCOUNTANT', 'ADMIN') AND u."isActive";
    RETURN 'LATE_PAYMENT';
  END IF;

  v_at := CASE WHEN p_thoi_gian ~ '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$' THEN p_thoi_gian::timestamp - interval '7 hours' ELSE now() AT TIME ZONE 'UTC' END;
  UPDATE public.giao_dich_thanh_toan SET status = 'PAID', "paidAt" = v_at, "transactionRef" = p_tham_chieu, "webhookData" = p_du_lieu_goc, "updatedAt" = now() WHERE id = p.id AND status <> 'PAID';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RETURN 'ALREADY_PAID'; END IF;
  INSERT INTO public.nhat_ky_thao_tac (action, entity, "entityId", after) VALUES ('PAYOS_PAID', 'Payment', p.id::text, jsonb_build_object('orderCode', p_order_code, 'amount', p_so_tien_nhan, 'reference', p_tham_chieu, 'source', p_nguon));

  SELECT * INTO b FROM public.dang_ky_tap_them
  WHERE "paymentOrderCode" = p_order_code AND status = 'AWAITING_PAYMENT'
  FOR UPDATE;

  IF FOUND THEN
    INSERT INTO public.lich_thuc_hanh ("enrollmentId", "teacherId", "vehicleId", "startsAt", "endsAt", content, is_night_session, "createdById")
    VALUES (b."enrollmentId", b."teacherId", b."vehicleId", b."startsAt", b."endsAt", format('Sa hình — Tập thêm (%s giờ)', b.hours), false, coalesce(b."reviewedById", 1))
    RETURNING id INTO v_schedule_id;

    IF b."feeId" IS NOT NULL THEN
      UPDATE public.phi_phat_sinh
      SET status = 'PAID', "paidAt" = v_at, "updatedAt" = now()
      WHERE id = b."feeId";
    END IF;

    UPDATE public.dang_ky_tap_them
    SET status = 'APPROVED', "scheduleId" = v_schedule_id, "paidAt" = v_at, "updatedAt" = now()
    WHERE id = b.id;

    SELECT sp."userId", u.name INTO v_student_user_id, v_student_name
    FROM public.ghi_danh e
    JOIN public.ho_so_hoc_vien sp ON sp.id = e."studentId"
    JOIN public.nguoi_dung u ON u.id = sp."userId"
    WHERE e.id = b."enrollmentId";

    SELECT plate INTO v_plate FROM public.xe_tap_lai WHERE id = b."vehicleId";
    SELECT gv."userId" INTO v_teacher_user_id FROM public.ho_so_giao_vien gv WHERE gv.id = b."teacherId";
    v_time_label := public.dinh_dang_khung_gio_vn(b."startsAt", b."endsAt");

    IF v_student_user_id IS NOT NULL THEN
      PERFORM public.gui_thong_bao_he_thong(
        coalesce(b."reviewedById", 1),
        v_student_user_id,
        'Thanh toán tập thêm sa hình thành công',
        format('Thanh toán PayOS 2.000đ thành công! Lịch tập thêm %s giờ sa hình khung giờ %s (Xe %s) đã được đưa lên Thời khóa biểu.',
          b.hours, v_time_label, coalesce(v_plate, 'chưa gán'))
      );
    END IF;

    IF v_teacher_user_id IS NOT NULL THEN
      PERFORM public.gui_thong_bao_he_thong(
        coalesce(b."reviewedById", 1),
        v_teacher_user_id,
        format('Lịch dạy Sa hình mới — %s', coalesce(v_student_name, 'Học viên')),
        format('Học viên %s đã thanh toán PayOS xong đơn tập thêm %s giờ sa hình vào %s, xe %s. Lịch đã được cập nhật vào Thời khóa biểu.',
          coalesce(v_student_name, ''), b.hours, v_time_label, coalesce(v_plate, 'chưa gán'))
      );
    END IF;

    INSERT INTO public.nhat_ky_thao_tac ("actorId", action, entity, "entityId", after)
    VALUES (coalesce(b."reviewedById", 1), 'PAYOS_EXTRA_BOOKING_SCHEDULED', 'ExtraPracticeBooking', b.id::text,
      jsonb_build_object('orderCode', p_order_code, 'scheduleId', v_schedule_id, 'vehicleId', b."vehicleId"));
  END IF;

  RETURN 'PAID';
END
$function$;
