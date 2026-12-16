// Một lệnh ra dữ liệu demo: 5 tài khoản [TEST] theo vai trò + 1 học viên chờ kích hoạt có Đợt 1 = 2.000đ để demo PayOS.
// Idempotent; không đụng học viên khác. Chạy từ thư mục gốc:
//   Cục bộ (cần `npx supabase start`): SEED_TEST_PASSWORD='<từ 12 ký tự>' node scripts/tao-hoc-vien-demo-payos.mjs
//   Cloud (cần `npx supabase login`):  SUPABASE_PROJECT_REF=<ref> SUPABASE_SERVICE_ROLE_KEY=... DEMO_EMAIL=<gmail của bạn> SEED_TEST_PASSWORD=... node scripts/tao-hoc-vien-demo-payos.mjs
import { execFileSync } from "node:child_process";

const password = process.env.SEED_TEST_PASSWORD;
if (!password || password.length < 12) throw new Error("Thiếu SEED_TEST_PASSWORD (>= 12 ký tự)");
const ref = process.env.SUPABASE_PROJECT_REF;
if (ref !== undefined && !/^[a-z]{20}$/.test(ref)) throw new Error("SUPABASE_PROJECT_REF phải là 20 chữ cái thường, không kèm https://");
if (ref && !process.env.DEMO_EMAIL) throw new Error("Chạy trên Cloud phải đặt DEMO_EMAIL (Gmail của bạn), tránh Resend gửi cho người lạ");
const demo = (process.env.DEMO_EMAIL || "demo_payos@gmail.com").trim().toLowerCase();
if (!/^[a-z0-9._+-]+@gmail\.com$/.test(demo)) throw new Error("DEMO_EMAIL phải là địa chỉ @gmail.com (BR09)");

let API_URL, SERVICE_ROLE_KEY;
if (ref) {
  [API_URL, SERVICE_ROLE_KEY] = [`https://${ref}.supabase.co`, process.env.SUPABASE_SERVICE_ROLE_KEY];
  if (!SERVICE_ROLE_KEY) throw new Error("Thiếu SUPABASE_SERVICE_ROLE_KEY");
} else {
  const env = Object.fromEntries(
    [...execFileSync("npx", ["supabase", "status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).matchAll(/^(\w+)="?([^"\n]*)"?$/gm)].map((m) => [m[1], m[2]]),
  );
  ({ API_URL, SERVICE_ROLE_KEY } = env);
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(API_URL ?? "") || !SERVICE_ROLE_KEY) throw new Error("Không thấy Supabase cục bộ đang bật");
}

// Không chuyển mật khẩu và khóa service_role cho tiến trình con
const { SEED_TEST_PASSWORD: _p, SUPABASE_SERVICE_ROLE_KEY: _k, ...envCon } = process.env;
const cli = (args) => execFileSync("npx", ["supabase", "db", "query", "--agent", "no", ...(ref ? [`--remote=${ref}`, "--yes"] : []), ...args], { encoding: "utf8", env: envCon, stdio: ["ignore", "pipe", "inherit"] });
const rows = (q) => JSON.parse(cli(["-o", "json", q]));
const run = (than) => cli([`do $do$ begin ${than} end $do$`]);
const s = (v) => `'${String(v).replaceAll("'", "''")}'`;
async function taiKhoan(email, role, name) {
  const authId = rows(`select id from auth.users where email = ${s(email)}`)[0]?.id;
  const res = await fetch(`${API_URL}/auth/v1/admin/users${authId ? `/${authId}` : ""}`, {
    method: authId ? "PUT" : "POST",
    headers: { apikey: SERVICE_ROLE_KEY, authorization: `Bearer ${SERVICE_ROLE_KEY}`, "content-type": "application/json" },
    body: JSON.stringify(authId ? { password } : { email, password, email_confirm: true, app_metadata: { role, name } }),
  });
  if (!res.ok) throw new Error(`${email}: HTTP ${res.status}`);
  run(`insert into public.users (email, name, role, "authId") select ${s(email)}, ${s(name)}, ${s(role)}, id from auth.users where email = ${s(email)}
         and not exists (select 1 from public.users where email = ${s(email)});
       update public.users set "isActive" = true where email = ${s(email)};`);
  console.log(`${role.padEnd(10)} ${email}`);
}

for (const [email, role, name] of [
  ["admin@minhhuy.test", "ADMIN", "[TEST] Quản trị"],
  ["tuvan@minhhuy.test", "CONSULTANT", "[TEST] Tư vấn"],
  ["ketoan@minhhuy.test", "ACCOUNTANT", "[TEST] Kế toán"],
  ["giaovien@minhhuy.test", "TEACHER", "[TEST] Giáo viên"],
  // Cloud: vai trò STUDENT dùng luôn DEMO_EMAIL; test_hocvien@gmail.com có thể là hộp thư của người khác
  ...(ref ? [] : [["test_hocvien@gmail.com", "STUDENT", "[TEST] Học viên"]]),
  [demo, "STUDENT", "TEST - Học viên demo PayOS"],
]) await taiKhoan(email, role, name);

const MA = "DEMO-PAYOS-01", DOT1 = 2000;
run(`
  insert into teacher_profiles ("userId") select id from users where email = 'giaovien@minhhuy.test' on conflict ("userId") do nothing;
  insert into student_profiles ("userId") select id from users where email in ('test_hocvien@gmail.com', ${s(demo)}) on conflict ("userId") do nothing;
  insert into registrations (code, "fullName", "birthDate", phone, email, "nationalId", "nationalIdHash", address, "consentAt", "feeSchedule", "courseId", status, "updatedAt")
    select '${MA}', 'TEST - Học viên demo PayOS', '2000-01-01', '0900000099', ${s(demo)}, 'TEST', 'TEST-${MA}', '[TEST] Chưa cập nhật', now(), array[${DOT1}, tuition - ${DOT1}], id, 'APPROVED', now()
    from courses where "licenseClassCode" = 'B' and transmission = 'AUTO'
    on conflict (code) do update set "feeSchedule" = excluded."feeSchedule", status = 'APPROVED';
  insert into enrollments ("studentId", "registrationId", "updatedAt")
    select sp.id, r.id, now() from registrations r, student_profiles sp join users u on u.id = sp."userId"
    where r.code = '${MA}' and u.email = ${s(demo)} on conflict ("registrationId") do nothing;
`);
const [kq] = rows(`select array_to_string(r."feeSchedule", ' + ') || ', giao dịch đã thu: ' || (select count(*) from payments p where p."registrationId" = r.id and p.status = 'PAID') as v
    from registrations r join enrollments e on e."registrationId" = r.id join student_profiles sp on sp.id = e."studentId" join users u on u.id = sp."userId"
    where r.code = '${MA}' and u.email = ${s(demo)}`);
if (!kq) throw new Error(`Hồ sơ ${MA} không gắn với ${demo} (thiếu seed khóa học B số tự động, hoặc hồ sơ đã gắn DEMO_EMAIL khác)`);
console.log(`Hồ sơ ${MA}: ${kq.v}`);
