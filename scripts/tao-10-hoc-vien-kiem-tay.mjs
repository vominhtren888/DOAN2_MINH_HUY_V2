// Tạo 10 học viên [TEST] theo kịch bản kiểm tay (docs/KIEM_TAY_HOC_VIEN.md) trên Supabase trong apps/web/.env.local.
// Chạy từ thư mục export-supabase:
//   DEMO_EMAIL=<gmail của bạn> SEED_TEST_PASSWORD=<từ 12 ký tự> node scripts/tao-10-hoc-vien-kiem-tay.mjs
// Email là <gmail>+hv01..hv10, thư gửi đi đều về hộp của bạn. Chạy lại được: đặt lại mật khẩu, không đụng giao dịch đã có.
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(new URL("../apps/web/.env.local", import.meta.url));
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, SEED_TEST_PASSWORD: password, DEMO_EMAIL } = process.env;
assert(url && key, "Thiếu URL hoặc SERVICE_ROLE_KEY trong apps/web/.env.local");
assert(/^[\x21-\x7e]+$/.test(key), "SUPABASE_SERVICE_ROLE_KEY trong apps/web/.env.local chưa phải khóa thật (còn chữ ghi chú). Lấy khóa ở Supabase Dashboard > Settings > API Keys");
assert(password?.length >= 12, "Thiếu SEED_TEST_PASSWORD (>= 12 ký tự)");
const [, hop] = DEMO_EMAIL?.trim().toLowerCase().match(/^([a-z0-9._-]+)@gmail\.com$/) ?? [];
assert(hop && hop !== "ten_ban", "Đặt DEMO_EMAIL là Gmail thật của bạn (không có dấu +)");

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = async (q) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
};
console.log("Ghi vào", url);

const DOT1 = 2000;
// [hạng, hộp số, đã thu, trạng thái giao dịch, mã lớp, có giáo viên, mô tả]
const KICH_BAN = [
  ["B", "AUTO", 0, null, null, false, "Mới, chưa đóng gì (thử PayOS)"],
  ["B", "AUTO", 1000, "PAID", null, false, "Đóng thiếu Đợt 1"],
  ["B", "AUTO", DOT1, "PAID", null, false, "Đủ Đợt 1, chưa xếp lớp"],
  ["B", "AUTO", DOT1, "PAID", "TEST-B-2701", true, "Đang học B, có giáo viên"],
  ["B", "MANUAL", "HET", "PAID", "TEST-B-2702", true, "Đã đóng hết học phí"],
  ["C1", "MANUAL", DOT1, "PAID", "TEST-C1-2701", false, "Đang học C1"],
  ["C1", "MANUAL", 0, null, null, false, "C1 chờ kích hoạt (thử PayOS, hủy giao dịch)"],
  ["B", "AUTO", DOT1, "CANCELLED", null, false, "Phiếu thu đã hủy"],
  [null, null, 0, null, null, false, "Có tài khoản, chưa có hồ sơ"],
  ["B", "AUTO", DOT1, "PAID", null, false, "Tài khoản bị khóa"],
];

const [admin] = await ok(db.from("users").select("id").eq("email", "admin@minhhuy.test"));
const [gv] = await ok(db.from("users").select("id").eq("email", "giaovien@minhhuy.test"));
assert(admin && gv, "Thiếu tài khoản [TEST] admin hoặc giáo viên");
await ok(db.from("teacher_profiles").upsert({ userId: gv.id }, { onConflict: "userId", ignoreDuplicates: true }));
const teacher = await ok(db.from("teacher_profiles").select("id").eq("userId", gv.id).single());

const { users: daCo } = await ok(db.auth.admin.listUsers({ perPage: 1000 }));

for (const [i, [hang, so, thu, trangThai, lop, coGv, moTa]] of KICH_BAN.entries()) {
  const nn = String(i + 1).padStart(2, "0");
  const email = `${hop}+hv${nn}@gmail.com`;
  const name = `[TEST] HV${nn} ${moTa}`;
  const khoa = i === 9;
  const cu = daCo.find((u) => u.email === email);
  const { user } = await ok(cu
    ? db.auth.admin.updateUserById(cu.id, { password })
    : db.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { role: "STUDENT", name } }));

  let [u] = await ok(db.from("users").select("id").eq("email", email));
  u ??= await ok(db.from("users").insert({ email, name, role: "STUDENT", authId: user.id }).select("id").single());

  if (hang) {
    await ok(db.from("student_profiles").upsert({ userId: u.id }, { onConflict: "userId", ignoreDuplicates: true }));
    const sp = await ok(db.from("student_profiles").select("id").eq("userId", u.id).single());
    const course = await ok(db.from("courses").select("id,tuition").eq("licenseClassCode", hang).eq("transmission", so).single());
    const code = `TEST-HV${nn}`;
    const now = new Date().toISOString();
    await ok(db.from("registrations").upsert({
      code, fullName: name, birthDate: "2000-01-01", phone: `09000001${nn}`, email, nationalId: "TEST", nationalIdHash: code,
      address: "[TEST]", consentAt: now, updatedAt: now, feeSchedule: [DOT1, course.tuition - DOT1], courseId: course.id, status: "APPROVED",
    }, { onConflict: "code", ignoreDuplicates: true }));
    const reg = await ok(db.from("registrations").select("id").eq("code", code).single());
    const classId = lop ? (await ok(db.from("classes").select("id").eq("code", lop).single())).id : null;
    await ok(db.from("enrollments").upsert({ studentId: sp.id, registrationId: reg.id, classId, updatedAt: now }, { onConflict: "registrationId", ignoreDuplicates: true }));

    const co = await ok(db.from("payments").select("id").eq("registrationId", reg.id));
    if (trangThai && !co.length)
      await ok(db.from("payments").insert({
        registrationId: reg.id, amount: thu === "HET" ? course.tuition : thu, channel: "CASH", status: trangThai,
        paidAt: trangThai === "PAID" ? now : null,
      }));

    if (coGv) {
      const e = await ok(db.from("enrollments").select("id").eq("registrationId", reg.id).single());
      const g = await ok(db.from("teacher_assignments").select("id").eq("enrollmentId", e.id).is("endedAt", null));
      if (!g.length) await ok(db.from("teacher_assignments").insert({ enrollmentId: e.id, teacherId: teacher.id, assignedById: admin.id }));
    }
  }
  if (khoa) await ok(db.auth.admin.updateUserById(user.id, { ban_duration: "876000h" }));

  // Tự kiểm: trạng thái kích hoạt đúng kịch bản (chỉ đúng khi chưa thử trả tiền trên tài khoản đó)
  const kichHoat = await ok(db.rpc("da_kich_hoat", { user_id: u.id }));
  const mongDoi = hang !== null && trangThai === "PAID" && (thu === "HET" || thu >= DOT1);
  console.log(`${email}  ${kichHoat ? "đã kích hoạt" : "chờ/không   "}  ${moTa}${kichHoat === mongDoi ? "" : "  <-- KHÁC kịch bản gốc"}`);
}
