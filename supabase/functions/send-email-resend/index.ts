// Gửi email qua Resend. Chưa có RESEND_API_KEY + EMAIL_FROM (máy cục bộ): chỉ ghi log, KHÔNG gửi gì.
// {} = gửi các notification_recipients đang PENDING; { registrationId } = gửi lại thư xác nhận đăng ký (ADMIN, CONSULTANT).
import { admin, json, nguoiGoi } from "../_shared/chung.ts";

const KHOA = Deno.env.get("RESEND_API_KEY"), TU = Deno.env.get("EMAIL_FROM");
const WEB = Deno.env.get("WEB_URL") ?? "http://localhost:3000";

async function gui(to: string, subject: string, text: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${KHOA}`, "content-type": "application/json" },
    body: JSON.stringify({ from: TU, to, subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}`);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { message: "Chỉ nhận POST" });
  const biMat = Deno.env.get("CRON_SECRET");
  let vaiTro: string | null = biMat && req.headers.get("x-cron-secret") === biMat ? "CRON" : null;
  if (!vaiTro) {
    const { data } = await nguoiGoi(req).rpc("auth_role");
    vaiTro = data || null;
  }
  if (!vaiTro) return json(401, { message: "Chưa đăng nhập" });
  const body = await req.json().catch(() => ({}));
  const db = admin();

  if (body.registrationId !== undefined) {
    if (!["ADMIN", "CONSULTANT"].includes(vaiTro)) return json(403, { message: "Không có quyền" });
    const { data: hs } = await db.from("ho_so_dang_ky").select("email, fullName, code").eq("id", Number(body.registrationId)).maybeSingle();
    if (!hs) return json(404, { message: "Không có hồ sơ này" });
    if (!hs.email) return json(400, { message: "Hồ sơ không có email" });
    if (!KHOA || !TU) {
      console.log(`[log-only] thư xác nhận hồ sơ ${hs.code}`);
      return json(503, { message: "Máy chủ chưa cấu hình email" });
    }
    try {
      // Không đưa CCCD, ngày sinh, địa chỉ vào email
      await gui(hs.email, `Đã nhận đăng ký ${hs.code} - Lái xe Minh Huy`,
        `Chào ${hs.fullName},\n\nTrung tâm đã nhận đăng ký học lái xe của bạn.\n\nMã đăng ký: ${hs.code}\n\nTra cứu: ${WEB}/tra-cuu (dùng mã này và số điện thoại đã đăng ký).\n\nNếu bạn không đăng ký, hãy bỏ qua thư này.`);
    } catch {
      return json(503, { message: "Không gửi được email" });
    }
    return new Response(null, { status: 204 });
  }

  if (!["CRON", "ADMIN", "TEACHER"].includes(vaiTro)) return json(403, { message: "Không có quyền" });
  // shortcut: 100 thư mỗi lần gọi, hai lần gọi chồng nhau có thể gửi trùng; thêm trạng thái SENDING + SKIP LOCKED khi lượng thư lớn
  const { data: rows, error } = await db.from("nguoi_nhan_thong_bao")
    .select("notificationId, userId, notifications:thong_bao(title, body), users:nguoi_dung(email)").eq("emailStatus", "PENDING").limit(100);
  if (error) return json(500, { message: "Không đọc được hàng chờ email" });
  let sent = 0, failed = 0, skipped = 0;
  for (const x of (rows ?? []) as any[]) {
    let patch: Record<string, unknown>;
    if (!KHOA || !TU) {
      patch = { emailStatus: "SKIPPED" };
      skipped++;
    } else {
      try {
        await gui(x.users.email, `${x.notifications.title} - Lái xe Minh Huy`, `${x.notifications.body}\n\nXem trong hệ thống: ${WEB}/login`);
        patch = { emailStatus: "SENT", emailSentAt: new Date().toISOString() };
        sent++;
      } catch (e) {
        patch = { emailStatus: "FAILED", emailError: String(e).slice(0, 300) };
        failed++;
      }
    }
    await db.from("nguoi_nhan_thong_bao").update(patch).eq("notificationId", x.notificationId).eq("userId", x.userId);
  }
  if (skipped) console.log(`[log-only] bỏ qua ${skipped} email vì chưa cấu hình Resend`);
  return json(200, { sent, failed, skipped });
});
