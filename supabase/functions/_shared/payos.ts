// PayOS bằng SDK chính thức qua npm: specifier (đã kiểm chứng chạy được trên Deno của Edge Runtime, xem báo cáo Mốc B).
// Khóa chỉ đọc từ secrets: PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY. Thiếu khóa thì trả null (API trả 503).
import { PayOS } from "npm:@payos/node@2";

export function khachPayos() {
  const clientId = Deno.env.get("PAYOS_CLIENT_ID"), apiKey = Deno.env.get("PAYOS_API_KEY"), checksumKey = Deno.env.get("PAYOS_CHECKSUM_KEY");
  return clientId && apiKey && checksumKey ? new PayOS({ clientId, apiKey, checksumKey }) : null;
}
