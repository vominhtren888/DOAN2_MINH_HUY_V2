-- Mốc B: thanh toán (BR26, BR27, BR28). Số tiền luôn do server tính từ registrations.feeSchedule; không nhận từ client.

-- Lịch đóng phí đã chốt lúc đăng ký; hồ sơ cũ chưa có thì lấy bảng đợt đóng của gói
CREATE FUNCTION public.thanh_toan_ke_hoach(p_reg int) RETURNS int[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN cardinality(r."feeSchedule") > 0 THEN r."feeSchedule"
              ELSE coalesce((SELECT array_agg(f.amount ORDER BY f."order") FROM public.fee_installments f WHERE f."courseId" = r."courseId"), '{}') END
  FROM public.registrations r WHERE r.id = p_reg
$$;

-- Quyền xem hồ sơ thanh toán: ADMIN, ACCOUNTANT hết; STUDENT chỉ hồ sơ của mình (đơn người khác -> 403, không dò được ID)
CREATE FUNCTION public.thanh_toan_duoc_xem(p_reg int) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE public.auth_role() WHEN 'ADMIN' THEN true WHEN 'ACCOUNTANT' THEN true WHEN 'STUDENT' THEN public.la_hoc_vien_cua(p_reg) ELSE false END
$$;

CREATE FUNCTION public.thanh_toan_tom_tat(p_reg int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE r record; plan int[]; v_paid int; v_total int; v_rest int; items jsonb := '[]'; i int; v_amt int; v_pa int; v_due text; v_first_paid boolean; v_all_unpaid boolean := true;
BEGIN
  SELECT g.id, g.code, g."fullName", g.phone, g.status, c."licenseClassCode", c.transmission, g."courseId" INTO r FROM public.registrations g JOIN public.courses c ON c.id = g."courseId" WHERE g.id = p_reg;
  plan := public.thanh_toan_ke_hoach(p_reg);
  SELECT coalesce(sum(amount), 0) INTO v_paid FROM public.payments WHERE "registrationId" = p_reg AND status = 'PAID';
  v_total := coalesce((SELECT sum(x) FROM unnest(plan) x), 0); v_rest := v_paid;
  FOR i IN 1 .. coalesce(cardinality(plan), 0) LOOP
    v_amt := plan[i]; v_pa := least(v_rest, v_amt); v_rest := v_rest - v_pa;
    SELECT f."dueNote" INTO v_due FROM public.fee_installments f WHERE f."courseId" = r."courseId" AND f."order" = i;
    items := items || jsonb_build_array(jsonb_build_object('installment', i, 'amount', v_amt, 'paidAmount', v_pa, 'paid', v_pa >= v_amt, 'dueNote', v_due));
    IF v_pa > 0 THEN v_all_unpaid := false; END IF;
  END LOOP;
  v_first_paid := cardinality(plan) = 0 OR (items -> 0 ->> 'paid')::boolean;
  RETURN jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName", 'phone', r.phone, 'status', r.status,
    'course', jsonb_build_object('licenseClassCode', r."licenseClassCode", 'transmission', r.transmission),
    'total', v_total, 'paid', v_paid, 'debt', greatest(0, v_total - v_paid), 'overpaid', greatest(0, v_paid - v_total), 'items', items,
    'activated', v_first_paid, 'canPayFull', jsonb_array_length(items) > 0 AND v_all_unpaid,
    'payments', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'orderCode', p."orderCode", 'installment', p.installment, 'amount', p.amount, 'channel', p.channel, 'status', p.status,
        'checkoutUrl', p."checkoutUrl", 'createdAt', public.iso(p."createdAt"), 'paidAt', public.iso(p."paidAt"),
        'recordedBy', (SELECT jsonb_build_object('name', u.name) FROM public.users u WHERE u.id = p."recordedById")) ORDER BY p."createdAt" DESC, p.id DESC)
        FROM public.payments p WHERE p."registrationId" = p_reg), '[]'::jsonb));
END $$;

-- Số tiền cần thu của đợt kế tiếp. p_amount = thu lẻ (quầy); null = theo p_option (FULL chỉ khi chưa đóng đồng nào)
CREATE FUNCTION public.thanh_toan_tinh_tien(p_reg int, p_option text, p_amount int DEFAULT NULL, OUT o_installment int, OUT o_amount int) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE t jsonb := public.thanh_toan_tom_tat(p_reg); nxt jsonb;
BEGIN
  IF jsonb_array_length(t -> 'items') = 0 THEN RAISE EXCEPTION 'Gói học chưa có học phí' USING ERRCODE = '23505'; END IF;
  SELECT x INTO nxt FROM jsonb_array_elements(t -> 'items') x WHERE NOT (x ->> 'paid')::boolean ORDER BY (x ->> 'installment')::int LIMIT 1;
  IF nxt IS NULL THEN RAISE EXCEPTION 'Đã đóng đủ học phí' USING ERRCODE = '23505'; END IF;
  IF p_amount IS NOT NULL THEN
    IF p_amount > (t ->> 'debt')::int THEN RAISE EXCEPTION 'Số tiền vượt công nợ còn lại (%đ)', t ->> 'debt' USING ERRCODE = '23505'; END IF;
    o_installment := (nxt ->> 'installment')::int; o_amount := p_amount;
  ELSIF p_option = 'INSTALLMENT' THEN
    o_installment := (nxt ->> 'installment')::int; o_amount := (nxt ->> 'amount')::int - (nxt ->> 'paidAmount')::int;
  ELSIF EXISTS (SELECT 1 FROM jsonb_array_elements(t -> 'items') x WHERE (x ->> 'paidAmount')::int > 0) THEN
    RAISE EXCEPTION 'Đã đóng một phần, hãy đóng đợt %', nxt ->> 'installment' USING ERRCODE = '23505';
  ELSE o_installment := NULL; o_amount := (t ->> 'total')::int;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.thanh_toan_ke_hoach(int), public.thanh_toan_tom_tat(int), public.thanh_toan_tinh_tien(int, text, int), public.thanh_toan_duoc_xem(int) FROM PUBLIC, anon, authenticated;

-- ===== Đọc =====
CREATE FUNCTION public.thanh_toan_cua_toi() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'STUDENT' THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(public.thanh_toan_tom_tat(r.id) ORDER BY r."createdAt" DESC) FROM public.registrations r WHERE public.la_hoc_vien_cua(r.id)), '[]'::jsonb);
END $$;
CREATE FUNCTION public.thanh_toan_ho_so(p_reg int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.registrations WHERE id = p_reg) THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  RETURN public.thanh_toan_tom_tat(p_reg);
END $$;
CREATE FUNCTION public.thanh_toan_cong_no() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(public.thanh_toan_tom_tat(x.id) ORDER BY x."createdAt" DESC) FROM (SELECT id, "createdAt" FROM public.registrations WHERE status NOT IN ('CANCELLED', 'REJECTED') ORDER BY "createdAt" DESC LIMIT 500) x), '[]'::jsonb);
END $$;
CREATE FUNCTION public.thanh_toan_danh_sach(p_channel text DEFAULT NULL, p_status text DEFAULT NULL, p_from date DEFAULT NULL, p_to date DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE rows jsonb;
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT coalesce(jsonb_agg(j ORDER BY ca DESC), '[]'::jsonb) INTO rows FROM (
    SELECT p."createdAt" ca, jsonb_build_object('id', p.id, 'orderCode', p."orderCode", 'installment', p.installment, 'amount', p.amount, 'channel', p.channel, 'status', p.status, 'checkoutUrl', p."checkoutUrl",
        'createdAt', public.iso(p."createdAt"), 'paidAt', public.iso(p."paidAt"), 'recordedBy', (SELECT jsonb_build_object('name', u.name) FROM public.users u WHERE u.id = p."recordedById"),
        'transactionRef', p."transactionRef", 'registration', (SELECT jsonb_build_object('id', r.id, 'code', r.code, 'fullName', r."fullName") FROM public.registrations r WHERE r.id = p."registrationId")) j
      FROM public.payments p
     WHERE (p_channel IS NULL OR p.channel::text = p_channel) AND (p_status IS NULL OR p.status::text = p_status)
       AND (p_from IS NULL OR p."createdAt" >= (p_from::timestamp - interval '7 hours')) AND (p_to IS NULL OR p."createdAt" <= (p_to::timestamp + interval '1 day' - interval '7 hours' - interval '1 millisecond'))
     ORDER BY p."createdAt" DESC LIMIT 500) s;
  RETURN jsonb_build_object('rows', rows, 'totals', jsonb_build_object(
    'payos', coalesce((SELECT sum((x ->> 'amount')::int) FROM jsonb_array_elements(rows) x WHERE x ->> 'status' = 'PAID' AND x ->> 'channel' = 'PAYOS'), 0),
    'cash', coalesce((SELECT sum((x ->> 'amount')::int) FROM jsonb_array_elements(rows) x WHERE x ->> 'status' = 'PAID' AND x ->> 'channel' = 'CASH'), 0)));
END $$;
CREATE FUNCTION public.thanh_toan_trang_thai(p_order int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE p record;
BEGIN
  SELECT "registrationId", "orderCode", installment, amount, channel, status, "paidAt" INTO p FROM public.payments WHERE "orderCode" = p_order;
  IF NOT FOUND OR NOT public.thanh_toan_duoc_xem(p."registrationId") THEN
    RAISE EXCEPTION '%', CASE WHEN public.auth_role() = 'STUDENT' THEN 'Không có quyền' ELSE 'Không tìm thấy' END USING ERRCODE = CASE WHEN public.auth_role() = 'STUDENT' THEN '42501' ELSE 'P0002' END;
  END IF;
  RETURN jsonb_build_object('orderCode', p."orderCode", 'installment', p.installment, 'amount', p.amount, 'channel', p.channel, 'status', p.status, 'paidAt', public.iso(p."paidAt"));
END $$;
CREATE FUNCTION public.thanh_toan_bien_nhan(p_id int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE p record;
BEGIN
  SELECT * INTO p FROM public.payments WHERE id = p_id AND status = 'PAID';
  IF NOT FOUND OR NOT public.thanh_toan_duoc_xem(p."registrationId") THEN
    RAISE EXCEPTION '%', CASE WHEN public.auth_role() = 'STUDENT' THEN 'Không có quyền' ELSE 'Không có biên nhận này' END USING ERRCODE = CASE WHEN public.auth_role() = 'STUDENT' THEN '42501' ELSE 'P0002' END;
  END IF;
  RETURN jsonb_build_object('number', 'BN-' || p."orderCode", 'center', (SELECT coalesce(jsonb_object_agg(key, value), '{}') FROM public.settings WHERE key IN ('center_name', 'address', 'hotline')),
    'id', p.id, 'orderCode', p."orderCode", 'installment', p.installment, 'amount', p.amount, 'channel', p.channel, 'status', p.status, 'checkoutUrl', p."checkoutUrl", 'createdAt', public.iso(p."createdAt"), 'paidAt', public.iso(p."paidAt"),
    'recordedBy', (SELECT jsonb_build_object('name', u.name) FROM public.users u WHERE u.id = p."recordedById"), 'transactionRef', p."transactionRef",
    'registration', (SELECT jsonb_build_object('code', r.code, 'fullName', r."fullName", 'course', jsonb_build_object('licenseClassCode', c."licenseClassCode", 'transmission', c.transmission)) FROM public.registrations r JOIN public.courses c ON c.id = r."courseId" WHERE r.id = p."registrationId"));
END $$;
CREATE FUNCTION public.thanh_toan_goi_phi() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'licenseClassCode', c."licenseClassCode", 'transmission', c.transmission, 'tuition', c.tuition,
     'installments', coalesce((SELECT jsonb_agg(jsonb_build_object('order', f."order", 'amount', f.amount, 'dueNote', f."dueNote") ORDER BY f."order") FROM public.fee_installments f WHERE f."courseId" = c.id), '[]'::jsonb)) ORDER BY c."licenseClassCode", c.transmission) FROM public.courses c), '[]'::jsonb);
END $$;
-- AD12, BR26: chỉ Admin sửa; giá mới chỉ áp dụng cho hồ sơ đăng ký sau đó (hồ sơ chưa chốt feeSchedule được chốt giá cũ trước)
CREATE FUNCTION public.sua_hoc_phi(p_id int, p_tuition int, p_installments jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE old_plan int[]; v_old int;
BEGIN
  IF public.auth_role() <> 'ADMIN' THEN RAISE EXCEPTION 'Chỉ ADMIN được sửa học phí' USING ERRCODE = '42501'; END IF;
  IF jsonb_array_length(p_installments) <> 2 OR p_tuition NOT BETWEEN 1000 AND 1000000000 OR (SELECT bool_or((x ->> 'amount')::int NOT BETWEEN 1000 AND 1000000000 OR coalesce(btrim(x ->> 'dueNote'), '') = '') FROM jsonb_array_elements(p_installments) x) THEN RAISE EXCEPTION 'Học phí phải gồm đúng 2 đợt hợp lệ'; END IF;
  IF (p_installments -> 0 ->> 'amount')::int + (p_installments -> 1 ->> 'amount')::int <> p_tuition THEN RAISE EXCEPTION 'Tổng hai đợt phải bằng học phí'; END IF;
  SELECT tuition INTO v_old FROM public.courses WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có gói học này' USING ERRCODE = 'P0002'; END IF;
  SELECT coalesce(array_agg(amount ORDER BY "order"), ARRAY[v_old]) INTO old_plan FROM public.fee_installments WHERE "courseId" = p_id;
  UPDATE public.registrations SET "feeSchedule" = old_plan WHERE "courseId" = p_id AND cardinality("feeSchedule") = 0;
  UPDATE public.courses SET tuition = p_tuition, "updatedAt" = now() WHERE id = p_id;
  DELETE FROM public.fee_installments WHERE "courseId" = p_id;
  INSERT INTO public.fee_installments ("courseId", "order", amount, "dueNote") SELECT p_id, t.o, (t.x ->> 'amount')::int, btrim(t.x ->> 'dueNote') FROM jsonb_array_elements(p_installments) WITH ORDINALITY t(x, o);
  PERFORM public.ghi_nhat_ky('FEE_PLAN_UPDATE', 'Course', p_id::text, jsonb_build_object('tuition', p_tuition, 'previous', to_jsonb(old_plan)));
  RETURN jsonb_build_object('id', p_id);
END $$;

-- ===== Ghi: thu quầy (BR28: đóng lẻ nhiều lần) và hủy phiếu =====
CREATE FUNCTION public.thu_quay(p_reg int, p_option text, p_amount int, p_method text, p_receipt text DEFAULT NULL, p_paid_date date DEFAULT NULL, p_note text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_status public."RegistrationStatus"; c record; v_paid_at timestamp; v_pay public.payments;
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF p_method NOT IN ('TIEN_MAT', 'CHUYEN_KHOAN') THEN RAISE EXCEPTION 'Phương thức không hợp lệ'; END IF;
  IF p_amount IS NOT NULL AND p_amount NOT BETWEEN 1000 AND 1000000000 THEN RAISE EXCEPTION 'Số tiền không hợp lệ'; END IF;
  v_paid_at := CASE WHEN p_paid_date IS NULL THEN now() AT TIME ZONE 'UTC' ELSE (p_paid_date::timestamp + interval '5 hours') END; -- 12:00 giờ Việt Nam
  IF v_paid_at > (now() AT TIME ZONE 'UTC') + interval '1 day' THEN RAISE EXCEPTION 'Ngày thu không hợp lệ'; END IF;
  -- Khóa dòng hồ sơ: hai người ghi cùng lúc thì lần sau thấy công nợ mới và bị từ chối nếu vượt
  SELECT status INTO v_status FROM public.registrations WHERE id = p_reg FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có hồ sơ này' USING ERRCODE = 'P0002'; END IF;
  IF v_status IN ('CANCELLED', 'REJECTED') THEN RAISE EXCEPTION 'Hồ sơ đã hủy hoặc bị từ chối'; END IF;
  SELECT * INTO c FROM public.thanh_toan_tinh_tien(p_reg, coalesce(p_option, 'INSTALLMENT'), p_amount);
  INSERT INTO public.payments ("registrationId", installment, amount, channel, status, "paidAt", "recordedById", "transactionRef")
    VALUES (p_reg, c.o_installment, c.o_amount, 'CASH', 'PAID', v_paid_at, public.auth_user_id(), nullif(btrim(p_receipt), '')) RETURNING * INTO v_pay;
  PERFORM public.ghi_nhat_ky('RECORD_CASH_PAYMENT', 'Payment', v_pay.id::text, jsonb_build_object('registrationId', p_reg, 'installment', c.o_installment, 'amount', c.o_amount, 'method', p_method,
     'paidAt', public.iso(v_paid_at)) || CASE WHEN p_receipt IS NOT NULL THEN jsonb_build_object('receiptCode', p_receipt) ELSE '{}' END || CASE WHEN p_note IS NOT NULL THEN jsonb_build_object('note', p_note) ELSE '{}' END);
  RETURN jsonb_build_object('id', v_pay.id, 'orderCode', v_pay."orderCode", 'installment', v_pay.installment, 'amount', v_pay.amount, 'channel', v_pay.channel, 'status', v_pay.status,
    'checkoutUrl', v_pay."checkoutUrl", 'createdAt', public.iso(v_pay."createdAt"), 'paidAt', public.iso(v_pay."paidAt"), 'recordedBy', (SELECT jsonb_build_object('name', u.name) FROM public.users u WHERE u.id = v_pay."recordedById"));
END $$;

-- Hủy phiếu thu tại quầy: không xóa dòng; học viên bị khóa lại nếu hết đủ Đợt 1 (da_kich_hoat tính trực tiếp)
CREATE FUNCTION public.huy_phieu_thu(p_id int, p_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE p public.payments;
BEGIN
  IF public.auth_role() NOT IN ('ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF nullif(btrim(p_reason), '') IS NULL OR length(p_reason) > 500 THEN RAISE EXCEPTION 'Phải nhập lý do hủy (tối đa 500 ký tự)'; END IF;
  SELECT * INTO p FROM public.payments WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có phiếu thu này' USING ERRCODE = 'P0002'; END IF;
  IF p.channel <> 'CASH' THEN RAISE EXCEPTION 'Chỉ hủy được phiếu thu tại quầy; tiền PayOS đối soát với PayOS'; END IF;
  IF p.status <> 'PAID' THEN RAISE EXCEPTION 'Phiếu thu đã hủy hoặc chưa thanh toán' USING ERRCODE = '23505'; END IF;
  UPDATE public.payments SET status = 'CANCELLED', "updatedAt" = now() WHERE id = p_id;
  PERFORM public.ghi_nhat_ky('CANCEL_CASH_PAYMENT', 'Payment', p_id::text, jsonb_build_object('registrationId', p."registrationId", 'amount', p.amount, 'installment', p.installment, 'reason', btrim(p_reason)));
  RETURN jsonb_build_object('id', p_id, 'status', 'CANCELLED');
END $$;

-- ===== PayOS =====
-- Gọi bằng JWT của người dùng (Edge Function payos-create-link): kiểm quyền, tính tiền, ghi PENDING; còn link < 15 phút đúng đợt và số tiền thì dùng lại
CREATE FUNCTION public.payos_chuan_bi_lien_ket(p_reg int, p_option text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_status public."RegistrationStatus"; c record; o public.payments; v_new public.payments;
BEGIN
  IF public.auth_role() NOT IN ('STUDENT', 'ADMIN', 'ACCOUNTANT') OR NOT public.thanh_toan_duoc_xem(p_reg) THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  IF p_option NOT IN ('FULL', 'INSTALLMENT') THEN RAISE EXCEPTION 'Lựa chọn không hợp lệ'; END IF;
  SELECT status INTO v_status FROM public.registrations WHERE id = p_reg FOR UPDATE;
  IF v_status IN ('CANCELLED', 'REJECTED') THEN RAISE EXCEPTION 'Hồ sơ đã hủy hoặc bị từ chối'; END IF;
  SELECT * INTO c FROM public.thanh_toan_tinh_tien(p_reg, p_option);
  SELECT * INTO o FROM public.payments WHERE "registrationId" = p_reg AND channel = 'PAYOS' AND status = 'PENDING';
  IF FOUND AND o."checkoutUrl" IS NOT NULL AND o.installment IS NOT DISTINCT FROM c.o_installment AND o.amount = c.o_amount AND o."createdAt" > (now() AT TIME ZONE 'UTC') - interval '14 minutes' THEN
    RETURN jsonb_build_object('reuse', true, 'orderCode', o."orderCode", 'installment', o.installment, 'amount', o.amount, 'checkoutUrl', o."checkoutUrl", 'qrCode', NULL);
  END IF;
  -- payments_one_pending_payos: chỉ một PENDING PayOS mỗi hồ sơ -> đóng link cũ không dùng lại được (trả tiền muộn vẫn được ghi nhận ở ghi_nhan_da_tra)
  UPDATE public.payments SET status = 'CANCELLED', "updatedAt" = now() WHERE "registrationId" = p_reg AND channel = 'PAYOS' AND status = 'PENDING';
  INSERT INTO public.payments ("registrationId", installment, amount, channel) VALUES (p_reg, c.o_installment, c.o_amount, 'PAYOS') RETURNING * INTO v_new;
  RETURN jsonb_build_object('reuse', false, 'orderCode', v_new."orderCode", 'installment', c.o_installment, 'amount', c.o_amount, 'paymentId', v_new.id);
END $$;

-- Chỉ service_role (Edge Function sau khi gọi PayOS xong hoặc thất bại)
CREATE FUNCTION public.payos_hoan_tat_lien_ket(p_order int, p_url text, p_actor int DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE p public.payments;
BEGIN
  UPDATE public.payments SET "checkoutUrl" = p_url, "updatedAt" = now() WHERE "orderCode" = p_order AND channel = 'PAYOS' AND status = 'PENDING' RETURNING * INTO p;
  IF FOUND THEN INSERT INTO public.audit_logs ("actorId", action, entity, "entityId", after) VALUES (p_actor, 'CREATE_PAYOS_LINK', 'Payment', p.id::text, jsonb_build_object('registrationId', p."registrationId", 'orderCode', p_order, 'installment', p.installment, 'amount', p.amount)); END IF;
END $$;
CREATE FUNCTION public.payos_huy_dong_cho(p_order int) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.payments SET status = 'CANCELLED', "updatedAt" = now() WHERE "orderCode" = p_order AND channel = 'PAYOS' AND status = 'PENDING'
$$;

-- Edge Function payos-sync (JWT người dùng): học viên chỉ đối soát đơn của mình, đơn người khác 403
CREATE FUNCTION public.payos_quyen_doi_soat(p_order int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE p record;
BEGIN
  IF public.auth_role() NOT IN ('STUDENT', 'ADMIN', 'ACCOUNTANT') THEN RAISE EXCEPTION 'Không có quyền' USING ERRCODE = '42501'; END IF;
  SELECT "registrationId", channel, status INTO p FROM public.payments WHERE "orderCode" = p_order;
  IF NOT FOUND OR NOT public.thanh_toan_duoc_xem(p."registrationId") THEN
    RAISE EXCEPTION '%', CASE WHEN public.auth_role() = 'STUDENT' THEN 'Không có quyền' ELSE 'Không tìm thấy' END USING ERRCODE = CASE WHEN public.auth_role() = 'STUDENT' THEN '42501' ELSE 'P0002' END;
  END IF;
  RETURN jsonb_build_object('channel', p.channel, 'status', p.status);
END $$;

-- MỘT chỗ duy nhất ghi nhận tiền PayOS (webhook và payos-sync dùng chung). Idempotent: UPDATE ... WHERE status <> 'PAID'.
-- p_nguon: 'webhook' | 'sync'. p_thoi_gian: "YYYY-MM-DD HH24:MI:SS" giờ Việt Nam (như PayOS gửi), có thể null.
CREATE FUNCTION public.ghi_nhan_da_tra(p_order_code int, p_so_tien_nhan int, p_tham_chieu text, p_thoi_gian text, p_du_lieu_goc jsonb, p_nguon text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE p public.payments; n int; v_at timestamp;
BEGIN
  SELECT * INTO p FROM public.payments WHERE "orderCode" = p_order_code FOR UPDATE;
  IF NOT FOUND OR p.channel <> 'PAYOS' THEN
    INSERT INTO public.audit_logs (action, entity, "entityId", after) VALUES ('PAYOS_WEBHOOK_UNKNOWN_ORDER', 'Payment', 'order:' || p_order_code, jsonb_build_object('orderCode', p_order_code, 'amount', p_so_tien_nhan));
    RETURN 'UNKNOWN_ORDER';
  END IF;
  IF p_so_tien_nhan < p.amount THEN
    INSERT INTO public.audit_logs (action, entity, "entityId", after) VALUES ('PAYOS_AMOUNT_MISMATCH', 'Payment', p.id::text, jsonb_build_object('orderCode', p_order_code, 'expected', p.amount, 'received', p_so_tien_nhan));
    RETURN 'AMOUNT_MISMATCH';
  END IF;
  IF p.status = 'PAID' THEN RETURN 'ALREADY_PAID'; END IF;
  IF p.status IN ('CANCELLED', 'EXPIRED') THEN
    -- Trả tiền muộn trên link đã đóng: lưu dữ liệu gốc và báo kế toán, KHÔNG tự cộng vào học phí (kế toán đối soát tay)
    UPDATE public.payments SET "webhookData" = p_du_lieu_goc, "transactionRef" = coalesce(p_tham_chieu, "transactionRef"), "updatedAt" = now() WHERE id = p.id;
    INSERT INTO public.audit_logs (action, entity, "entityId", after) VALUES ('PAYOS_LATE_PAYMENT', 'Payment', p.id::text, jsonb_build_object('orderCode', p_order_code, 'amount', p_so_tien_nhan, 'reference', p_tham_chieu, 'linkStatus', p.status, 'source', p_nguon));
    WITH tb AS (INSERT INTO public.notifications (title, body) VALUES ('PayOS: tiền về cho link đã đóng', format('Đơn %s (%sđ) đã được trả sau khi link bị %s. Cần kế toán đối soát.', p_order_code, p_so_tien_nhan, p.status)) RETURNING id)
      INSERT INTO public.notification_recipients ("notificationId", "userId") SELECT tb.id, u.id FROM tb, public.users u WHERE u.role IN ('ACCOUNTANT', 'ADMIN') AND u."isActive";
    RETURN 'LATE_PAYMENT';
  END IF;
  v_at := CASE WHEN p_thoi_gian ~ '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$' THEN p_thoi_gian::timestamp - interval '7 hours' ELSE now() AT TIME ZONE 'UTC' END;
  UPDATE public.payments SET status = 'PAID', "paidAt" = v_at, "transactionRef" = p_tham_chieu, "webhookData" = p_du_lieu_goc, "updatedAt" = now() WHERE id = p.id AND status <> 'PAID';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RETURN 'ALREADY_PAID'; END IF;
  INSERT INTO public.audit_logs (action, entity, "entityId", after) VALUES ('PAYOS_PAID', 'Payment', p.id::text, jsonb_build_object('orderCode', p_order_code, 'amount', p_so_tien_nhan, 'reference', p_tham_chieu, 'source', p_nguon));
  RETURN 'PAID';
END $$;

REVOKE EXECUTE ON FUNCTION public.payos_hoan_tat_lien_ket(int, text, int), public.payos_huy_dong_cho(int), public.ghi_nhan_da_tra(int, int, text, text, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.payos_hoan_tat_lien_ket(int, text, int), public.payos_huy_dong_cho(int), public.ghi_nhan_da_tra(int, int, text, text, jsonb, text) TO service_role;
REVOKE EXECUTE ON FUNCTION public.thanh_toan_cua_toi(), public.thanh_toan_ho_so(int), public.thanh_toan_cong_no(), public.thanh_toan_danh_sach(text, text, date, date), public.thanh_toan_trang_thai(int), public.thanh_toan_bien_nhan(int),
  public.thanh_toan_goi_phi(), public.sua_hoc_phi(int, int, jsonb), public.thu_quay(int, text, int, text, text, date, text), public.huy_phieu_thu(int, text), public.payos_chuan_bi_lien_ket(int, text), public.payos_quyen_doi_soat(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.thanh_toan_cua_toi(), public.thanh_toan_ho_so(int), public.thanh_toan_cong_no(), public.thanh_toan_danh_sach(text, text, date, date), public.thanh_toan_trang_thai(int), public.thanh_toan_bien_nhan(int),
  public.thanh_toan_goi_phi(), public.sua_hoc_phi(int, int, jsonb), public.thu_quay(int, text, int, text, text, date, text), public.huy_phieu_thu(int, text), public.payos_chuan_bi_lien_ket(int, text), public.payos_quyen_doi_soat(int) TO authenticated;

-- Realtime: học viên thấy trạng thái thanh toán đổi ngay (RLS của payments vẫn áp dụng)
ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;
