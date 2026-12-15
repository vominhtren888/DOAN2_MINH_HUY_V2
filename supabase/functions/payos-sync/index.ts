// Đối soát chủ động khi webhook chưa tới (cần JWT). Học viên chỉ đối soát đơn của mình (đơn người khác 403); ADMIN/ACCOUNTANT đối soát mọi đơn.
// Hỏi PayOS bằng paymentRequests.get; chỉ khi PAYOS báo PAID và đủ tiền mới gọi ghi_nhan_da_tra. An toàn khi gọi lặp. Body: { orderCode }.
import { admin, json, loiRpc, nguoiGoi } from "../_shared/chung.ts";
import { khachPayos } from "../_shared/payos.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { message: "Chỉ nhận POST" });
  const payos = khachPayos();
  if (!payos) return json(503, { message: "Chưa cấu hình PayOS" });
  const body = await req.json().catch(() => null);
  const orderCode = Number(body?.orderCode);
  if (!Number.isInteger(orderCode)) return json(400, { message: "Thiếu orderCode" });

  const user = nguoiGoi(req);
  if (!(await user.rpc("auth_role")).data) return json(401, { message: "Chưa đăng nhập" });
  const { data: quyen, error } = await user.rpc("payos_quyen_doi_soat", { p_order: orderCode });
  if (error) return loiRpc(error);
  if (quyen.channel !== "PAYOS") return json(400, { message: "Chỉ đối soát được giao dịch PayOS" });
  let payosStatus: string | null = null;
  if (quyen.status !== "PAID") {
    let link;
    try {
      link = await payos.paymentRequests.get(orderCode);
    } catch {
      return json(502, { message: "Không hỏi được trạng thái từ PayOS, hãy thử lại sau" });
    }
    payosStatus = link.status;
    if (link.status === "PAID") {
      const gd = link.transactions?.[0];
      const { error: loi } = await admin().rpc("ghi_nhan_da_tra", {
        p_order_code: orderCode, p_so_tien_nhan: link.amountPaid, p_tham_chieu: gd?.reference ?? null,
        p_thoi_gian: gd?.transactionDateTime ?? null, p_du_lieu_goc: link, p_nguon: "sync",
      });
      if (loi) return json(500, { message: "Chưa ghi nhận được" });
    }
  }
  const { data: tt, error: loiTt } = await user.rpc("thanh_toan_trang_thai", { p_order: orderCode });
  return loiTt ? loiRpc(loiTt) : json(200, { ...tt, payosStatus });
});
