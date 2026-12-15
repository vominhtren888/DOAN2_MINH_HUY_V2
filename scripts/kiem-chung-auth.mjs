// Kiểm chứng Auth trên Supabase CỤC BỘ (không chạy với cloud). Cần: supabase start, functions serve.
// Biến môi trường: API_URL, ANON_KEY, SERVICE_ROLE_KEY (lấy từ `supabase status -o env`), TEST_MATKHAU (tự đặt, không commit).
// Tài khoản dùng là [TEST] trong seed.sql. Khóa không được in ra.
const { API_URL, ANON_KEY, SERVICE_ROLE_KEY, TEST_MATKHAU, BCRYPT_EMAIL } = process.env;
if (!API_URL || !ANON_KEY || !SERVICE_ROLE_KEY || !TEST_MATKHAU) throw new Error("Thiếu biến môi trường");
const CAPTCHA = "XXXX.DUMMY.TOKEN.XXXX"; // khóa thử Turnstile của Cloudflare luôn qua
let loi = 0;
const ok = (dieuKien, mo_ta) => { console.log(`${dieuKien ? "PASS" : "FAIL"}  ${mo_ta}`); if (!dieuKien) loi++; };
const h = (key, token) => ({ apikey: key, authorization: `Bearer ${token ?? key}`, "content-type": "application/json" });
const claims = (jwt) => JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
const dangNhap = (email, password = TEST_MATKHAU, captcha = CAPTCHA) =>
  fetch(`${API_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: h(ANON_KEY), body: JSON.stringify({ email, password, gotrue_meta_security: { captcha_token: captcha } }) }).then(async (r) => ({ status: r.status, body: await r.json() }));
const rpc = (ten, body, token) => fetch(`${API_URL}/rest/v1/rpc/${ten}`, { method: "POST", headers: h(ANON_KEY, token), body: JSON.stringify(body ?? {}) }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
const admin = (path, method, body) => fetch(`${API_URL}/auth/v1/admin/${path}`, { method, headers: h(SERVICE_ROLE_KEY), body: body && JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
const ham = (ten, token, body) => fetch(`${API_URL}/functions/v1/${ten}`, { method: "POST", headers: h(ANON_KEY, token), body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: await r.text() }));

const TAI_KHOAN = [
  ["ADMIN", "admin@minhhuy.test", "STAFF"], ["CONSULTANT", "tuvan@minhhuy.test", "STAFF"], ["ACCOUNTANT", "ketoan@minhhuy.test", "STAFF"],
  ["TEACHER", "giaovien@minhhuy.test", "TEACHER"], ["STUDENT", "test_hocvien@gmail.com", "STUDENT"],
];
// 0. Tạo 5 tài khoản Auth cho 5 dòng users của seed (trigger gắn authId, không tạo trùng)
for (const [role, email] of TAI_KHOAN) {
  const r = await admin("users", "POST", { email, password: TEST_MATKHAU, email_confirm: true, app_metadata: { role, name: `[TEST] ${role}` } });
  ok(r.status === 200, `Tạo tài khoản Auth ${role} (${r.status})`);
}
// 1. Đăng nhập đủ 5 vai trò + claim trong JWT + cổng đúng
const phien = {};
for (const [role, email, cong] of TAI_KHOAN) {
  const r = await dangNhap(email);
  ok(r.status === 200, `Đăng nhập ${role}`);
  const c = claims(r.body.access_token);
  ok(c.user_role === role && c.is_active === true, `JWT ${role}: user_role=${c.user_role}, is_active=${c.is_active}, app_user_id=${c.app_user_id}`);
  phien[role] = r.body;
  const dung = await rpc("kiem_tra_cong_dang_nhap", { cong }, r.body.access_token);
  ok(dung.status === 200 && dung.body === role, `Cổng ${cong} đúng với ${role}`);
}
// 2. Sai vai trò
for (const [role, , cong] of TAI_KHOAN) {
  const sai = cong === "TEACHER" ? "STUDENT" : "TEACHER";
  const r = await rpc("kiem_tra_cong_dang_nhap", { cong: sai }, phien[role].access_token);
  ok(r.status >= 400 && /không thuộc vai trò/.test(JSON.stringify(r.body)), `${role} chọn cổng ${sai} -> báo lỗi (${r.status})`);
}
// 3. Sai mật khẩu, thiếu captcha
ok((await dangNhap("admin@minhhuy.test", "sai-mat-khau")).status === 400, "Sai mật khẩu bị từ chối");
ok((await dangNhap("admin@minhhuy.test", TEST_MATKHAU, "")).status >= 400, "Thiếu Turnstile bị từ chối");
// 4. Đăng ký tự do bị tắt
const dk = await fetch(`${API_URL}/auth/v1/signup`, { method: "POST", headers: h(ANON_KEY), body: JSON.stringify({ email: "tuy-y@gmail.com", password: "mat-khau-dai-123", gotrue_meta_security: { captcha_token: CAPTCHA } }) });
ok(dk.status >= 400, `Đăng ký công khai bị tắt (${dk.status})`);
// 5. Edge Function: chỉ ADMIN
const hv = await ham("admin-users", phien.STUDENT.access_token, { action: "tao", email: "x@gmail.com", name: "x", role: "STUDENT", password: "mat-khau-dai-123" });
ok(hv.status === 403, `STUDENT gọi Edge Function bị chặn (${hv.status})`);
const tu = await ham("admin-users", phien.ADMIN.access_token, { action: "tao", email: "HocVien.Moi@Gmail.com", name: "[TEST] Mới", role: "STUDENT", password: "mat-khau-dai-123" });
ok(tu.status === 201, `ADMIN tạo học viên [TEST] (${tu.status})`);
const khongGmail = await ham("admin-users", phien.ADMIN.access_token, { action: "tao", email: "hv@yahoo.com", name: "x", role: "STUDENT", password: "mat-khau-dai-123" });
ok(khongGmail.status === 400, `Học viên không phải Gmail bị từ chối (${khongGmail.status})`);
const moi = JSON.parse(tu.body);
ok((await dangNhap("hocvien.moi@gmail.com", "mat-khau-dai-123")).status === 200, "Học viên mới (Gmail đã chuẩn hóa chữ thường) đăng nhập được");
// 6. Đặt lại mật khẩu: phiên cũ bị thu hồi
const cu = await dangNhap("hocvien.moi@gmail.com", "mat-khau-dai-123");
ok((await ham("admin-users", phien.ADMIN.access_token, { action: "dat_lai_mat_khau", id: moi.id, password: "mat-khau-moi-456" })).status === 204, "ADMIN đặt lại mật khẩu");
ok((await dangNhap("hocvien.moi@gmail.com", "mat-khau-dai-123")).status === 400, "Mật khẩu cũ không còn dùng được");
ok((await dangNhap("hocvien.moi@gmail.com", "mat-khau-moi-456")).status === 200, "Mật khẩu mới dùng được");
const lamMoi = await fetch(`${API_URL}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: h(ANON_KEY), body: JSON.stringify({ refresh_token: cu.body.refresh_token }) });
ok(lamMoi.status >= 400, `Refresh token của phiên trước khi đặt lại bị thu hồi (${lamMoi.status})`);
// 7. Khóa tài khoản: mất quyền NGAY, không chờ JWT hết hạn
const before = await rpc("auth_role", {}, cu.body.access_token); // phiên đã bị thu hồi nhưng JWT còn hạn: dùng JWT mới
const dn = await dangNhap("hocvien.moi@gmail.com", "mat-khau-moi-456");
ok((await rpc("auth_role", {}, dn.body.access_token)).body === "STUDENT", "Trước khi khóa: auth_role() = STUDENT");
ok((await ham("admin-users", phien.ADMIN.access_token, { action: "khoa", id: moi.id })).status === 204, "ADMIN khóa học viên");
ok((await rpc("auth_role", {}, dn.body.access_token)).body === "", "Sau khóa: JWT cũ còn hạn nhưng auth_role() = '' (mất quyền ngay)");
ok((await rpc("thanh_toan_cong_no", {}, dn.body.access_token)).status === 403, "Sau khóa: JWT cũ còn hạn bị RPC quản trị chặn 403");
ok((await rpc("kiem_tra_cong_dang_nhap", { cong: "STUDENT" }, dn.body.access_token)).status >= 400, "Sau khóa: kiem_tra_cong_dang_nhap báo lỗi");
ok((await dangNhap("hocvien.moi@gmail.com", "mat-khau-moi-456")).status >= 400, "Sau khóa: không đăng nhập lại được");
const rf = await fetch(`${API_URL}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: h(ANON_KEY), body: JSON.stringify({ refresh_token: dn.body.refresh_token }) });
ok(rf.status >= 400, `Sau khóa: refresh token bị thu hồi (${rf.status})`);
ok((await ham("admin-users", phien.ADMIN.access_token, { action: "mo_khoa", id: moi.id })).status === 204, "ADMIN mở khóa");
ok((await dangNhap("hocvien.moi@gmail.com", "mat-khau-moi-456")).status === 200, "Sau mở khóa: đăng nhập lại được");
const tuKhoa = await ham("admin-users", phien.ADMIN.access_token, { action: "khoa", id: 1 });
ok(tuKhoa.status === 400, `ADMIN không tự khóa mình (${tuKhoa.status})`);
// 8. Nạp mật khẩu bcrypt từ cấu trúc cũ (shell đã INSERT vào auth.users với hash bcrypt, mật khẩu = TEST_MATKHAU)
if (BCRYPT_EMAIL) {
  const r = await dangNhap(BCRYPT_EMAIL);
  ok(r.status === 200, `Đăng nhập bằng tài khoản nạp bcrypt $2b$ (${r.status})`);
  if (r.status === 200) ok(claims(r.body.access_token).user_role === "STUDENT", "Tài khoản nạp bcrypt: JWT có user_role=STUDENT (trigger đồng bộ chạy)");
  ok((await dangNhap(BCRYPT_EMAIL, "sai-mat-khau")).status === 400, "Tài khoản nạp bcrypt: sai mật khẩu bị từ chối");
}
console.log(loi ? `\n${loi} KIỂM TRA THẤT BẠI` : "\nTẤT CẢ ĐẠT");
process.exit(loi ? 1 : 0);
