/* eslint-disable @typescript-eslint/no-explicit-any -- JSON từ client và từ RPC có dạng tùy route; kiểm kiểu thật nằm ở RPC/Edge Function */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { docNhap } from "./nhap-cau-hoi";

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
  const status = e?.code === "42501" ? 403 : e?.code === "28000" ? 401 : e?.code === "23505" ? 409 : e?.code === "23P01" ? 409 : e?.code === "P0002" ? 404 : e?.code === "55000" ? 503 : e?.code === "PGRST301" ? 401 : 400;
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
// Không có site key và đang chạy cục bộ (dev hoặc Supabase localhost): gửi token thử của Cloudflare. Ngoài ra chỉ nhận token thật từ form.
const tokenThu = !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (process.env.NODE_ENV !== "production" || /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URL_SB ?? ""));
const captcha = (b: Ctx["body"]) => (b.captchaToken as string | undefined) || (tokenThu ? "XXXX.DUMMY.TOKEN.XXXX" : undefined);

const FIVE_ROLES = new Set(["STUDENT", "TEACHER", "CONSULTANT", "ACCOUNTANT", "ADMIN"]);

r("POST", "auth/login", async ({ sb, body }) => {
  const { error } = await sb.auth.signInWithPassword({ email: String(body.email ?? ""), password: String(body.password ?? ""), options: { captchaToken: captcha(body) } });
  if (error) throw new LoiHttp(error.status === 429 ? 429 : 401, error.status === 429 ? "Thử quá nhiều lần." : error.code === "captcha_failed" ? "Xác minh không thành công. Hãy thử lại." : "Email hoặc mật khẩu không đúng");
  const requestedPortal = body.portal ? String(body.portal).trim().toUpperCase() : null;
  // Kiểm tra trạng thái hoạt động & lấy vai trò thực từ DB (giữ tương thích cổng STAFF cũ cho script/test API)
  const rpcPortal = requestedPortal === "STAFF" ? "STAFF" : null;
  const { data: actualRole, error: loiCong } = await sb.rpc("kiem_tra_cong_dang_nhap", { cong: rpcPortal });
  if (loiCong) {
    await sb.auth.signOut();
    throw new LoiHttp(loiCong.code === "42501" ? 403 : 401, loiCong.code === "42501" ? loiCong.message : "Email hoặc mật khẩu không đúng");
  }
  if (requestedPortal && requestedPortal !== "STAFF") {
    if (!FIVE_ROLES.has(requestedPortal) || String(actualRole) !== requestedPortal) {
      await sb.auth.signOut();
      throw new LoiHttp(403, "Tài khoản này không thuộc vai trò đã chọn. Hãy chọn lại đúng vai trò.");
    }
  }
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
  if (sai) throw new LoiHttp(400, sai.code === "captcha_failed" ? "Xác minh không thành công. Hãy thử lại." : "Mật khẩu hiện tại không đúng");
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
// RLS chỉ lọc dòng (200 với dòng của chính mình): GET của ADMIN mà bảng hoặc RPC dùng chung với vai trò khác phải kiểm ở đây
const chiAdmin = async (sb: SupabaseClient) => {
  if ((await lay(sb.rpc("auth_role"))) !== "ADMIN") throw new LoiHttp(403, "Không có quyền");
};
// Đọc song song với kiểm vai trò (đỡ một lượt khứ hồi); lỗi quyền luôn được báo trước, dữ liệu chỉ trả khi qua cổng
const docChiAdmin = async <T>(sb: SupabaseClient, q: Promise<T>) => {
  q.catch(() => {});
  await chiAdmin(sb);
  return q;
};
r("GET", "users", async ({ sb }) => {
  await chiAdmin(sb);
  const ds = await lay(sb.from("users").select("id,email,name,role,isActive,createdAt").order("id"));
  // Cột là timestamp không múi giờ (UTC): thêm Z như API cũ, nếu không trình duyệt hiển thị lệch 7 giờ
  return ds!.map((u) => ({ ...u, createdAt: new Date(`${u.createdAt}Z`).toISOString() }));
});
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
r("GET", "admissions/registrations", ({ sb, query }) => rpc(sb, "ho_so_danh_sach", { p_status: query.get("status"), p_lead: query.get("leadSource"), p_callback_due: (query.get("callbackDue") ?? query.get("denHanGoiLai")) === "true" }));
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

// ======================= Mốc C =======================
const gio = (v: string | null) => (v ? v : null);

// ---- Xe, ghi danh ----
r("GET", "vehicles", ({ sb }) => rpc(sb, "xe_danh_sach"));
r("POST", "vehicles", ({ sb, body }) => rpc(sb, "xe_luu", { p_id: null, p: body }));
r("PATCH", "vehicles/(\\d+)", ({ sb, p, body }) => rpc(sb, "xe_luu", { p_id: Number(p[0]), p: body }));
r("DELETE", "vehicles/(\\d+)", async ({ sb, p }) => { await rpc(sb, "xe_xoa", { p_id: Number(p[0]) }); });
r("GET", "enrollments", ({ sb }) => rpc(sb, "ghi_danh_xem"));
r("GET", "enrollments/(\\d+)", ({ sb, p }) => rpc(sb, "ghi_danh_xem", { p_id: Number(p[0]) }));

// ---- Giáo viên, phân công (BR02, BR11), lịch rảnh, yêu cầu ----
r("GET", "admin/teachers", ({ sb }) => rpc(sb, "gv_danh_sach"));
r("GET", "admin/assignments", ({ sb }) => rpc(sb, "phan_cong_danh_sach"));
r("POST", "admin/assignments", ({ sb, body }) => rpc(sb, "phan_cong", { p_enrollment: Number(body.enrollmentId), p_teacher: Number(body.teacherId), p_reason: body.reason ?? null }));
r("POST", "admin/assignments/(\\d+)/end", async ({ sb, p, body }) => { await rpc(sb, "phan_cong_ket_thuc", { p_enrollment: Number(p[0]), p_reason: body.reason ?? null }); });
r("GET", "teacher/students", ({ sb }) => rpc(sb, "gv_hoc_vien"));
r("GET", "teacher/students/(\\d+)", ({ sb, p }) => rpc(sb, "gv_hoc_vien", { p_id: Number(p[0]) }));
r("GET", "teacher/availabilities", ({ sb, query }) => rpc(sb, "lich_ranh_danh_sach", { p_admin: false, p_teacher: null, p_from: gio(query.get("from")), p_to: gio(query.get("to")) }));
r("GET", "admin/teacher-availabilities", ({ sb, query }) => rpc(sb, "lich_ranh_danh_sach", { p_admin: true, p_teacher: so(query.get("teacherId")), p_from: gio(query.get("from")), p_to: gio(query.get("to")) }));
r("POST", "teacher/availabilities", ({ sb, body }) => rpc(sb, "lich_ranh_luu", { p_id: null, p: body }));
r("PATCH", "teacher/availabilities/(\\d+)", ({ sb, p, body }) => rpc(sb, "lich_ranh_luu", { p_id: Number(p[0]), p: body }));
r("DELETE", "teacher/availabilities/(\\d+)", async ({ sb, p }) => { await rpc(sb, "lich_ranh_xoa", { p_id: Number(p[0]) }); });
r("GET", "teacher/requests", ({ sb }) => rpc(sb, "yeu_cau_gv_danh_sach", { p_admin: false }));
r("POST", "teacher/requests", ({ sb, body }) => rpc(sb, "yeu_cau_gv_tao", { p_enrollment: Number(body.enrollmentId), p_type: body.type, p_content: body.content }));
r("GET", "admin/teacher-requests", ({ sb }) => rpc(sb, "yeu_cau_gv_danh_sach", { p_admin: true }));
r("POST", "admin/teacher-requests/(\\d+)/review", async ({ sb, p, body }) => { await rpc(sb, "yeu_cau_gv_duyet", { p_id: Number(p[0]), p_approve: body.approve, p_note: body.note ?? null }); });

// ---- Lịch thực hành (BR16), lịch lý thuyết ----
r("GET", "admin/practice/schedules", ({ sb }) => docChiAdmin(sb, rpc(sb, "th_danh_sach")));
for (const ai of ["teacher/practice/schedules", "student/practice"]) r("GET", ai, ({ sb }) => rpc(sb, "th_danh_sach"));
r("POST", "admin/practice/schedules", ({ sb, body }) => rpc(sb, "th_luu", { p_id: null, p: body }));
r("PATCH", "admin/practice/schedules/(\\d+)", ({ sb, p, body }) => rpc(sb, "th_luu", { p_id: Number(p[0]), p: body }));
r("POST", "teacher/practice/schedules/(\\d+)/confirm", ({ sb, p }) => rpc(sb, "th_xac_nhan", { p_id: Number(p[0]) }));
r("POST", "teacher/practice/schedules/(\\d+)/session", ({ sb, p, body }) => rpc(sb, "th_ghi_nhan", { p_id: Number(p[0]), p: body }));
r("GET", "admin/theory-schedules", ({ sb, query }) =>
  docChiAdmin(sb, rpc(sb, "lt_danh_sach", { p_class: so(query.get("classId")), p_teacher: so(query.get("teacherId")), p_from: gio(query.get("from")), p_to: gio(query.get("to")) })));
for (const ai of ["teacher/theory-schedules", "student/theory-schedules"]) r("GET", ai, ({ sb }) => rpc(sb, "lt_danh_sach"));
r("POST", "admin/theory-schedules", ({ sb, body }) => rpc(sb, "lt_luu", { p_id: null, p: body }));
r("PATCH", "admin/theory-schedules/(\\d+)", ({ sb, p, body }) => rpc(sb, "lt_luu", { p_id: Number(p[0]), p: body }));

// ---- DAT. Nhập file Excel/CSV do app/api/[...path]/route.ts chuyển sang /api/dat/import, không qua bảng này ----
const boLop = (e: any) => ({ ...e, class: undefined }); // API cũ không trả lớp ở đây
r("GET", "dat/progress", async ({ sb }) => (await rpc<any[]>(sb, "dat_tien_do")).map(boLop));
r("GET", "dat/progress/(\\d+)", async ({ sb, p }) => boLop(await rpc(sb, "dat_tien_do", { p_id: Number(p[0]) })));
r("GET", "admin/dat/providers", ({ sb }) => rpc(sb, "dat_nguon"));
r("POST", "admin/dat/providers", ({ sb, body }) => rpc(sb, "dat_nguon_luu", { p_id: null, p: body }));
r("PATCH", "admin/dat/providers/(\\d+)", ({ sb, p, body }) => rpc(sb, "dat_nguon_luu", { p_id: Number(p[0]), p: body }));
r("GET", "admin/dat/devices", ({ sb }) => rpc(sb, "dat_thiet_bi"));
r("POST", "admin/dat/devices", ({ sb, body }) => rpc(sb, "dat_thiet_bi_luu", { p_id: null, p: body }));
r("PATCH", "admin/dat/devices/(\\d+)", ({ sb, p, body }) => rpc(sb, "dat_thiet_bi_luu", { p_id: Number(p[0]), p: body }));
r("DELETE", "admin/dat/(providers|devices)/(\\d+)", async ({ sb, p }) => { await rpc(sb, "dat_xoa", { p_loai: p[0], p_id: Number(p[1]) }); });
r("GET", "admin/dat/imports", async ({ sb }) =>
  (await rpc<any[]>(sb, "dat_lich_su_nhap")).map((j) => ({ ...j, updatedAt: j.updatedAt && new Date(j.updatedAt.replace(/Z?$/, "Z")).toISOString() })));
r("GET", "admin/dat/sessions", ({ sb, query }) => rpc(sb, "dat_phien", { p_source: gio(query.get("source")), p_verification: gio(query.get("verification")), p_enrollment: so(query.get("enrollmentId")) }));
r("POST", "admin/dat/sessions/manual", ({ sb, body }) => rpc(sb, "dat_nhap_tay", { p: body }));
r("POST", "teacher/dat/sessions", ({ sb, body }) => rpc(sb, "teacher_nhap_dat", { p: body }));
r("PATCH", "admin/dat/sessions/(\\d+)", ({ sb, p, body }) => rpc(sb, "dat_hieu_chinh", { p_id: Number(p[0]), p: body }));

// ---- Thông báo, nhắc nhở ----
r("GET", "notifications/me", ({ sb }) => rpc(sb, "tb_cua_toi"));
r("GET", "notifications/unread-count", ({ sb }) => rpc(sb, "tb_chua_doc"));
r("POST", "notifications/(\\d+)/read", async ({ sb, p }) => { await rpc(sb, "tb_da_doc", { p_id: Number(p[0]) }); });
r("POST", "notifications/read-all", async ({ sb }) => { await rpc(sb, "tb_da_doc"); });
r("GET", "notifications/targets", ({ sb }) => rpc(sb, "tb_doi_tuong"));
r("GET", "notifications/sent", ({ sb }) => rpc(sb, "tb_da_gui"));
r("POST", "notifications", async ({ sb, body }) => {
  const kq = await rpc(sb, "tb_gui", { p: body });
  // Thông báo đã lưu rồi: gửi email lỗi thì dòng nhận vẫn PENDING để cron gửi lại, không báo lỗi cho người gửi
  if (kq.email === "PENDING") await goiHam(sb, "send-email-resend", {}).catch(() => undefined);
  return kq;
});
r("POST", "admin/reminders/run-now", ({ sb }) => rpc(sb, "nhac_nho_chay_ngay"));
r("GET", "admin/reminders/tuition-alerts", ({ sb }) => rpc(sb, "nhac_nho_canh_bao"));

// ---- Kỳ thi (BR17, BR22) ----
r("GET", "admin/exam-sessions", ({ sb }) => rpc(sb, "kt_danh_sach"));
r("POST", "admin/exam-sessions", ({ sb, body }) => rpc(sb, "kt_luu", { p_id: null, p: body }));
r("PATCH", "admin/exam-sessions/(\\d+)", ({ sb, p, body }) => rpc(sb, "kt_luu", { p_id: Number(p[0]), p: body }));
r("GET", "admin/exam-sessions/(\\d+)", ({ sb, p }) => rpc(sb, "kt_chi_tiet", { p_id: Number(p[0]) }));
r("POST", "admin/exam-sessions/(\\d+)/registrations", ({ sb, p, body }) => rpc(sb, "kt_them", { p_session: Number(p[0]), p_enrollment: Number(body.enrollmentId) }));
r("DELETE", "admin/exam-registrations/(\\d+)", async ({ sb, p }) => { await rpc(sb, "kt_go", { p_id: Number(p[0]) }); });
r("PATCH", "admin/exam-registrations/(\\d+)/simulation", ({ sb, p, body }) => rpc(sb, "kt_mo_phong", { p_id: Number(p[0]), p_score: so(body.score) }));
r("POST", "admin/exam-registrations/(\\d+)/review", ({ sb, p, body }) => rpc(sb, "kt_duyet", { p_id: Number(p[0]), p_approve: body.approve }));
r("PATCH", "admin/exam-registrations/(\\d+)/result", ({ sb, p, body }) => rpc(sb, "kt_ket_qua", { p_id: Number(p[0]), p_result: body.result, p_note: body.note ?? null }));
for (const ai of ["teacher/exam-registrations", "student/exam-registrations"]) r("GET", ai, ({ sb }) => rpc(sb, "kt_cua_toi"));
r("POST", "teacher/exam-registrations/(\\d+)/readiness", ({ sb, p, body }) => rpc(sb, "kt_san_sang", { p_id: Number(p[0]), p_ready: body.ready, p_comment: body.comment ?? null }));

// ---- Tập thêm, phí phát sinh ----
r("GET", "student/extra-bookings", ({ sb }) => rpc(sb, "tap_them_danh_sach", { p_admin: false }));
r("POST", "student/extra-bookings", ({ sb, body }) => rpc(sb, "tap_them_dat", { p: body }));
r("POST", "student/extra-bookings/(\\d+)/cancel", async ({ sb, p }) => { await rpc(sb, "tap_them_huy", { p_id: Number(p[0]) }); });
r("GET", "admin/extra-bookings", ({ sb, query }) => rpc(sb, "tap_them_danh_sach", { p_admin: true, p_status: gio(query.get("status")) }));
r("POST", "admin/extra-bookings/(\\d+)/review", ({ sb, p, body }) => rpc(sb, "tap_them_duyet", { p_id: Number(p[0]), p_status: body.status, p_vehicle: so(body.vehicleId), p_note: body.note ?? null }));
r("GET", "student/fees", ({ sb }) => rpc(sb, "phi_cua_toi"));
r("GET", "admin/fees", ({ sb, query }) => rpc(sb, "phi_danh_sach", { p_status: gio(query.get("status")), p_reg: so(query.get("registrationId")) }));
r("POST", "admin/fees", ({ sb, body }) => rpc(sb, "phi_tao", { p: body }));
r("POST", "admin/fees/(\\d+)/(pay|cancel)", async ({ sb, p }) => { await rpc(sb, "phi_chot", { p_id: Number(p[0]), p_thu: p[1] === "pay" }); });

// ---- Tuyển sinh còn lại: tài khoản, email, lớp, đợt, yêu cầu tư vấn ----
r("POST", "admissions/registrations/(\\d+)/account", async ({ sb, p, body }) => {
  // BR01: chỉ ADMIN (admin-users tự kiểm), chỉ hồ sơ đã duyệt; mật khẩu chỉ trả về một lần
  const hs = await rpc(sb, "ho_so_chi_tiet", { p_id: Number(p[0]) });
  if (hs.status !== "APPROVED") throw new LoiHttp(400, "Chỉ tạo tài khoản cho hồ sơ đang ở trạng thái Đã duyệt");
  const password = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(9)))).replace(/\+/g, "-").replace(/\//g, "_");
  const u = (await adminUsers(sb, { action: "tao", email: body.email, name: hs.fullName, role: "STUDENT", password })) as { email: string };
  // Email trên hồ sơ là mối nối tới tài khoản khi ghi danh
  const { error } = await sb.from("registrations").update({ email: u.email }).eq("id", Number(p[0]));
  if (error) loiTuDb(error);
  return { email: u.email, password };
});
r("POST", "admissions/registrations/(\\d+)/email", async ({ sb, p }) => { await goiHam(sb, "send-email-resend", { registrationId: Number(p[0]) }); });
r("GET", "admissions/classes", ({ sb }) => rpc(sb, "lop_danh_sach"));
r("POST", "admissions/classes", ({ sb, body }) => rpc(sb, "lop_luu", { p_id: null, p: body }));
r("PUT", "admissions/classes/(\\d+)", async ({ sb, p, body }) => { await rpc(sb, "lop_luu", { p_id: Number(p[0]), p: body }); });
r("DELETE", "admissions/classes/(\\d+)", async ({ sb, p }) => { await rpc(sb, "lop_xoa", { p_id: Number(p[0]) }); });
r("GET", "admissions/intakes", ({ sb }) => rpc(sb, "dot_danh_sach"));
r("POST", "admissions/intakes", ({ sb, body }) => rpc(sb, "dot_luu", { p_id: null, p: body }));
r("PUT", "admissions/intakes/(\\d+)", async ({ sb, p, body }) => { await rpc(sb, "dot_luu", { p_id: Number(p[0]), p: body }); });
r("GET", "admissions/consultations", ({ sb }) => rpc(sb, "tu_van_danh_sach"));
r("PATCH", "admissions/consultations/(\\d+)", async ({ sb, p, body }) => { await rpc(sb, "tu_van_dat_xu_ly", { p_id: Number(p[0]), p_handled: body.handled }); });

// ---- CMS, báo cáo, nhật ký. Xuất Excel/CSV báo cáo là Route Handler riêng /api/reports/export ----
r("GET", "admin/cms/(categories|posts|faqs|settings|dat-requirements)", ({ sb, p }) => rpc(sb, "cms_doc", { p_loai: p[0] }));
r("GET", "admin/cms/posts/(\\d+)", ({ sb, p }) => rpc(sb, "cms_doc", { p_loai: "posts", p_id: Number(p[0]) }));
r("POST", "admin/cms/(categories|posts|faqs)", ({ sb, p, body }) => rpc(sb, "cms_luu", { p_loai: p[0], p_id: null, p: body }));
r("PATCH", "admin/cms/(categories|posts|faqs)/(\\d+)", ({ sb, p, body }) => rpc(sb, "cms_luu", { p_loai: p[0], p_id: Number(p[1]), p: body }));
r("DELETE", "admin/cms/(categories|posts|faqs)/(\\d+)", async ({ sb, p }) => { await rpc(sb, "cms_xoa", { p_loai: p[0], p_id: Number(p[1]) }); });
r("PUT", "admin/cms/settings", ({ sb, body }) => rpc(sb, "cms_luu_cai_dat", { p: body }));
r("PUT", "admin/cms/dat-requirements/([^/]+)/([^/]+)", ({ sb, p, body }) => rpc(sb, "cms_luu_moc_dat", { p_code: p[0], p_transmission: p[1], p: body }));
r("GET", "reports/dashboard", ({ sb }) => rpc(sb, "bc_tong_quan"));
r("GET", "reports/admin", ({ sb, query }) => rpc(sb, "bc_quan_tri", { p_months: so(query.get("months")) }));
r("GET", "admin/audit-logs", ({ sb, query }) => rpc(sb, "nhat_ky_danh_sach", { p_actor: so(query.get("actorId")), p_action: gio(query.get("action")), p_from: query.get("from")?.slice(0, 10) || null, p_to: query.get("to")?.slice(0, 10) || null, p_page: so(query.get("page")) ?? 1 }));
r("GET", "admin/audit-logs/filters", ({ sb }) => rpc(sb, "nhat_ky_bo_loc"));

// ---- Ngân hàng câu hỏi, học liệu, đề thi ----
r("GET", "admin/questions", ({ sb, query }) => rpc(sb, "qt_cau_hoi", { p_code: gio(query.get("licenseClassCode")), p_module: so(query.get("moduleId")), p_q: gio(query.get("q")), p_critical: query.get("critical") === "true", p_page: so(query.get("page")) ?? 1 }));
r("POST", "admin/questions", ({ sb, body }) => rpc(sb, "qt_cau_hoi_luu", { p_id: null, p: body }));
r("PUT", "admin/questions/(\\d+)", ({ sb, p, body }) => rpc(sb, "qt_cau_hoi_luu", { p_id: Number(p[0]), p: body }));
r("PATCH", "admin/questions/(\\d+)/active", async ({ sb, p, body }) => { await rpc(sb, "qt_cau_hoi_bat_tat", { p_id: Number(p[0]), p_active: body.isActive }); });
r("POST", "admin/questions/import", ({ sb, body }) => {
  const csv = String(body.csv ?? "");
  if (csv.length > 5_000_000) throw new LoiHttp(400, "File quá lớn");
  const { rows, errors } = docNhap(csv);
  if (errors.length) throw new LoiHttp(400, errors.slice(0, 20).join("\n"));
  return rpc(sb, "qt_nhap_cau_hoi", { p_rows: rows });
});
r("GET", "admin/modules", ({ sb }) => rpc(sb, "qt_chuong"));
r("GET", "admin/modules/(\\d+)/lessons", ({ sb, p }) => rpc(sb, "qt_chuong", { p_id: Number(p[0]) }));
r("POST", "admin/modules", ({ sb, body }) => rpc(sb, "qt_hoc_lieu_luu", { p_loai: "modules", p_id: null, p_cha: null, p: body }));
r("PUT", "admin/(modules|lessons|resources)/(\\d+)", async ({ sb, p, body }) => { await rpc(sb, "qt_hoc_lieu_luu", { p_loai: p[0], p_id: Number(p[1]), p_cha: null, p: body }); });
r("POST", "admin/modules/(\\d+)/lessons", ({ sb, p, body }) => rpc(sb, "qt_hoc_lieu_luu", { p_loai: "lessons", p_id: null, p_cha: Number(p[0]), p: body }));
r("POST", "admin/lessons/(\\d+)/resources", ({ sb, p, body }) => rpc(sb, "qt_hoc_lieu_luu", { p_loai: "resources", p_id: null, p_cha: Number(p[0]), p: body }));
r("DELETE", "admin/resources/(\\d+)", async ({ sb, p }) => { await rpc(sb, "qt_tai_lieu_xoa", { p_id: Number(p[0]) }); });
r("GET", "admin/exam-configs", ({ sb }) => rpc(sb, "qt_cau_hinh_thi"));
r("POST", "admin/exam-configs", ({ sb, body }) => rpc(sb, "qt_cau_hinh_thi_luu", { p_id: null, p: body }));
r("PUT", "admin/exam-configs/(\\d+)", ({ sb, p, body }) => rpc(sb, "qt_cau_hinh_thi_luu", { p_id: Number(p[0]), p: body }));
r("POST", "admin/exam-configs/(\\d+)/papers", ({ sb, p }) => rpc(sb, "qt_bo_de_them", { p_config: Number(p[0]) }));
r("PATCH", "admin/papers/(\\d+)/active", async ({ sb, p, body }) => { await rpc(sb, "qt_bo_de_bat_tat", { p_id: Number(p[0]), p_active: body.isActive }); });
r("GET", "admin/exam-results", ({ sb, query }) => rpc(sb, "qt_ket_qua_thi", { p_code: gio(query.get("licenseClassCode")), p_passed: query.get("passed") ? query.get("passed") === "true" : null, p_page: so(query.get("page")) ?? 1 }));
r("GET", "admin/exam-results/(\\d+)", ({ sb, p }) => rpc(sb, "qt_ket_qua_thi_chi_tiet", { p_id: Number(p[0]) }));
