import { createClient } from "npm:@supabase/supabase-js@2";

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
export const trong = (status = 204) => new Response(null, { status });

// service_role chỉ ở môi trường Edge Function; không bao giờ xuống trình duyệt
export const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });

// Client chạy với JWT của người gọi: RLS và kiểm vai trò trong RPC áp dụng theo người đó
export const nguoiGoi = (req: Request) =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("authorization") ?? "" } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

// Lỗi RPC (Postgres) -> mã HTTP như phía web: 42501 = 403, P0002 = 404, 23505 = 409, 28000/PGRST301 = 401, còn lại 400
export const loiRpc = (e: { code?: string; message?: string }) =>
  json({ "42501": 403, "P0002": 404, "23505": 409, "28000": 401, "PGRST301": 401 }[e.code ?? ""] ?? 400, { message: e.message ?? "Không thực hiện được." });

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const khoa = (ten: string) => {
  const v = b64(Deno.env.get(ten) ?? "");
  if (v.length !== 32) throw new Error(`${ten} chưa đặt hoặc không đủ 32 byte (base64)`);
  return v;
};
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

// base64(iv 12 byte | tag 16 byte | dữ liệu): cùng định dạng với NestJS cũ nên dữ liệu chuyển sang không phải giải mã lại.
// WebCrypto AES-GCM trả dữ liệu||tag nên đảo thứ tự khi ghép/tách.
export async function maHoaCccd(plain: string) {
  const k = await crypto.subtle.importKey("raw", khoa("NATIONAL_ID_ENC_KEY"), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const out = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: 128 }, k, new TextEncoder().encode(plain)));
  const data = out.slice(0, out.length - 16), tag = out.slice(out.length - 16);
  return btoa(String.fromCharCode(...iv, ...tag, ...data));
}
export async function giaiMaCccd(stored: string) {
  const raw = b64(stored);
  const k = await crypto.subtle.importKey("raw", khoa("NATIONAL_ID_ENC_KEY"), "AES-GCM", false, ["decrypt"]);
  const joined = new Uint8Array([...raw.slice(28), ...raw.slice(12, 28)]);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), tagLength: 128 }, k, joined));
}
export async function bamCccd(plain: string) {
  const k = await crypto.subtle.importKey("raw", khoa("NATIONAL_ID_HMAC_KEY"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(plain)));
}
