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

const THREE_ROLES = new Set(["STUDENT", "TEACHER", "ADMIN"]);

r("POST", "auth/login", async ({ sb, body }) => {
  const { error } = await sb.auth.signInWithPassword({ email: String(body.email ?? ""), password: String(body.password ?? ""), options: { captchaToken: captcha(body) } });
  if (error) {
    if (error.status === 429) throw new LoiHttp(429, "Thử quá nhiều lần.");
    if (error.code === "captcha_failed") throw new LoiHttp(401, "Xác minh không thành công. Hãy thử lại.");
    if (error.code === "user_banned") throw new LoiHttp(403, "Tài khoản đã bị khóa hoặc tạm ngừng hoạt động. Vui lòng liên hệ trung tâm.");
    throw new LoiHttp(401, "Email hoặc mật khẩu không đúng");
  }
  const requestedPortal = body.portal ? String(body.portal).trim().toUpperCase() : null;
  // Chạy song song kiểm tra cổng đăng nhập và lấy hồ sơ auth_me (giảm 1 round-trip tuần tự tới Supabase)
  const rpcPortal = requestedPortal === "STAFF" ? "STAFF" : null;
  const [{ data: actualRole, error: loiCong }, { data: meData, error: loiMe }] = await Promise.all([
    sb.rpc("kiem_tra_cong_dang_nhap", { cong: rpcPortal }),
    sb.rpc("auth_me"),
  ]);
  if (loiCong) {
    await sb.auth.signOut();
    if (loiCong.code === "28000") {
      throw new LoiHttp(403, "Tài khoản đã bị khóa hoặc tạm ngừng hoạt động. Vui lòng liên hệ trung tâm.");
    }
    throw new LoiHttp(loiCong.code === "42501" ? 403 : 401, loiCong.code === "42501" ? loiCong.message : "Email hoặc mật khẩu không đúng");
  }
  if (requestedPortal && requestedPortal !== "STAFF") {
    if (!THREE_ROLES.has(requestedPortal) || String(actualRole) !== requestedPortal) {
      await sb.auth.signOut();
      throw new LoiHttp(403, "Tài khoản này không thuộc vai trò đã chọn. Hãy chọn lại đúng vai trò.");
    }
  }
  if (loiMe) loiTuDb(loiMe);
  return meData;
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
  const ds = await lay(sb.from("nguoi_dung").select("id,email,name,role,isActive,createdAt").order("id"));
  // Cột là timestamp không múi giờ (UTC): thêm Z như API cũ, nếu không trình duyệt hiển thị lệch 7 giờ
  return ds!.map((u) => ({ ...u, createdAt: new Date(`${u.createdAt}Z`).toISOString() }));
});
r("POST", "users", ({ sb, body }) => adminUsers(sb, { action: "tao", ...body }));
r("PATCH", "users/(\\d+)/status", ({ sb, body, p }) => adminUsers(sb, { action: body.isActive ? "mo_khoa" : "khoa", id: Number(p[0]) }));
r("POST", "users/(\\d+)/reset-password", ({ sb, p }) => adminUsers(sb, { action: "dat_lai_mat_khau", id: Number(p[0]), password: "MinhHuy@2026" }));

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
r("POST", "public/registrations", async ({ sb, body }) => {
  const result = (await goiHam(sb, "public-admissions", { ...body, action: "registration" })) as { code?: string; emailQueued?: boolean };
  if (result?.code && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const adminDb = createClient(URL_SB, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const { data: reg } = await adminDb.from("ho_so_dang_ky").select("id, status").eq("code", result.code).maybeSingle();
    if (reg?.id) {
      const { count } = await adminDb.from("nhat_ky_ho_so").select("id", { count: "exact", head: true }).eq("registrationId", reg.id);
      if (!count) {
        await adminDb.from("nhat_ky_ho_so").insert({
          registrationId: reg.id,
          oldStatus: reg.status ?? "NEW",
          newStatus: reg.status ?? "NEW",
          note: "Tiếp nhận hồ sơ đăng ký mới",
        });
      }
    }
  }
  return result;
});
r("POST", "public/lookup", async ({ body }) => {
  const fullName = String(body.fullName ?? "").trim().replace(/\s+/g, " ");
  const phone = String(body.phone ?? "").trim();
  if (fullName.length < 2) throw new LoiHttp(400, "Vui lòng nhập họ và tên");
  if (!/^0\d{9}$/.test(phone)) throw new LoiHttp(400, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) throw new LoiHttp(500, "Thiếu cấu hình máy chủ tra cứu");
  const adminSb = createClient(URL_SB, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const chuanHoaTen = (s: string) =>
    s
      .trim()
      .replace(/\s+/g, " ")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase();
  const targetName = chuanHoaTen(fullName);
  const rows = await lay(
    adminSb
      .from("ho_so_dang_ky")
      .select("code, fullName, status, createdAt, courseId")
      .eq("phone", phone)
      .order("createdAt", { ascending: false }),
  );
  const matched = (rows ?? []).find((row) => chuanHoaTen(String(row.fullName ?? "")) === targetName);
  if (!matched) throw new LoiHttp(404, "Không tìm thấy hồ sơ khớp họ tên và số điện thoại");
  const course = await lay(
    adminSb.from("khoa_hoc").select("licenseClassCode, transmission").eq("id", matched.courseId).maybeSingle(),
  );
  return {
    code: matched.code,
    fullName: matched.fullName,
    status: matched.status,
    createdAt: matched.createdAt,
    course: course ?? { licenseClassCode: "B", transmission: "MANUAL" },
  };
});

// ---- Thi thử (khách và học viên) ----
r("GET", "exams/overview", ({ sb }) => rpc(sb, "thi_tong_quan"));
r("POST", "exams/trial", ({ sb, body }) => rpc(sb, "bat_dau_thi_thu", { p_code: body.licenseClassCode, p_paper: so(body.paperId) }));
r("POST", "exams/trial/submit", ({ sb, body }) => rpc(sb, "nop_thi_thu", { p_token: String(body.token ?? ""), p_answers: body.answers ?? [] }));

// ---- Học viên: học tập, thi thử (BR27: chưa đủ Đợt 1 -> 403 ACCOUNT_PENDING_ACTIVATION, web đưa về /student/payments) ----
r("GET", "student/overview", ({ sb }) => rpc(sb, "hv_tong_quan"));
r("GET", "student/eligibility", ({ sb }) => rpc(sb, "hv_dieu_kien_thi"));
r("GET", "student/exams", ({ sb }) => rpc(sb, "thi_lich_su"));
r("POST", "student/exams", ({ sb, body }) => rpc(sb, "bat_dau_thi", { p_enrollment: Number(body.enrollmentId), p_paper: so(body.paperId) }));
r("GET", "student/exams/(\\d+)", ({ sb, p }) => rpc(sb, "thi_xem_luot", { p_id: Number(p[0]) }));
r("POST", "student/exams/(\\d+)/submit", ({ sb, p, body }) => rpc(sb, "nop_bai", { p_id: Number(p[0]), p_answers: body.answers ?? [] }));

// ---- Tuyển sinh (ADMIN, CONSULTANT) ----
r("GET", "admissions/registrations", ({ sb, query }) => rpc(sb, "ho_so_danh_sach", { p_status: query.get("status"), p_lead: query.get("leadSource"), p_callback_due: (query.get("callbackDue") ?? query.get("denHanGoiLai")) === "true" }));
r("GET", "admissions/registrations/(\\d+)", async ({ sb, p }) => {
  const ho_so = await rpc(sb, "ho_so_chi_tiet", { p_id: Number(p[0]) });
  // CCCD: ADMIN thấy đủ (ghi audit_logs), tư vấn viên chỉ thấy 6 số đầu. Lỗi/thiếu khóa thì vẫn mở được hồ sơ, chỉ không hiện CCCD.
  const cccd = await goiHam(sb, "xem-cccd", { registrationId: Number(p[0]) }).catch(() => null);
  return { ...ho_so, nationalId: (cccd as { nationalId?: string } | null)?.nationalId ?? null };
});
r("PATCH", "admissions/registrations/(\\d+)/status", async ({ sb, p, body }) => {
  const regId = Number(p[0]);
  const nextStatus = String(body.status ?? "").trim().toUpperCase();
  const note = body.note ? String(body.note).trim() : null;

  if (nextStatus === "APPROVED") {
    const [role, actorId, docs] = await Promise.all([
      lay(sb.rpc("auth_role")),
      lay(sb.rpc("auth_user_id")),
      rpc(sb, "ho_so_giay_to", { p_reg: regId }) as Promise<{ type: string; status: string }[]>,
    ]);
    if (role !== "ADMIN") throw new LoiHttp(403, "Chỉ Quản trị viên mới có quyền duyệt hồ sơ");

    const REQUIRED_DOCS: [string, string][] = [
      ["HEALTH_CERT", "Giấy khám sức khỏe"],
      ["PHOTO_3X4", "Ảnh 3x4 nền trắng"],
      ["NATIONAL_ID_COPY", "Bản photo CCCD"],
    ];
    const docStatus = new Map((docs ?? []).map((d) => [d.type, d.status]));
    const missing = REQUIRED_DOCS.filter(([type]) => {
      const st = docStatus.get(type);
      return st !== "SUBMITTED" && st !== "VERIFIED";
    }).map(([, label]) => label);

    if (missing.length > 0) {
      throw new LoiHttp(
        400,
        `Chưa thể duyệt hồ sơ: cần nộp đủ cả 3 loại giấy tờ. Còn thiếu: ${missing.join(", ")}.`,
      );
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) throw new LoiHttp(500, "Thiếu cấu hình máy chủ duyệt hồ sơ");
    const adminSb = createClient(URL_SB, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const reg = await lay(
      adminSb.from("ho_so_dang_ky").select("id, status").eq("id", regId).maybeSingle(),
    );
    if (!reg) throw new LoiHttp(404, "Không có hồ sơ này");

    const allowedFrom = new Set(["NEW", "CONSULTED", "DOCUMENTS_PENDING", "DOCUMENTS_RECEIVED"]);
    if (!allowedFrom.has(String(reg.status))) {
      throw new LoiHttp(400, "Không được chuyển sang Đã duyệt từ trạng thái hiện tại");
    }

    const now = new Date().toISOString();
    await lay(
      adminSb
        .from("ho_so_dang_ky")
        .update({ status: "APPROVED", updatedAt: now })
        .eq("id", regId),
    );
    await lay(
      adminSb.from("nhat_ky_ho_so").insert({
        registrationId: regId,
        oldStatus: reg.status,
        newStatus: "APPROVED",
        changedById: Number(actorId) || null,
        note: note || "Đã nộp đủ 3 loại giấy tờ — Quản trị viên phê duyệt",
      }),
    );
    return;
  }

  await rpc(sb, "ho_so_chuyen_trang_thai", { p_id: regId, p_status: body.status, p_note: note });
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
r("POST", "admin/enrollments/(\\d+)/course-status", ({ sb, p, body }) => rpc(sb, "hoc_vien_chuyen_khoa_bao_luu", { p_enrollment_id: Number(p[0]), p_class_id: so(body.classId), p_status: body.status ?? null }));
r("GET", "teacher/students", ({ sb }) => rpc(sb, "gv_hoc_vien"));
r("GET", "teacher/students/(\\d+)", ({ sb, p }) => rpc(sb, "gv_hoc_vien", { p_id: Number(p[0]) }));
r("GET", "teacher/availabilities", ({ sb, query }) => rpc(sb, "lich_ranh_danh_sach", { p_admin: false, p_teacher: null, p_from: gio(query.get("from")), p_to: gio(query.get("to")) }));
r("GET", "admin/teacher-availabilities", ({ sb, query }) => rpc(sb, "lich_ranh_danh_sach", { p_admin: true, p_teacher: so(query.get("teacherId")), p_from: gio(query.get("from")), p_to: gio(query.get("to")) }));
r("POST", "admin/teacher-availabilities/(\\d+)/review", ({ sb, p, body }) => rpc(sb, "lich_ranh_duyet", { p_id: Number(p[0]), p: body }));
r("POST", "teacher/availabilities", ({ sb, body }) => rpc(sb, "lich_ranh_luu", { p_id: null, p: body }));
r("PATCH", "teacher/availabilities/(\\d+)", ({ sb, p, body }) => rpc(sb, "lich_ranh_luu", { p_id: Number(p[0]), p: body }));
r("DELETE", "teacher/availabilities/(\\d+)", async ({ sb, p }) => { await rpc(sb, "lich_ranh_xoa", { p_id: Number(p[0]) }); });
r("GET", "teacher/requests", ({ sb }) => rpc(sb, "yeu_cau_gv_danh_sach", { p_admin: false }));
r("POST", "teacher/requests", ({ sb, body }) => rpc(sb, "yeu_cau_gv_tao", { p_enrollment: Number(body.enrollmentId), p_type: body.type, p_content: body.content }));
r("GET", "admin/teacher-requests", ({ sb }) => rpc(sb, "yeu_cau_gv_danh_sach", { p_admin: true }));
r("POST", "admin/teacher-requests/(\\d+)/review", async ({ sb, p, body }) => { await rpc(sb, "yeu_cau_gv_duyet", { p_id: Number(p[0]), p_approve: body.approve, p_note: body.note ?? null }); });

// ---- Hủy & dời lịch dạy (luồng khép kín Giáo viên <-> Admin <-> Học viên) ----
r("POST", "teacher/reschedule-requests/check", ({ sb, body }) => rpc(sb, "doi_lich_kiem_tra", { p: body }));
r("GET", "teacher/reschedule-requests", ({ sb, query }) => rpc(sb, "doi_lich_danh_sach", { p_admin: false, p_status: gio(query.get("status")) }));
r("POST", "teacher/reschedule-requests", ({ sb, body }) => rpc(sb, "doi_lich_tao", { p: body }));
r("POST", "teacher/reschedule-requests/(\\d+)/cancel", async ({ sb, p }) => { await rpc(sb, "doi_lich_huy", { p_id: Number(p[0]) }); });
r("GET", "admin/reschedule-requests", ({ sb, query }) => rpc(sb, "doi_lich_danh_sach", { p_admin: true, p_status: gio(query.get("status")) }));
r("POST", "admin/reschedule-requests/(\\d+)/review", ({ sb, p, body }) => rpc(sb, "doi_lich_duyet", { p_id: Number(p[0]), p: body }));
r("GET", "admin/pending-counts", ({ sb }) => rpc(sb, "admin_dem_cho_duyet"));

// ---- Đăng ký lịch dạy (luồng khép kín Giáo viên <-> Admin) ----
r("GET", "teacher/schedule-requests/options", ({ sb }) => rpc(sb, "dk_lich_day_tuy_chon_gv"));
r("GET", "teacher/schedule-requests", ({ sb, query }) => rpc(sb, "dk_lich_day_danh_sach", { p_admin: false, p_status: gio(query.get("status")) }));
r("POST", "teacher/schedule-requests", ({ sb, body }) => rpc(sb, "dk_lich_day_tao", { p: body }));
r("GET", "admin/schedule-requests", ({ sb, query }) => rpc(sb, "dk_lich_day_danh_sach", { p_admin: true, p_status: gio(query.get("status")) }));
r("GET", "admin/schedule-requests/pending-count", ({ sb }) => rpc(sb, "dk_lich_day_so_cho_duyet"));
r("GET", "admin/schedule-requests/(\\d+)/check", ({ sb, p }) => rpc(sb, "dk_lich_day_kiem_tra", { p_id: Number(p[0]) }));
r("POST", "admin/schedule-requests/(\\d+)/review", ({ sb, p, body }) => rpc(sb, "dk_lich_day_duyet", { p_id: Number(p[0]), p: body }));

// ---- Lịch thực hành (BR16), lịch lý thuyết ----
r("GET", "admin/practice/schedules", ({ sb }) => docChiAdmin(sb, rpc(sb, "th_danh_sach")));
for (const ai of ["teacher/practice/schedules", "student/practice"]) r("GET", ai, ({ sb }) => rpc(sb, "th_danh_sach"));
r("POST", "admin/practice/check", ({ sb, body }) => rpc(sb, "th_kiem_tra_kha_dung", { p: body }));
r("POST", "admin/practice/schedules", ({ sb, body }) => rpc(sb, "th_luu", { p_id: null, p: body }));
r("PATCH", "admin/practice/schedules/(\\d+)", ({ sb, p, body }) => rpc(sb, "th_luu", { p_id: Number(p[0]), p: body }));
r("POST", "teacher/practice/schedules/(\\d+)/confirm", async () => {
  throw new LoiHttp(403, "Giáo viên không cần xác nhận lịch thực hành; vui lòng báo bận trước khi Admin xếp thời khóa biểu vào Chủ nhật.");
});
r("POST", "teacher/practice/schedules/(\\d+)/session", ({ sb, p, body }) => rpc(sb, "th_ghi_nhan", { p_id: Number(p[0]), p: body }));
r("GET", "admin/theory-schedules", ({ sb, query }) =>
  docChiAdmin(sb, rpc(sb, "lt_danh_sach", { p_class: so(query.get("classId")), p_teacher: so(query.get("teacherId")), p_from: gio(query.get("from")), p_to: gio(query.get("to")) })));
for (const ai of ["teacher/theory-schedules", "student/theory-schedules"]) r("GET", ai, ({ sb }) => rpc(sb, "lt_danh_sach"));
r("POST", "admin/theory-schedules/check-week", ({ sb, body }) => rpc(sb, "lt_kiem_tra_tuan", { p: body }));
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

// ---- Thông báo (hộp thư đến UC-03) ----
r("GET", "notifications/me", ({ sb }) => rpc(sb, "tb_cua_toi"));
r("GET", "notifications/unread-count", ({ sb }) => rpc(sb, "tb_chua_doc"));
r("POST", "notifications/(\\d+)/read", async ({ sb, p }) => { await rpc(sb, "tb_da_doc", { p_id: Number(p[0]) }); });
r("POST", "notifications/read-all", async ({ sb }) => { await rpc(sb, "tb_da_doc"); });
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
r("POST", "admin/exam-registrations/(\\d+)/review", async ({ sb, p, body }) => {
  const regId = Number(p[0]);
  if (body.approve === true) {
    const { data: reg } = await sb
      .from("dang_ky_du_thi")
      .select("enrollmentId, ky_thi!inner(kind)")
      .eq("id", regId)
      .maybeSingle();
    const ky = reg ? (Array.isArray(reg.ky_thi) ? reg.ky_thi[0] : reg.ky_thi) : null;
    if (reg && ky?.kind === "LICENSING") {
      const { data: passedGrad } = await sb
        .from("dang_ky_du_thi")
        .select("id, ky_thi!inner(kind)")
        .eq("enrollmentId", reg.enrollmentId)
        .eq("result", "PASSED")
        .eq("ky_thi.kind", "GRADUATION");
      if (!passedGrad || passedGrad.length === 0) {
        throw new LoiHttp(400, "Học viên chưa đậu Thi tốt nghiệp, không thể duyệt dự Thi sát hạch");
      }
    }
  }
  return rpc(sb, "kt_duyet", { p_id: regId, p_approve: body.approve });
});
r("PATCH", "admin/exam-registrations/(\\d+)/result", ({ sb, p, body }) =>
  rpc(sb, "kt_ket_qua", {
    p_id: Number(p[0]),
    p_result: body.result ?? null,
    p_note: body.note ?? null,
    p_theory: body.theoryResult ?? null,
    p_sa_hinh: body.saHinhResult ?? null,
  }),
);
for (const ai of ["teacher/exam-registrations", "student/exam-registrations"]) r("GET", ai, ({ sb }) => rpc(sb, "kt_cua_toi"));
r("GET", "teacher/exam-proposals", ({ sb }) => rpc(sb, "gv_ky_thi_danh_sach"));
r("POST", "teacher/exam-proposals", ({ sb, body }) => rpc(sb, "gv_de_xuat_lich_thi", { p_session: Number(body.sessionId), p_enrollment: Number(body.enrollmentId), p_comment: body.comment ?? null }));
r("POST", "teacher/exam-registrations/(\\d+)/readiness", async () => {
  throw new LoiHttp(403, "Chức năng xác nhận đủ tay lái dự thi đã được bỏ.");
});

// ---- Tập thêm, phí phát sinh ----
r("GET", "student/extra-bookings", ({ sb }) => rpc(sb, "tap_them_danh_sach", { p_admin: false }));
r("POST", "student/extra-bookings", ({ sb, body }) => {
  const dt = new Date(String(body.startsAt ?? ""));
  if (Number.isNaN(dt.getTime())) throw new LoiHttp(400, "Thời gian bắt đầu không hợp lệ.");
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(dt);
  const hhmm = `${parts.find((p) => p.type === "hour")?.value ?? ""}:${parts.find((p) => p.type === "minute")?.value ?? ""}`;
  const hrs = Number(body.hours);
  const maxBySlot: Record<string, number> = { "08:00": 3, "13:30": 3, "18:00": 4 };
  const maxHrs = maxBySlot[hhmm];
  const hopLe = Boolean(maxHrs) && Number.isInteger(hrs) && hrs >= 1 && hrs <= maxHrs;
  if (!hopLe) {
    throw new LoiHttp(
      400,
      "Vui lòng chọn đúng 1 trong 3 buổi chuẩn (Sáng 08:00–11:00 tối đa 3h, Chiều 13:30–16:30 tối đa 3h, Tối 18:00–22:00 tối đa 4h).",
    );
  }
  return rpc(sb, "tap_them_dat", { p: body });
});
r("POST", "student/extra-bookings/(\\d+)/cancel", async () => {
  throw new LoiHttp(403, "Học viên không thể tự hủy đơn tập thêm sau khi đã gửi. Vui lòng chờ Admin duyệt.");
});
r("POST", "student/extra-bookings/(\\d+)/payos", ({ sb, p }) => goiHam(sb, "payos-create-link", { extraBookingId: Number(p[0]) }));
r("GET", "admin/extra-bookings/pending-count", async ({ sb }) => {
  const role = await lay(sb.rpc("auth_role"));
  if (role !== "ADMIN") throw new LoiHttp(403, "Không có quyền");
  const { count, error } = await sb
    .from("dang_ky_tap_them")
    .select("id", { count: "exact", head: true })
    .eq("status", "PENDING");
  if (error) loiTuDb(error);
  return count ?? 0;
});
r("GET", "admin/extra-bookings", ({ sb, query }) => rpc(sb, "tap_them_danh_sach", { p_admin: true, p_status: gio(query.get("status")) }));
r("GET", "admin/extra-bookings/(\\d+)/check", ({ sb, p }) => rpc(sb, "tap_them_kiem_tra", { p_id: Number(p[0]) }));
r("POST", "admin/extra-bookings/(\\d+)/review", async ({ sb, p, body }) => {
  const id = Number(p[0]);
  const res = (await rpc(sb, "tap_them_duyet", {
    p_id: id,
    p_status: body.status,
    p_vehicle: so(body.vehicleId),
    p_note: body.note ?? null,
    p_teacher: so(body.teacherId),
  })) as Record<string, unknown>;
  // Khi Admin duyệt -> tự động tạo ngay mã thanh toán PayOS (2.000đ demo, hạn 15 phút) gửi sang học viên
  if (res?.status === "AWAITING_PAYMENT") {
    try {
      const payos = await goiHam(sb, "payos-create-link", { extraBookingId: id });
      return { ...res, payos };
    } catch {
      // Nếu PayOS tạm chậm vẫn giữ kết quả duyệt; học viên bấm tạo mã lại trên trang sa hình
      return res;
    }
  }
  return res;
});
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
  const { error } = await sb.from("ho_so_dang_ky").update({ email: u.email }).eq("id", Number(p[0]));
  if (error) loiTuDb(error);
  return { email: u.email, password };
});
r("GET", "admissions/classes", ({ sb }) => rpc(sb, "lop_danh_sach"));
r("POST", "admissions/classes", ({ sb, body }) => rpc(sb, "lop_luu", { p_id: null, p: body }));
r("PUT", "admissions/classes/(\\d+)", async ({ sb, p, body }) => { await rpc(sb, "lop_luu", { p_id: Number(p[0]), p: body }); });
r("DELETE", "admissions/classes/(\\d+)", async ({ sb, p }) => { await rpc(sb, "lop_xoa", { p_id: Number(p[0]) }); });
r("GET", "admissions/intakes", ({ sb }) => rpc(sb, "dot_danh_sach"));
r("POST", "admissions/intakes", ({ sb, body }) => rpc(sb, "dot_luu", { p_id: null, p: body }));
r("PUT", "admissions/intakes/(\\d+)", async ({ sb, p, body }) => { await rpc(sb, "dot_luu", { p_id: Number(p[0]), p: body }); });

// ---- CMS, báo cáo ----
r("GET", "admin/cms/theme", async ({ sb }) => {
  const s = (await rpc(sb, "cms_doc", { p_loai: "settings" })) as Record<string, string> | null;
  return {
    mode: s?.holiday_mode || "auto",
    theme: s?.holiday_theme || "default",
    effects: s?.holiday_effects || "on",
    sound: s?.holiday_sound || "on",
    greeting: s?.holiday_greeting || "",
  };
});
r("PUT", "admin/cms/theme", async ({ sb, body }) => {
  const payload: Record<string, string> = {};
  if (body.mode !== undefined) payload.holiday_mode = String(body.mode);
  if (body.theme !== undefined) payload.holiday_theme = String(body.theme);
  if (body.effects !== undefined) payload.holiday_effects = String(body.effects);
  if (body.sound !== undefined) payload.holiday_sound = String(body.sound);
  if (body.greeting !== undefined) payload.holiday_greeting = String(body.greeting);
  const s = (await rpc(sb, "cms_luu_cai_dat", { p: payload })) as Record<string, string> | null;
  return {
    mode: s?.holiday_mode || "auto",
    theme: s?.holiday_theme || "default",
    effects: s?.holiday_effects || "on",
    sound: s?.holiday_sound || "on",
    greeting: s?.holiday_greeting || "",
  };
});
r("GET", "admin/cms/(categories|posts|faqs)", ({ sb, p }) => rpc(sb, "cms_doc", { p_loai: p[0] }));
r("GET", "admin/cms/posts/(\\d+)", ({ sb, p }) => rpc(sb, "cms_doc", { p_loai: "posts", p_id: Number(p[0]) }));
r("POST", "admin/cms/(categories|posts|faqs)", ({ sb, p, body }) => rpc(sb, "cms_luu", { p_loai: p[0], p_id: null, p: body }));
r("PATCH", "admin/cms/(categories|posts|faqs)/(\\d+)", ({ sb, p, body }) => rpc(sb, "cms_luu", { p_loai: p[0], p_id: Number(p[1]), p: body }));
r("DELETE", "admin/cms/(categories|posts|faqs)/(\\d+)", async ({ sb, p }) => { await rpc(sb, "cms_xoa", { p_loai: p[0], p_id: Number(p[1]) }); });
r("GET", "reports/dashboard", ({ sb }) => rpc(sb, "bc_tong_quan"));
r("GET", "reports/admin", ({ sb, query }) => rpc(sb, "bc_quan_tri", { p_months: so(query.get("months")) }));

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
r("GET", "admin/exam-configs", ({ sb }) => rpc(sb, "qt_cau_hinh_thi"));
r("POST", "admin/exam-configs", ({ sb, body }) => rpc(sb, "qt_cau_hinh_thi_luu", { p_id: null, p: body }));
r("PUT", "admin/exam-configs/(\\d+)", ({ sb, p, body }) => rpc(sb, "qt_cau_hinh_thi_luu", { p_id: Number(p[0]), p: body }));
r("POST", "admin/exam-configs/(\\d+)/papers", ({ sb, p }) => rpc(sb, "qt_bo_de_them", { p_config: Number(p[0]) }));
r("PATCH", "admin/papers/(\\d+)/active", async ({ sb, p, body }) => { await rpc(sb, "qt_bo_de_bat_tat", { p_id: Number(p[0]), p_active: body.isActive }); });
r("GET", "admin/exam-results", ({ sb, query }) => rpc(sb, "qt_ket_qua_thi", { p_code: gio(query.get("licenseClassCode")), p_passed: query.get("passed") ? query.get("passed") === "true" : null, p_page: so(query.get("page")) ?? 1 }));
r("GET", "admin/exam-results/(\\d+)", ({ sb, p }) => rpc(sb, "qt_ket_qua_thi_chi_tiet", { p_id: Number(p[0]) }));
