/* eslint-disable @typescript-eslint/no-explicit-any -- JSON từ client và từ RPC có dạng tùy route; kiểm kiểu thật nằm ở RPC/Edge Function */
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

// ======================= Mốc B =======================
const rpc = <T = any>(sb: SupabaseClient, ten: string, args?: object) => lay<T>(sb.rpc(ten, args) as any);
const so = (v: unknown) => (v === undefined || v === null || v === "" ? null : Number(v));
const khong404 = (v: unknown, msg = "Không tìm thấy") => {
  if (v === null || v === undefined) throw new LoiHttp(404, msg);
  return v;
};

// Gọi Edge Function bằng JWT của người xem (hoặc khóa anon với khách); lỗi trả đúng mã và câu tiếng Việt
async function goiHam(sb: SupabaseClient, ten: string, payload: object) {
  const { data } = await sb.auth.getSession();
  const res = await fetch(`${URL_SB}/functions/v1/${ten}`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: ANON, authorization: `Bearer ${data.session?.access_token ?? ANON}` },
    body: JSON.stringify(payload),
  });
  if (res.status === 204) return undefined;
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new LoiHttp(res.status, (j as { message?: string }).message ?? "Không thực hiện được.");
  return j;
}

// ---- Công khai (khách) ----
r("GET", "public/site-info", ({ sb }) => rpc(sb, "cong_khai_site_info"));
r("GET", "public/courses", ({ sb }) => rpc(sb, "cong_khai_khoa_hoc"));
r("GET", "public/courses/([^/]+)", async ({ sb, p }) => khong404(await rpc(sb, "cong_khai_khoa_hoc", { p_code: p[0] })));
r("GET", "public/intakes", ({ sb }) => rpc(sb, "cong_khai_khai_giang"));
r("GET", "public/posts", ({ sb, query }) => rpc(sb, "cong_khai_bai_viet", { p_q: query.get("q") }));
r("GET", "public/posts/([^/]+)", async ({ sb, p }) => khong404(await rpc(sb, "cong_khai_bai_viet", { p_slug: decodeURIComponent(p[0]) })));
r("GET", "public/faqs", ({ sb }) => rpc(sb, "cong_khai_faqs_json"));
r("POST", "public/consultations", ({ sb, body }) => goiHam(sb, "public-admissions", { ...body, action: "consultation" }));
r("POST", "public/registrations", ({ sb, body }) => goiHam(sb, "public-admissions", { ...body, action: "registration" }));
r("POST", "public/lookup", async ({ sb, body }) => {
  const code = String(body.code ?? "").trim().toUpperCase(), phone = String(body.phone ?? "").trim();
  if (!/^MH[A-Z0-9]{8}$/.test(code)) throw new LoiHttp(400, "Mã đăng ký không đúng định dạng");
  if (!/^0\d{9}$/.test(phone)) throw new LoiHttp(400, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0");
  return khong404(await rpc(sb, "cong_khai_tra_cuu", { p_code: code, p_phone: phone }), "Không tìm thấy hồ sơ khớp mã và số điện thoại");
});

// ---- Thi thử (khách và học viên) ----
r("GET", "exams/overview", ({ sb }) => rpc(sb, "thi_tong_quan"));
r("POST", "exams/trial", ({ sb, body }) => rpc(sb, "bat_dau_thi_thu", { p_code: body.licenseClassCode, p_paper: so(body.paperId) }));
r("POST", "exams/trial/submit", ({ sb, body }) => rpc(sb, "nop_thi_thu", { p_token: String(body.token ?? ""), p_answers: body.answers ?? [] }));

// ---- Học viên: học tập, thi thử, ôn tập (BR27: chưa đủ Đợt 1 -> 403 ACCOUNT_PENDING_ACTIVATION, web đưa về /student/payments) ----
r("GET", "student/overview", ({ sb }) => rpc(sb, "hv_tong_quan"));
r("GET", "student/theory", ({ sb }) => rpc(sb, "hv_ly_thuyet"));
r("GET", "student/lessons/(\\d+)", ({ sb, p, query }) => rpc(sb, "hv_bai_hoc", { p_id: Number(p[0]), p_enrollment: so(query.get("enrollmentId")) }));
r("POST", "student/lessons/(\\d+)/complete", ({ sb, p, body }) => rpc(sb, "hv_hoan_thanh_bai", { p_id: Number(p[0]), p_enrollment: so(body.enrollmentId) }));
r("GET", "student/wrong-questions", ({ sb }) => rpc(sb, "hv_cau_sai"));
r("GET", "student/documents", ({ sb }) => rpc(sb, "hv_giay_to"));
r("PATCH", "student/documents/([A-Z_]+)", async ({ sb, p, body }) => {
  await rpc(sb, "hv_danh_dau_giay_to", { p_reg: Number(body.registrationId), p_type: p[0], p_submitted: body.submitted === true });
});
r("GET", "student/exams", ({ sb }) => rpc(sb, "thi_lich_su"));
r("POST", "student/exams", ({ sb, body }) => rpc(sb, "bat_dau_thi", { p_enrollment: Number(body.enrollmentId), p_paper: so(body.paperId) }));
r("GET", "student/exams/(\\d+)", ({ sb, p }) => rpc(sb, "thi_xem_luot", { p_id: Number(p[0]) }));
r("POST", "student/exams/(\\d+)/submit", ({ sb, p, body }) => rpc(sb, "nop_bai", { p_id: Number(p[0]), p_answers: body.answers ?? [] }));
r("GET", "practice/questions", ({ sb, query }) => rpc(sb, "on_tap_cau_hoi", { p_code: query.get("licenseClassCode"), p_module: so(query.get("moduleId")), p_critical: query.get("critical") === "true" }));
r("GET", "practice/search", ({ sb, query }) => rpc(sb, "on_tap_tim", { p_q: query.get("q"), p_code: query.get("licenseClassCode"), p_sort: query.get("sort") }));
r("POST", "practice/check", ({ sb, body }) => rpc(sb, "on_tap_kiem_tra", { p_question: Number(body.questionId), p_answer: Number(body.answerId) }));

// ---- Tuyển sinh (ADMIN, CONSULTANT) ----
r("GET", "admissions/registrations", ({ sb, query }) => rpc(sb, "ho_so_danh_sach", { p_status: query.get("status"), p_lead: query.get("leadSource"), p_callback_due: query.get("callbackDue") === "true" }));
r("GET", "admissions/registrations/(\\d+)", async ({ sb, p }) => {
  const ho_so = await rpc(sb, "ho_so_chi_tiet", { p_id: Number(p[0]) });
  // CCCD: ADMIN thấy đủ (ghi audit_logs), tư vấn viên chỉ thấy 6 số đầu. Lỗi/thiếu khóa thì vẫn mở được hồ sơ, chỉ không hiện CCCD.
  const cccd = await goiHam(sb, "xem-cccd", { registrationId: Number(p[0]) }).catch(() => null);
  return { ...ho_so, nationalId: (cccd as { nationalId?: string } | null)?.nationalId ?? null };
});
r("PATCH", "admissions/registrations/(\\d+)/status", async ({ sb, p, body }) => {
  await rpc(sb, "ho_so_chuyen_trang_thai", { p_id: Number(p[0]), p_status: body.status, p_note: body.note ?? null });
});
r("PATCH", "admissions/registrations/(\\d+)/lead", async ({ sb, p, body }) => {
  const patch: Record<string, unknown> = {};
  if ("leadSource" in body) patch.leadSource = body.leadSource;
  if ("nextCallbackAt" in body) patch.nextCallbackAt = body.nextCallbackAt;
  await rpc(sb, "ho_so_nguon_khach", { p_id: Number(p[0]), p_patch: patch });
});
r("POST", "admissions/registrations/(\\d+)/notes", async ({ sb, p, body }) => { await rpc(sb, "ho_so_them_ghi_chu", { p_id: Number(p[0]), p_note: String(body.note ?? "") }); });
r("POST", "admissions/registrations/(\\d+)/enroll", async ({ sb, p, body }) => { await rpc(sb, "ho_so_ghi_danh", { p_id: Number(p[0]), p_class_id: Number(body.classId) }); });
r("GET", "admissions/registrations/(\\d+)/documents", ({ sb, p }) => rpc(sb, "ho_so_giay_to", { p_reg: Number(p[0]) }));
r("PUT", "admissions/registrations/(\\d+)/documents/([A-Z_]+)", async ({ sb, p, body }) => { await rpc(sb, "ho_so_duyet_giay_to", { p_reg: Number(p[0]), p_type: p[1], p_status: body.status, p_note: body.note ?? null }); });

// ---- Thanh toán (PayOS qua Edge Function; ghi nhận qua ghi_nhan_da_tra) ----
r("GET", "payments/me", ({ sb }) => rpc(sb, "thanh_toan_cua_toi"));
r("POST", "payments/payos", ({ sb, body }) => goiHam(sb, "payos-create-link", { registrationId: Number(body.registrationId), option: body.option }));
r("POST", "admin/payments/payos", ({ sb, body }) => goiHam(sb, "payos-create-link", { registrationId: Number(body.registrationId), option: body.option }));
r("GET", "payments/orders/(\\d+)", ({ sb, p }) => rpc(sb, "thanh_toan_trang_thai", { p_order: Number(p[0]) }));
r("POST", "payments/payos/sync/(\\d+)", ({ sb, p }) => goiHam(sb, "payos-sync", { orderCode: Number(p[0]) }));
r("GET", "payments/receipts/(\\d+)", ({ sb, p }) => rpc(sb, "thanh_toan_bien_nhan", { p_id: Number(p[0]) }));
r("GET", "payments/registrations/(\\d+)", ({ sb, p }) => rpc(sb, "thanh_toan_ho_so", { p_reg: Number(p[0]) }));
r("GET", "admin/payments", ({ sb, query }) => rpc(sb, "thanh_toan_danh_sach", { p_channel: query.get("channel"), p_status: query.get("status"), p_from: query.get("from")?.slice(0, 10) ?? null, p_to: query.get("to")?.slice(0, 10) ?? null }));
r("GET", "admin/payments/debts", ({ sb }) => rpc(sb, "thanh_toan_cong_no"));
r("GET", "admin/payments/fee-plans", ({ sb }) => rpc(sb, "thanh_toan_goi_phi"));
r("PUT", "admin/payments/fee-plans/(\\d+)", ({ sb, p, body }) => rpc(sb, "sua_hoc_phi", { p_id: Number(p[0]), p_tuition: Number(body.tuition), p_installments: body.installments ?? [] }));
r("POST", "admin/payments/cash", ({ sb, body }) =>
  rpc(sb, "thu_quay", { p_reg: Number(body.registrationId), p_option: body.option ?? null, p_amount: so(body.amount), p_method: body.method, p_receipt: body.receiptCode ?? null, p_paid_date: body.paidDate?.slice(0, 10) ?? null, p_note: body.note ?? null }));
r("POST", "admin/payments/cash/(\\d+)/cancel", ({ sb, p, body }) => rpc(sb, "huy_phieu_thu", { p_id: Number(p[0]), p_reason: String(body.reason ?? "") }));
