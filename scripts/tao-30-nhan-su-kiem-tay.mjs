// Tạo 10 giáo viên, 10 tư vấn viên, 10 kế toán [TEST] + 10 hồ sơ NEW để tư vấn xử lý. Chạy SAU tao-10-hoc-vien-kiem-tay.mjs, cùng biến môi trường.
// Danh sách: docs/TAI_KHOAN_KIEM_THU.md. Chạy lại được: đặt lại mật khẩu, không sửa hồ sơ/phân công đã có của các tài khoản này.
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(new URL("../apps/web/.env.local", import.meta.url));
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, SEED_TEST_PASSWORD: password, DEMO_EMAIL } = process.env;
assert(url && /^[\x21-\x7e]+$/.test(key ?? ""), "Thiếu URL hoặc khóa SUPABASE_SERVICE_ROLE_KEY chưa đúng");
assert(password?.length >= 12, "Thiếu SEED_TEST_PASSWORD (>= 12 ký tự)");
const [, hop] = DEMO_EMAIL?.trim().toLowerCase().match(/^([a-z0-9._-]+)@gmail\.com$/) ?? [];
assert(hop, "Đặt DEMO_EMAIL là Gmail thật của bạn (không có dấu +)");

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = async (q) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
};
console.log("Ghi vào", url);

const { users: daCo } = await ok(db.auth.admin.listUsers({ perPage: 1000 }));
const admin = await ok(db.from("users").select("id").eq("email", "admin@minhhuy.test").single());
// Học viên phân công cho giáo viên (theo mã hồ sơ); giáo viên khác không có học viên
const PHAN_CONG = { gv01: ["TEST-HV04", "TEST-HV05"], gv02: ["TEST-HV06"], gv03: ["TEST-HV03"] };

for (const [ma, role, ten] of [["gv", "TEACHER", "Giáo viên"], ["tv", "CONSULTANT", "Tư vấn"], ["kt", "ACCOUNTANT", "Kế toán"]]) {
  for (let i = 1; i <= 10; i++) {
    const tk = ma + String(i).padStart(2, "0");
    const email = `${hop}+${tk}@gmail.com`;
    const name = `[TEST] ${ten} ${tk.toUpperCase()}`;
    const cu = daCo.find((u) => u.email === email);
    const { user } = await ok(cu
      ? db.auth.admin.updateUserById(cu.id, { password })
      : db.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { role, name } }));
    let [u] = await ok(db.from("users").select("id").eq("email", email));
    u ??= await ok(db.from("users").insert({ email, name, role, authId: user.id }).select("id").single());

    if (role === "TEACHER") {
      await ok(db.from("teacher_profiles").upsert({ userId: u.id }, { onConflict: "userId", ignoreDuplicates: true }));
      const t = await ok(db.from("teacher_profiles").select("id").eq("userId", u.id).single());
      for (const code of PHAN_CONG[tk] ?? []) {
        const reg = await ok(db.from("registrations").select("id").eq("code", code).single());
        const e = await ok(db.from("enrollments").select("id").eq("registrationId", reg.id).single());
        const cuaToi = await ok(db.from("teacher_assignments").select("id").eq("enrollmentId", e.id).eq("teacherId", t.id));
        if (cuaToi.length) continue;
        // Mỗi ghi danh chỉ một giáo viên đang phụ trách: kết thúc phân công cũ trước
        await ok(db.from("teacher_assignments").update({ endedAt: new Date().toISOString() }).eq("enrollmentId", e.id).is("endedAt", null));
        await ok(db.from("teacher_assignments").insert({ enrollmentId: e.id, teacherId: t.id, assignedById: admin.id }));
      }
    }
    if (i === 10) await ok(db.auth.admin.updateUserById(user.id, { ban_duration: "876000h" }));
    console.log(`${email}  ${role}${i === 10 ? "  (khóa)" : ""}`);
  }
}

const course = await ok(db.from("courses").select("id,tuition").eq("licenseClassCode", "B").eq("transmission", "AUTO").single());
const now = new Date().toISOString();
await ok(db.from("registrations").upsert(Array.from({ length: 10 }, (_, i) => {
  const nn = String(i + 1).padStart(2, "0");
  return {
    code: `TEST-TV${nn}`, fullName: `[TEST] Khách đăng ký ${nn}`, birthDate: "2000-01-01", phone: `09000002${nn}`, nationalId: "TEST",
    nationalIdHash: `TEST-TV${nn}`, address: "[TEST]", consentAt: now, updatedAt: now, feeSchedule: [2000, course.tuition - 2000], courseId: course.id, status: "NEW",
  };
}), { onConflict: "code", ignoreDuplicates: true }));
console.log("10 hồ sơ NEW: TEST-TV01..TEST-TV10");
