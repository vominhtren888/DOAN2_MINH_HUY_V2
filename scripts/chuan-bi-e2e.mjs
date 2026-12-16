// Dựng tài khoản và dữ liệu [TEST] cho bộ Playwright, CHỈ trên Supabase cục bộ. Chạy qua scripts/chay-e2e.sh.
// `node scripts/chuan-bi-e2e.mjs lo-trinh`: kích hoạt thêm test_hocvien@gmail.com (kịch bản lộ trình bộ đề cần vậy).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const { API_URL, SERVICE_ROLE_KEY, SEED_TEST_PASSWORD: password } = process.env;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(API_URL ?? "")) throw new Error("Chỉ chạy với Supabase cục bộ");
if (!SERVICE_ROLE_KEY || !password) throw new Error("Thiếu biến môi trường");

const sql = (q) => execFileSync("docker", ["exec", "-i", "supabase_db_minh-huy", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1"], { input: q, encoding: "utf8" }).trim();
const s = (v) => `'${String(v).replaceAll("'", "''")}'`;
async function taiKhoan(email, role, name) {
  const authId = sql(`select id from auth.users where email = ${s(email)}`);
  const res = await fetch(`${API_URL}/auth/v1/admin/users${authId ? `/${authId}` : ""}`, {
    method: authId ? "PUT" : "POST",
    headers: { apikey: SERVICE_ROLE_KEY, authorization: `Bearer ${SERVICE_ROLE_KEY}`, "content-type": "application/json" },
    body: JSON.stringify(authId ? { password } : { email, password, email_confirm: true, app_metadata: { role, name } }),
  });
  if (!res.ok) throw new Error(`${email}: HTTP ${res.status}`);
  // Trigger chỉ gắn authId vào dòng users có sẵn; GoTrue ghi app_metadata sau INSERT nên tạo dòng users ở đây
  sql(`insert into public.users (email, name, role, "authId") select ${s(email)}, ${s(name)}, ${s(role)}, id from auth.users where email = ${s(email)}
       and not exists (select 1 from public.users where email = ${s(email)});`);
  return sql(`select id from public.users where email = ${s(email)}`);
}
// Hồ sơ hạng B đã xếp lớp, đã thu đủ Đợt 1 tại quầy
function kichHoat(userId, n, name) {
  const id = 980000 + n;
  sql(`
    insert into classes (id, code, name, "licenseClassCode", "startDate") values (980000, 'E2E-B', 'Lớp E2E [TEST]', 'B', current_date) on conflict do nothing;
    insert into student_profiles ("userId") values (${userId}) on conflict ("userId") do nothing;
    insert into registrations (id, code, "fullName", "birthDate", phone, "nationalId", "nationalIdHash", address, "consentAt", "feeSchedule", "courseId", status)
      select ${id}, 'MHE2E${String(n).padStart(5, "0")}', ${s(name)}, '2000-01-01', '0900000000', 'x', 'e2e-${n}', '[TEST]', now(), '{8250000,8250000}', id, 'APPROVED'
      from courses where "licenseClassCode" = 'B' and transmission = 'MANUAL' on conflict do nothing;
    insert into enrollments (id, "studentId", "registrationId", "classId") select ${id}, id, ${id}, 980000 from student_profiles where "userId" = ${userId} on conflict do nothing;
    insert into payments ("registrationId", amount, channel, status, "paidAt") select ${id}, 8250000, 'CASH', 'PAID', now()
      where not exists (select 1 from payments where "registrationId" = ${id} and status = 'PAID');
  `);
  return id;
}

if (process.argv[2] === "lo-trinh") {
  kichHoat(await taiKhoan("test_hocvien@gmail.com", "STUDENT", "[TEST] Học viên"), 99, "[TEST] Học viên");
} else {
  // Lượt chạy trước của lộ trình có thể đã kích hoạt test_hocvien; auth.spec cần tài khoản này chờ kích hoạt
  sql(`update payments set status = 'CANCELLED' where "registrationId" = 980099 and status = 'PAID';`);
  for (const [email, role, name] of [
    ["admin@minhhuy.test", "ADMIN", "[TEST] Quản trị"], ["tuvan@minhhuy.test", "CONSULTANT", "[TEST] Tư vấn"], ["ketoan@minhhuy.test", "ACCOUNTANT", "[TEST] Kế toán"],
    ["giaovien@minhhuy.test", "TEACHER", "[TEST] Giáo viên"], ["test_hocvien@gmail.com", "STUDENT", "[TEST] Học viên"],
  ]) await taiKhoan(email, role, name);
  kichHoat(await taiKhoan(process.env.TEST_STUDENT_EMAIL, "STUDENT", "[TEST] Học viên E2E"), 0, "[TEST] Học viên E2E");
  const gv = await taiKhoan(process.env.TEST_TEACHER_EMAIL, "TEACHER", "[TEST] Giáo viên E2E");
  sql(`insert into teacher_profiles ("userId") values (${gv}) on conflict ("userId") do nothing;`);
  // Tên học viên GV-1 mong đợi nằm sẵn trong spec; đọc từ đó để không chép thêm sang file khác
  const spec = readFileSync(new URL("../apps/web/e2e/test-hoc-vien-giao-vien.spec.ts", import.meta.url), "utf8");
  const ten = [...spec.match(/EXPECTED_TEACHER_STUDENTS = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const [i, name] of ten.entries()) {
    const id = kichHoat(await taiKhoan(`e2e.hocvien${i + 1}@gmail.com`, "STUDENT", name), i + 1, name);
    sql(`insert into teacher_assignments ("enrollmentId", "teacherId", "assignedById")
      select ${id}, id, (select id from users where email = 'admin@minhhuy.test') from teacher_profiles where "userId" = ${gv}
      and not exists (select 1 from teacher_assignments where "enrollmentId" = ${id} and "endedAt" is null);`);
  }
}
console.log("Dữ liệu e2e: xong");
