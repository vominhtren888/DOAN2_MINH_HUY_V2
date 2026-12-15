// pg_cron gọi mỗi giờ (xem public.reminders_cron). Chỉ nhận x-cron-secret đúng.
// Chạy nhắc nhở (BR18, chống trùng bằng reminder_logs) rồi nhờ send-email-resend gửi hàng chờ.
import { admin, json } from "../_shared/chung.ts";

Deno.serve(async (req) => {
  const biMat = Deno.env.get("CRON_SECRET");
  if (!biMat || req.headers.get("x-cron-secret") !== biMat) return json(401, { message: "Không có quyền" });
  const { data: taoMoi, error } = await admin().rpc("chay_nhac_nho");
  if (error) return json(500, { message: "Nhắc nhở lỗi" });
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-email-resend`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-cron-secret": biMat },
    body: "{}",
  });
  return json(res.ok ? 200 : 502, { reminders: taoMoi, email: await res.json().catch(() => null) });
});
