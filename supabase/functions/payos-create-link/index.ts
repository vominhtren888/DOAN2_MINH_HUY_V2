// Tạo link thanh toán PayOS (học viên, ADMIN, ACCOUNTANT). Body: { registrationId, option: "FULL" | "INSTALLMENT" }.
// Số tiền do server tính từ registrations.feeSchedule (RPC payos_chuan_bi_lien_ket), ghi PENDING TRƯỚC rồi mới gọi PayOS; link còn hạn thì dùng lại.
import { admin, json, loiRpc, nguoiGoi } from "../_shared/chung.ts";
import { khachPayos } from "../_shared/payos.ts";

const PHUT_LIEN_KET = 15;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { message: "Chỉ nhận POST" });
  const payos = khachPayos();
  if (!payos) return json(503, { message: "Chưa cấu hình PayOS" });
  const body = await req.json().catch(() => null);
  const registrationId = Number(body?.registrationId);
  if (!Number.isInteger(registrationId) || !["FULL", "INSTALLMENT"].includes(body?.option)) return json(400, { message: "Dữ liệu không hợp lệ" });

  const user = nguoiGoi(req);
  if (!(await user.rpc("auth_role")).data) return json(401, { message: "Chưa đăng nhập" });
  const { data: actor } = await user.rpc("auth_user_id");
  const { data: rp, error } = await user.rpc("payos_chuan_bi_lien_ket", { p_reg: registrationId, p_option: body.option });
  if (error) return loiRpc(error);
  if (rp.reuse) return json(200, { orderCode: rp.orderCode, installment: rp.installment, amount: rp.amount, checkoutUrl: rp.checkoutUrl, qrCode: null });

  const db = admin();
  const web = Deno.env.get("WEB_URL") ?? "http://localhost:3000";
  try {
    const link = await payos.paymentRequests.create({
      orderCode: rp.orderCode,
      amount: rp.amount,
      description: `HP ${rp.orderCode}`, // ngắn: giới hạn độ dài của PayOS CHỜ XÁC MINH
      returnUrl: `${web}/student/payments/result`,
      cancelUrl: `${web}/student/payments/cancel`,
      expiredAt: Math.floor(Date.now() / 1000) + PHUT_LIEN_KET * 60,
    });
    await db.rpc("payos_hoan_tat_lien_ket", { p_order: rp.orderCode, p_url: link.checkoutUrl, p_actor: actor });
    return json(200, { orderCode: rp.orderCode, installment: rp.installment, amount: rp.amount, checkoutUrl: link.checkoutUrl, qrCode: link.qrCode });
  } catch {
    // Không có link thì học viên không trả được; webhook đến sau (nếu có) vẫn được ghi nhận ở ghi_nhan_da_tra
    await db.rpc("payos_huy_dong_cho", { p_order: rp.orderCode });
    return json(502, { message: "Không tạo được link thanh toán, hãy thử lại sau" });
  }
});
