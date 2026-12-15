// Kiểm chứng PayOS trên Supabase CỤC BỘ bằng khóa THỬ (không gọi PayOS thật, không tiền thật).
// Cần: supabase start (Edge Function đã nạp supabase/functions/.env). Biến: API_URL, ANON_KEY, SERVICE_ROLE_KEY, TEST_MATKHAU, PAYOS_CHECKSUM_KEY (khóa thử trong functions/.env), DB_URL.
import { createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
const { API_URL, ANON_KEY, SERVICE_ROLE_KEY, TEST_MATKHAU, PAYOS_CHECKSUM_KEY } = process.env;
if (!API_URL || !ANON_KEY || !SERVICE_ROLE_KEY || !TEST_MATKHAU || !PAYOS_CHECKSUM_KEY) throw new Error("Thiếu biến môi trường");
const CAPTCHA = "XXXX.DUMMY.TOKEN.XXXX";
let loi = 0;
const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) loi++; };
const sql = (q) => execFileSync("docker", ["exec", "supabase_db_minh-huy", "psql", "-U", "postgres", "-Atc", q]).toString().trim();
const h = (key, token) => ({ apikey: key, authorization: `Bearer ${token ?? key}`, "content-type": "application/json" });
const dn = async (email, pw = TEST_MATKHAU) => (await (await fetch(`${API_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: h(ANON_KEY), body: JSON.stringify({ email, password: pw, gotrue_meta_security: { captcha_token: CAPTCHA } }) })).json()).access_token;
const fn = (ten, token, body) => fetch(`${API_URL}/functions/v1/${ten}`, { method: "POST", headers: h(ANON_KEY, token), body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
// Chữ ký PayOS: HMAC-SHA256 (hex) của các cặp key=value sắp xếp theo khóa, nối bằng &
const ky = (data) => createHmac("sha256", PAYOS_CHECKSUM_KEY).update(Object.keys(data).sort().map((k) => `${k}=${data[k] ?? ""}`).join("&")).digest("hex");
const webhook = (data, signature = ky(data)) => fn("payos-webhook", ANON_KEY, { code: "00", desc: "success", success: true, data, signature });
const du = (orderCode, amount) => ({ orderCode, amount, description: "HP", accountNumber: "1", reference: "REF" + orderCode, transactionDateTime: "2026-12-20 08:15:00", currency: "VND", paymentLinkId: "x", code: "00", desc: "Thành công", counterAccountBankId: "", counterAccountBankName: "", counterAccountName: "", counterAccountNumber: "", virtualAccountName: "", virtualAccountNumber: "" });

// Chuẩn bị: hồ sơ 991 (hạng B số sàn, 2 đợt 8.250.000) của học viên [TEST], và hồ sơ 992 của học viên khác
const kh = sql(`select (select id from courses where "licenseClassCode"='B' and transmission='MANUAL')`);
for (const [id, email] of [[991, "test_hocvien@gmail.com"], [992, "hv.khac@gmail.com"]]) {
  if (id === 992) { const r = await fetch(`${API_URL}/auth/v1/admin/users`, { method: "POST", headers: h(SERVICE_ROLE_KEY), body: JSON.stringify({ email, password: TEST_MATKHAU, email_confirm: true }) }); await r.text();
    sql(`insert into users(email,"passwordHash",name,role) values ('${email}',null,'[TEST] HV khác','STUDENT') on conflict do nothing`); }
  sql(`insert into registrations (id,code,"fullName","birthDate",phone,"nationalId","nationalIdHash",address,"consentAt","feeSchedule","courseId",status,email) values (${id},'MHPAYOS${id}','[TEST] ${id}','2000-01-01','0900000000','x','hash${id}','a',now(),'{8250000,8250000}',${kh},'APPROVED','${email}') on conflict do nothing`);
}
sql(`insert into student_profiles("userId") select id from users where email='hv.khac@gmail.com' and not exists (select 1 from student_profiles where "userId"=users.id)`);
for (const [id, email] of [[991, "test_hocvien@gmail.com"], [992, "hv.khac@gmail.com"]])
  sql(`insert into enrollments(id,"studentId","registrationId") select ${id}, s.id, ${id} from student_profiles s join users u on u.id=s."userId" where u.email='${email}' on conflict do nothing`);
sql(`insert into payments("registrationId",installment,amount,channel,"checkoutUrl") values (991,1,8250000,'PAYOS','https://pay.test/991'),(992,1,8250000,'PAYOS','https://pay.test/992')`);
const oc = (reg) => Number(sql(`select "orderCode" from payments where "registrationId"=${reg} and channel='PAYOS' and status='PENDING' order by id desc limit 1`));
const [o991, o992] = [oc(991), oc(992)];

// Webhook
ok((await webhook(du(o991, 8250000), "sai-chu-ky")).status === 400, "Webhook chữ ký sai -> 400");
const la = await webhook(du(123, 2000));
ok(la.status === 200 && la.body.result === "UNKNOWN_ORDER", `Payload thử (đơn 123 không tồn tại) -> 200 UNKNOWN_ORDER, không đổi DB (${la.status})`);
const thieu = await webhook(du(o991, 1000));
ok(thieu.status === 200 && thieu.body.result === "AMOUNT_MISMATCH" && sql(`select status from payments where "orderCode"=${o991}`) === "PENDING", "Tiền nhận < cần thu -> AMOUNT_MISMATCH, vẫn PENDING");
const dung = await webhook(du(o991, 8250000));
ok(dung.body?.result === "PAID" && sql(`select status from payments where "orderCode"=${o991}`) === "PAID", "Webhook hợp lệ -> PAID");
ok((await webhook(du(o991, 8250000))).body?.result === "ALREADY_PAID", "Webhook gửi lặp -> ALREADY_PAID (không cộng hai lần)");
ok(sql(`select sum(amount) from payments where "registrationId"=991 and status='PAID'`) === "8250000", "Tổng đã thu của hồ sơ chỉ 8.250.000");
ok(sql(`select (public.da_kich_hoat((select id from users where email='test_hocvien@gmail.com')))`) === "t", "Đủ Đợt 1 -> học viên được kích hoạt ngay (BR27)");
// Link đã CANCELLED mà tiền về muộn: lưu dữ liệu, báo kế toán, KHÔNG tự cộng
sql(`insert into payments("registrationId",installment,amount,channel,status) values (991,2,8250000,'PAYOS','CANCELLED')`);
const muon = Number(sql(`select "orderCode" from payments where "registrationId"=991 and status='CANCELLED' order by id desc limit 1`));
ok((await webhook(du(muon, 8250000))).body?.result === "LATE_PAYMENT" && sql(`select status from payments where "orderCode"=${muon}`) === "CANCELLED", "Trả muộn trên link đã CANCELLED -> LATE_PAYMENT, giữ CANCELLED, ghi nhật ký");
ok(Number(sql(`select count(*) from audit_logs where action='PAYOS_LATE_PAYMENT'`)) >= 1, "Có audit_logs PAYOS_LATE_PAYMENT");

// payos-sync: quyền theo đơn (PayOS thật không được gọi: đơn người khác bị chặn trước, đơn đã PAID không hỏi PayOS)
const tHV = await dn("test_hocvien@gmail.com"), tAD = await dn("admin@minhhuy.test");
ok((await fn("payos-sync", tHV, { orderCode: o992 })).status === 403, "Học viên đối soát đơn của người khác -> 403");
const mine = await fn("payos-sync", tHV, { orderCode: o991 });
ok(mine.status === 200 && mine.body.status === "PAID", `Học viên đối soát đơn của mình (đã PAID) -> 200 (${mine.status})`);
ok((await fn("payos-sync", tAD, { orderCode: o991 })).status === 200, "ADMIN đối soát mọi đơn -> 200");
ok((await fn("payos-sync", null, { orderCode: o991 })).status === 401, "Không JWT -> 401");
ok((await fn("payos-create-link", tHV, { registrationId: 992, option: "FULL" })).status === 403, "Học viên tạo link cho hồ sơ người khác -> 403");
console.log(loi ? `\n${loi} KIỂM TRA THẤT BẠI` : "\nTẤT CẢ ĐẠT");
process.exit(loi ? 1 : 0);
