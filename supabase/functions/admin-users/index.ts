// Admin quản lý tài khoản bằng Admin API của Supabase Auth (BR01, BR25). Chỉ ADMIN đang hoạt động gọi được.
// Body JSON: { action: "tao" | "khoa" | "mo_khoa" | "dat_lai_mat_khau", ... }
// service_role chỉ nằm trong môi trường của Edge Function, không bao giờ xuống trình duyệt.
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const ROLES = ["ADMIN", "CONSULTANT", "ACCOUNTANT", "TEACHER", "STUDENT"];
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const matKhauHopLe = (p: unknown): p is string => typeof p === "string" && new TextEncoder().encode(p).length >= 8 && new TextEncoder().encode(p).length <= 72;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { message: "Chỉ nhận POST" });
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return json(401, { message: "Chưa đăng nhập" });
  const { data: actor } = await admin.from("users").select("id, role, isActive").eq("authId", auth.user.id).maybeSingle();
  if (!actor || !actor.isActive || actor.role !== "ADMIN") return json(403, { message: "Chỉ ADMIN được quản lý tài khoản" });

  const body = await req.json().catch(() => null);
  if (!body || typeof body.action !== "string") return json(400, { message: "Thiếu action" });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? null;
  const nhatKy = (action: string, entityId: number, after?: object) =>
    admin.from("audit_logs").insert({ actorId: actor.id, action, entity: "users", entityId: String(entityId), after: after ?? null, ip });

  if (body.action === "tao") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const name = String(body.name ?? "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !name || !ROLES.includes(body.role)) return json(400, { message: "Email, tên hoặc vai trò không hợp lệ" });
    if (body.role === "STUDENT" && !email.endsWith("@gmail.com")) return json(400, { message: "Học viên phải dùng địa chỉ @gmail.com" });
    if (!matKhauHopLe(body.password)) return json(400, { message: "Mật khẩu phải dài từ 8 đến 72 ký tự" });
    const { data, error } = await admin.auth.admin.createUser({ email, password: body.password, email_confirm: true });
    if (error) return json(/already|exists|registered/i.test(error.message) ? 409 : 400, { message: /already|exists|registered/i.test(error.message) ? "Email này đã có tài khoản" : "Không tạo được tài khoản" });
    const { data: u, error: loiHoSo } = await admin.rpc("tao_ho_so_nguoi_dung", { auth_id: data.user.id, p_email: email, p_name: name, p_role: body.role });
    if (loiHoSo || !u) {
      await admin.auth.admin.deleteUser(data.user.id); // không để lại tài khoản Auth không có hồ sơ
      return json(400, { message: "Không tạo được tài khoản" });
    }
    await nhatKy("CREATE_USER", u.id, { role: u.role });
    return json(201, { id: u.id, email: u.email, name: u.name, role: u.role, isActive: u.isActive, createdAt: u.createdAt });
  }

  // Các thao tác còn lại nhận id số nguyên của public.users
  const id = Number(body.id);
  const { data: dich } = Number.isInteger(id) ? await admin.from("users").select("id, authId").eq("id", id).maybeSingle() : { data: null };
  if (!dich?.authId) return json(404, { message: "Không có tài khoản này" });
  if (dich.id === actor.id) return json(400, { message: body.action === "dat_lai_mat_khau" ? "Dùng trang đổi mật khẩu cho chính mình" : "Không thể tự khóa tài khoản của mình" });

  if (body.action === "khoa" || body.action === "mo_khoa") {
    const { error } = await admin.auth.admin.updateUserById(dich.authId, { ban_duration: body.action === "khoa" ? "876000h" : "none" });
    if (error) return json(500, { message: "Không đổi được trạng thái" });
    if (body.action === "khoa") await admin.rpc("thu_hoi_phien", { auth_id: dich.authId }); // dự phòng: trigger cũng đã thu hồi
    await nhatKy(body.action === "khoa" ? "LOCK_USER" : "UNLOCK_USER", dich.id);
    return new Response(null, { status: 204 });
  }
  if (body.action === "dat_lai_mat_khau") {
    if (!matKhauHopLe(body.password)) return json(400, { message: "Mật khẩu phải dài từ 8 đến 72 ký tự" });
    const { error } = await admin.auth.admin.updateUserById(dich.authId, { password: body.password });
    if (error) return json(500, { message: "Không đặt lại được mật khẩu" });
    await admin.rpc("thu_hoi_phien", { auth_id: dich.authId });
    await nhatKy("RESET_PASSWORD", dich.id);
    return new Response(null, { status: 204 });
  }
  return json(400, { message: "action không hợp lệ" });
});
