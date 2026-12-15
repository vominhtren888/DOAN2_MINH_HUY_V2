// PayOS gọi, không có JWT (verify_jwt = false trong config). Chỉ tin dữ liệu sau khi verify chữ ký; sai chữ ký -> 400.
// Payload thử của trang quản trị PayOS (đơn không tồn tại) -> 200 và không đổi gì. KHÔNG bỏ qua cứng orderCode = 123.
import { admin, json } from "../_shared/chung.ts";
import { khachPayos } from "../_shared/payos.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { message: "Chỉ nhận POST" });
  const payos = khachPayos();
  if (!payos) return json(503, { message: "Chưa cấu hình PayOS" });
  const body = await req.json().catch(() => null);
  let data;
  try {
    data = await payos.webhooks.verify(body);
  } catch {
    return json(400, { message: "Chữ ký webhook không hợp lệ" });
  }
  if (data.code !== "00") return json(200, { result: "NOT_SUCCESS" });
  const { data: result, error } = await admin().rpc("ghi_nhan_da_tra", {
    p_order_code: data.orderCode, p_so_tien_nhan: data.amount, p_tham_chieu: data.reference ?? null,
    p_thoi_gian: data.transactionDateTime ?? null, p_du_lieu_goc: data, p_nguon: "webhook",
  });
  // Lỗi DB thì 500 để PayOS gửi lại; đã ghi nhận hay đơn lạ đều 200
  return error ? json(500, { message: "Chưa ghi nhận được" }) : json(200, { result });
});
