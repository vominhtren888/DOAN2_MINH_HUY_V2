// Một lệnh ra dữ liệu demo: 5 tài khoản [TEST] theo vai trò + 1 học viên chờ kích hoạt có Đợt 1 = 2.000đ để demo PayOS.
// CHỈ chạy trên Supabase cục bộ (cần `npx supabase start`). Idempotent; không đụng học viên khác.
// Chạy từ thư mục gốc: SEED_TEST_PASSWORD='<mật khẩu từ 12 ký tự>' node scripts/tao-hoc-vien-demo-payos.mjs
import { execFileSync } from "node:child_process";

const password = process.env.SEED_TEST_PASSWORD;
if (!password || password.length < 12) throw new Error("Thiếu SEED_TEST_PASSWORD (>= 12 ký tự)");
const env = Object.fromEntries(
  [...execFileSync("npx", ["supabase", "status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).matchAll(/^(\w+)="?([^"\n]*)"?$/gm)].map((m) => [m[1], m[2]]),
);
const { API_URL, SERVICE_ROLE_KEY } = env;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(API_URL ?? "") || !SERVICE_ROLE_KEY) throw new Error("Chỉ chạy với Supabase cục bộ đang bật");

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
  sql(`insert into public.users (email, name, role, "authId") select ${s(email)}, ${s(name)}, ${s(role)}, id from auth.users where email = ${s(email)}
         and not exists (select 1 from public.users where email = ${s(email)});
       update public.users set "isActive" = true where email = ${s(email)};`);
  console.log(`${role.padEnd(10)} ${email}`);
}

for (const [email, role, name] of [
  ["admin@minhhuy.test", "ADMIN", "[TEST] Quản trị"],
  ["tuvan@minhhuy.test", "CONSULTANT", "[TEST] Tư vấn"],
  ["ketoan@minhhuy.test", "ACCOUNTANT", "[TEST] Kế toán"],
  ["giaovien@minhhuy.test", "TEACHER", "[TEST] Giáo viên"],
  ["test_hocvien@gmail.com", "STUDENT", "[TEST] Học viên"],
  ["demo_payos@gmail.com", "STUDENT", "TEST - Học viên demo PayOS"],
]) await taiKhoan(email, role, name);

const MA = "DEMO-PAYOS-01", DOT1 = 2000;
const kq = sql(`
  begin;
  insert into teacher_profiles ("userId") select id from users where email = 'giaovien@minhhuy.test' on conflict ("userId") do nothing;
  insert into student_profiles ("userId") select id from users where email in ('test_hocvien@gmail.com', 'demo_payos@gmail.com') on conflict ("userId") do nothing;
  insert into registrations (code, "fullName", "birthDate", phone, email, "nationalId", "nationalIdHash", address, "consentAt", "feeSchedule", "courseId", status, "updatedAt")
    select '${MA}', 'TEST - Học viên demo PayOS', '2000-01-01', '0900000099', 'demo_payos@gmail.com', 'TEST', 'TEST-${MA}', '[TEST] Chưa cập nhật', now(), array[${DOT1}, tuition - ${DOT1}], id, 'APPROVED', now()
    from courses where "licenseClassCode" = 'B' and transmission = 'AUTO'
    on conflict (code) do update set "feeSchedule" = excluded."feeSchedule", status = 'APPROVED';
  insert into enrollments ("studentId", "registrationId", "updatedAt")
    select sp.id, r.id, now() from registrations r, student_profiles sp join users u on u.id = sp."userId"
    where r.code = '${MA}' and u.email = 'demo_payos@gmail.com' on conflict ("registrationId") do nothing;
  commit;
  select array_to_string(r."feeSchedule", ' + ') || ', giao dịch đã thu: ' || (select count(*) from payments p where p."registrationId" = r.id and p.status = 'PAID')
    from registrations r where r.code = '${MA}';
`);
console.log(`Hồ sơ ${MA}: ${kq.split("\n").pop()}`);
