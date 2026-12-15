import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Bảng ánh xạ trung tâm: đường dẫn /api cũ (NestJS) -> hàm Supabase, giữ nguyên dạng JSON trả về.
// Chạy ở server (Route Handler /api/[...path] và layDuLieuXacThuc), luôn với JWT của người xem nên RLS quyết định quyền.
export class LoiHttp extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export type Ctx = { sb: SupabaseClient; body: Record<string, any>; query: URLSearchParams; p: string[] };
type Handler = (c: Ctx) => Promise<unknown>; // trả undefined = 204
const bang: [string, RegExp, Handler][] = [];
const r = (method: string, pattern: string, h: Handler) => bang.push([method, new RegExp(`^${pattern}$`), h]);

export async function chayRoute(sb: SupabaseClient, method: string, path: string, query: URLSearchParams, body: unknown) {
  for (const [m, re, h] of bang) {
    const kq = m === method && re.exec(path);
    if (kq) return h({ sb, body: (body ?? {}) as Ctx["body"], query, p: kq.slice(1) });
  }
  throw new LoiHttp(501, `Route ${method} /api/${path} chưa nối sang Supabase`);
}

// Lỗi Postgres/PostgREST -> mã HTTP và câu tiếng Việt (RAISE EXCEPTION trong RPC đã là tiếng Việt)
export function loiTuDb(e: { code?: string; message?: string } | null): never {
  const status = e?.code === "42501" ? 403 : e?.code === "28000" ? 401 : e?.code === "23505" ? 409 : e?.code === "PGRST301" ? 401 : 400;
  throw new LoiHttp(status, e?.message || "Không thực hiện được.");
}
export const lay = async <T>(q: PromiseLike<{ data: T; error: any }>): Promise<T> => {
  const { data, error } = await q;
  if (error) loiTuDb(error);
  return data;
};

// ---- Auth (Mốc A) ----
const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
// Chưa có ô Turnstile trên form đăng nhập: dev cục bộ dùng token thử của Cloudflare (luôn qua); production phải gửi captchaToken thật.
const captcha = (b: Ctx["body"]) => (b.captchaToken as string | undefined) ?? (process.env.NODE_ENV === "production" ? undefined : "XXXX.DUMMY.TOKEN.XXXX");

r("POST", "auth/login", async ({ sb, body }) => {
  const { error } = await sb.auth.signInWithPassword({ email: String(body.email ?? ""), password: String(body.password ?? ""), options: { captchaToken: captcha(body) } });
  if (error) throw new LoiHttp(error.status === 429 ? 429 : 401, error.status === 429 ? "Thử quá nhiều lần." : "Email hoặc mật khẩu không đúng");
  // Sai vai trò: báo lỗi và hủy phiên vừa tạo
  const { data, error: loiCong } = await sb.rpc("kiem_tra_cong_dang_nhap", { cong: body.portal ?? null });
  if (loiCong) {
    await sb.auth.signOut();
    throw new LoiHttp(loiCong.code === "42501" ? 403 : 401, loiCong.code === "42501" ? loiCong.message : "Email hoặc mật khẩu không đúng");
  }
  void data;
  return lay(sb.rpc("auth_me"));
});
r("GET", "auth/me", async ({ sb }) => {
  const me = await lay(sb.rpc("auth_me"));
  if (!me) throw new LoiHttp(401, "Chưa đăng nhập");
  return me;
});
r("POST", "auth/logout", async ({ sb }) => {
  await sb.auth.signOut();
});
r("POST", "auth/change-password", async ({ sb, body }) => {
  const { data: u } = await sb.auth.getUser();
  if (!u.user?.email) throw new LoiHttp(401, "Chưa đăng nhập");
  // Kiểm mật khẩu hiện tại bằng client riêng (không đụng phiên đang dùng)
  const kiem = createClient(URL_SB, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: sai } = await kiem.auth.signInWithPassword({ email: u.user.email, password: String(body.currentPassword ?? ""), options: { captchaToken: captcha(body) } });
  if (sai) throw new LoiHttp(400, "Mật khẩu hiện tại không đúng");
  const moi = String(body.newPassword ?? "");
  if (moi.length < 8 || new TextEncoder().encode(moi).length > 72) throw new LoiHttp(400, "Mật khẩu phải dài từ 8 đến 72 ký tự");
  const { error } = await sb.auth.updateUser({ password: moi });
  if (error) throw new LoiHttp(400, "Không đổi được mật khẩu");
  await sb.auth.signOut({ scope: "others" }); // các phiên khác bị đăng xuất, phiên này giữ
});

// ---- Quản lý tài khoản (ADMIN): ghi qua Edge Function admin-users (Admin API), đọc qua RLS ----
async function adminUsers(sb: SupabaseClient, payload: object) {
  const { data } = await sb.auth.getSession();
  const res = await fetch(`${URL_SB}/functions/v1/admin-users`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: ANON, authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify(payload),
  });
  if (res.status === 204) return undefined;
  const j = await res.json().catch(() => ({}) as { message?: string });
  if (!res.ok) throw new LoiHttp(res.status, j.message ?? "Không thực hiện được.");
  return j;
}
r("GET", "users", ({ sb }) => lay(sb.from("users").select("id,email,name,role,isActive,createdAt").order("id")));
r("POST", "users", ({ sb, body }) => adminUsers(sb, { action: "tao", ...body }));
r("PATCH", "users/(\\d+)/status", ({ sb, body, p }) => adminUsers(sb, { action: body.isActive ? "mo_khoa" : "khoa", id: Number(p[0]) }));
r("POST", "users/(\\d+)/reset-password", ({ sb, body, p }) => adminUsers(sb, { action: "dat_lai_mat_khau", id: Number(p[0]), password: body.password }));
