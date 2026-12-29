// Tạo link thanh toán PayOS:
// 1) Học phí: { registrationId, option: "FULL" | "INSTALLMENT" }
// 2) Đơn tập thêm sa hình (2.000đ demo, hạn 15 phút): { extraBookingId }
import { admin, json, loiRpc, nguoiGoi } from "../_shared/chung.ts";
import { khachPayos } from "../_shared/payos.ts";

const PHUT_LIEN_KET = 15;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { message: "Chỉ nhận POST" });
  const payos = khachPayos();
  if (!payos) return json(503, { message: "Chưa cấu hình PayOS" });
  const body = await req.json().catch(() => null);

  const user = nguoiGoi(req);
  if (!(await user.rpc("auth_role")).data) return json(401, { message: "Chưa đăng nhập" });
  const { data: actor } = await user.rpc("auth_user_id");
  const db = admin();
  const web = Deno.env.get("WEB_URL") ?? "http://localhost:3000";

  // Nhánh 2: Thanh toán PayOS cho đơn tập thêm sa hình (2.000đ demo, đếm ngược 15 phút)
  const extraBookingId = Number(body?.extraBookingId);
  if (Number.isInteger(extraBookingId) && extraBookingId > 0) {
    const { data: rp, error } = await user.rpc("tap_them_chuan_bi_payos", { p_booking_id: extraBookingId });
    if (error) return loiRpc(error);
    if (rp.reuse) {
      return json(200, {
        orderCode: rp.orderCode,
        amount: rp.amount,
        checkoutUrl: rp.checkoutUrl,
        qrCode: null,
      });
    }
    try {
      const nowUnix = Math.floor(Date.now() / 1000);
      const expiredAt = Math.max(nowUnix + 60, Number(rp.expiresAtUnix) || nowUnix + PHUT_LIEN_KET * 60);
      const link = await payos.paymentRequests.create({
        orderCode: rp.orderCode,
        amount: rp.amount,
        description: `SH ${rp.orderCode}`,
        returnUrl: `${web}/student/extra-practice?orderCode=${rp.orderCode}`,
        cancelUrl: `${web}/student/extra-practice?orderCode=${rp.orderCode}&cancel=1`,
        expiredAt,
      });
      await db.rpc("payos_hoan_tat_lien_ket", { p_order: rp.orderCode, p_url: link.checkoutUrl, p_actor: actor });
      return json(200, {
        orderCode: rp.orderCode,
        amount: rp.amount,
        checkoutUrl: link.checkoutUrl,
        qrCode: link.qrCode,
      });
    } catch {
      await db.rpc("payos_huy_dong_cho", { p_order: rp.orderCode });
      return json(502, { message: "Không tạo được link thanh toán PayOS, hãy thử lại sau" });
    }
  }

  // Nhánh 1: Thanh toán học phí (giữ nguyên)
  const registrationId = Number(body?.registrationId);
  if (!Number.isInteger(registrationId) || !["FULL", "INSTALLMENT"].includes(body?.option)) {
    return json(400, { message: "Dữ liệu không hợp lệ" });
  }

  const { data: rp, error } = await user.rpc("payos_chuan_bi_lien_ket", { p_reg: registrationId, p_option: body.option });
  if (error) return loiRpc(error);
  if (rp.reuse) return json(200, { orderCode: rp.orderCode, installment: rp.installment, amount: rp.amount, checkoutUrl: rp.checkoutUrl, qrCode: null });

  try {
    const link = await payos.paymentRequests.create({
      orderCode: rp.orderCode,
      amount: rp.amount,
      description: `HP ${rp.orderCode}`,
      returnUrl: `${web}/student/payments/result`,
      cancelUrl: `${web}/student/payments/cancel`,
      expiredAt: Math.floor(Date.now() / 1000) + PHUT_LIEN_KET * 60,
    });
    await db.rpc("payos_hoan_tat_lien_ket", { p_order: rp.orderCode, p_url: link.checkoutUrl, p_actor: actor });
    return json(200, { orderCode: rp.orderCode, installment: rp.installment, amount: rp.amount, checkoutUrl: link.checkoutUrl, qrCode: link.qrCode });
  } catch {
    await db.rpc("payos_huy_dong_cho", { p_order: rp.orderCode });
    return json(502, { message: "Không tạo được link thanh toán, hãy thử lại sau" });
  }
});
