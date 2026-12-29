// Form công khai: tư vấn nhanh và đăng ký khóa học. Không cần đăng nhập (verify_jwt = false), nhưng bắt buộc Turnstile và consent.
// CCCD mã hóa AES-256-GCM + hash HMAC-SHA256 bằng secrets; hash chỉ để báo trùng ngầm, không lộ số. Body: { action: "consultation" | "registration", ... }
import { admin, bamCccd, json, maHoaCccd } from "../_shared/chung.ts";

const HANG = ["B", "C1"]; // dự án chỉ đào tạo hạng B và C1
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // bỏ 0, O, 1, I
const maDangKy = () => "MH" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ALPHABET[b % ALPHABET.length]).join("");
const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const HOTEN = /^[\p{L}\p{M}' .-]{2,100}$/u;
const SDT = /^0\d{9}$/;

async function turnstileOk(token: unknown, ip: string | null) {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) return Deno.env.get("ENVIRONMENT") !== "production"; // thiếu khóa: dev bỏ qua, chạy thật thì đóng form
  if (typeof token !== "string" || token.length > 2048) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  return await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(10_000) })
    .then((r) => r.json()).then((j) => j.success === true).catch(() => false);
}

// Đủ tuổi tại ngày dự thi giả định = khai giảng (hoặc hôm nay) + 2,5 tháng (docs/KE-HOACH.md)
function duTuoi(birth: string, minAge: number, start: string) {
  const exam = new Date(start + "T00:00:00Z");
  exam.setUTCMonth(exam.getUTCMonth() + 2, exam.getUTCDate() + 15);
  const b = new Date(birth + "T00:00:00Z");
  b.setUTCFullYear(b.getUTCFullYear() + minAge);
  return b <= exam;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { message: "Chỉ nhận POST" });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json(400, { message: "Dữ liệu không hợp lệ" });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? null;
  if (!(await turnstileOk(body.turnstileToken, ip))) return json(403, { message: "Chưa xác minh được bạn là người. Thử lại." });
  if (body.consent !== true) return json(400, { message: "Bạn cần đồng ý cho xử lý dữ liệu cá nhân" });
  const fullName = s(body.fullName), phone = s(body.phone);
  if (!HOTEN.test(fullName)) return json(400, { message: "Họ tên chỉ gồm chữ cái, từ 2 đến 100 ký tự" });
  if (!SDT.test(phone)) return json(400, { message: "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0" });
  const db = admin();

  if (body.action === "consultation") {
    const hang = body.licenseClassCode ? s(body.licenseClassCode) : null;
    if (hang && !HANG.includes(hang)) return json(400, { message: "Chỉ nhận hạng B và C1" });
    const message = s(body.message).slice(0, 500) || null;
    if (s(body.message).length > 500) return json(400, { message: "Lời nhắn tối đa 500 ký tự" });
    const { error } = await db.from("yeu_cau_tu_van").insert({ fullName, phone, licenseClass: hang, message, consentAt: new Date().toISOString() });
    return error ? json(500, { message: "Chưa nhận được yêu cầu. Vui lòng gọi trung tâm." }) : json(201, { ok: true });
  }

  if (body.action === "registration") {
    const birthDate = s(body.birthDate), nationalId = s(body.nationalId), address = s(body.address);
    const email = body.email ? s(body.email).toLowerCase() : null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || Number.isNaN(Date.parse(birthDate))) return json(400, { message: "Ngày sinh không hợp lệ" });
    if (!/^\d{12}$/.test(nationalId)) return json(400, { message: "Số CCCD gồm 12 chữ số" });
    if (address.length < 5 || address.length > 200) return json(400, { message: "Địa chỉ từ 5 đến 200 ký tự" });
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(400, { message: "Email không hợp lệ" });
    const hang = s(body.licenseClassCode), hopSo = s(body.transmission);
    if (!HANG.includes(hang)) return json(400, { message: "Chỉ nhận hạng B và C1" });
    if (!["MANUAL", "AUTO"].includes(hopSo)) return json(400, { message: "Chọn số sàn hoặc số tự động" });
    const currentLicense = s(body.currentLicense).slice(0, 50) || null;

    const { data: course } = await db.from("khoa_hoc").select("id, tuition, license_classes:hang_gplx(minAge)").eq("licenseClassCode", hang).eq("transmission", hopSo).maybeSingle();
    if (!course) return json(400, { message: "Chưa mở khóa học này" });
    const { data: ins } = await db.from("dot_dong_hoc_phi").select("amount").eq("courseId", course.id).order("order");
    const homNay = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    let start = homNay;
    const intakeId = body.intakeId ? Number(body.intakeId) : null;
    if (intakeId) {
      const { data: it } = await db.from("dot_khai_giang").select("startDate").eq("id", intakeId).eq("status", "OPEN").eq("licenseClassCode", hang).gte("startDate", homNay).maybeSingle();
      if (!it) return json(400, { message: "Đợt khai giảng này không còn nhận" });
      start = it.startDate;
    }
    const minAge = (course as any).license_classes?.minAge ?? 18;
    if (birthDate < "1900-01-01" || birthDate > homNay) return json(400, { message: "Ngày sinh không hợp lệ" });
    if (!duTuoi(birthDate, minAge, start)) return json(400, { message: `Học viên phải đủ ${minAge} tuổi khi thi` });

    const code = maDangKy();
    let enc: string, hash: string;
    try {
      [enc, hash] = [await maHoaCccd(nationalId), await bamCccd(nationalId)];
    } catch {
      console.error("Thiếu khóa mã hóa CCCD"); // không in khóa hay số CCCD
      return json(503, { message: "Chưa nhận đăng ký trực tuyến được. Vui lòng gọi trung tâm." });
    }
    const { data: inserted, error } = await db.from("ho_so_dang_ky").insert({
      code, fullName, birthDate, phone, email, nationalId: enc, nationalIdHash: hash, address, currentLicense,
      consentAt: new Date().toISOString(), feeSchedule: ins?.length ? ins.map((i) => i.amount) : [course.tuition], courseId: course.id, intakeId, leadSource: "WEB",
    }).select("id, status").single();
    if (error) {
      // registrations_one_active: thông báo chung, không xác nhận ai đã đăng ký
      return error.code === "23505" ? json(409, { message: "Không tạo thêm được hồ sơ với thông tin này. Vui lòng gọi trung tâm." }) : json(500, { message: "Chưa nhận được đăng ký. Vui lòng gọi trung tâm." });
    }
    if (inserted?.id) {
      await db.from("nhat_ky_ho_so").insert({
        registrationId: inserted.id,
        oldStatus: inserted.status ?? "NEW",
        newStatus: inserted.status ?? "NEW",
        note: "Tiếp nhận hồ sơ đăng ký mới",
      });
    }
    return json(201, { code, emailQueued: false }); // email xác nhận do send-email-resend (Mốc C)
  }
  return json(400, { message: "action không hợp lệ" });
});
