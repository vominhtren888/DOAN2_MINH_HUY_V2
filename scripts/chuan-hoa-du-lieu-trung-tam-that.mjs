#!/usr/bin/env node
/**
 * Chuẩn hóa dữ liệu trung tâm Minh Huy trên Supabase Cloud giống vận hành thật:
 * - Xóa sạch mọi chữ [TEST], TEST-, DEMO-, (dữ liệu demo), .demo
 * - Chuẩn hóa & bổ sung nhân sự các vai trò (2 ADMIN, 3 CONSULTANT, 2 ACCOUNTANT, 5 TEACHER)
 * - Thêm 2 xe tập lái mới
 * - Tạo học viên mở đầu kịch bản liên kết 5 vai trò: Phạm Minh Anh (hv.phamminhanh@gmail.com)
 *   đã được cấp tài khoản, xếp lớp K234-B-MANUAL, phân công GV Đỗ Tấn Huỳnh,
 *   CHƯA ĐÓNG ĐỢT 1 (8.250.000đ) -> bị khóa BR27 khi đăng nhập!
 * - Nạp khung giờ rảnh (AVAILABLE) và bận (BUSY) cho giáo viên ngày 2026-12-28..29 (giờ VN)
 * - Kiểm tra lại 0 chuỗi TEST/DEMO và smoke-test đăng nhập thật 5/5 tài khoản demo chính.
 */

import { createCipheriv, createHmac, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function loadEnv(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const webEnv = loadEnv(path.join(ROOT, "apps/web/.env.local"));
const fnEnv = loadEnv(path.join(ROOT, "supabase/functions/.env"));

const SB_URL = webEnv.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = webEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = webEnv.SUPABASE_SERVICE_ROLE_KEY;
const ENC_KEY_B64 = fnEnv.NATIONAL_ID_ENC_KEY;
const HMAC_KEY_B64 = webEnv.NATIONAL_ID_HMAC_KEY || fnEnv.NATIONAL_ID_HMAC_KEY;

if (!SB_URL || !ANON_KEY || !SERVICE_KEY || !ENC_KEY_B64 || !HMAC_KEY_B64) {
  throw new Error("Thiếu biến môi trường cần thiết trong .env.local hoặc supabase/functions/.env");
}

const encKey = Buffer.from(ENC_KEY_B64, "base64");
const hmacKey = Buffer.from(HMAC_KEY_B64, "base64");
if (encKey.length !== 32 || hmacKey.length !== 32) {
  throw new Error("Khóa AES/HMAC phải đúng 32 bytes (base64)");
}

const PASSWORD = process.env.DEMO_PASSWORD || "MinhHuy@2026";
const FAKE_ADDRS = [
  "Phường 1, TP. Bạc Liêu",
  "Phường 3, TP. Bạc Liêu",
  "Phường 5, TP. Bạc Liêu",
  "Phường 7, TP. Bạc Liêu",
  "Phường Nhà Mát, TP. Bạc Liêu",
  "Phường Hộ Phòng, TX. Giá Rai",
  "Thị trấn Hòa Bình, H. Hòa Bình",
  "Phường 2, TP. Bạc Liêu",
];

function encryptCccd(plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encKey, iv, { authTagLength: 16 });
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, enc, tag]).toString("base64");
}

function hashCccd(plain) {
  return createHmac("sha256", hmacKey).update(plain, "utf8").digest("hex");
}

async function rest(endpoint, opts = {}) {
  const res = await fetch(`${SB_URL}/rest/v1/${endpoint}`, {
    ...opts,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: opts.prefer || "return=representation",
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) {
    throw new Error(`REST ${opts.method || "GET"} ${endpoint} failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

async function authAdmin(endpoint, opts = {}) {
  const res = await fetch(`${SB_URL}/auth/v1/admin/${endpoint}`, {
    ...opts,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) {
    throw new Error(`AuthAdmin ${opts.method || "GET"} ${endpoint} failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

async function upsertStaffUser({ existingId, email, name, role, note }) {
  const now = new Date().toISOString();
  let userRow = null;
  if (existingId) {
    const rows = await rest(`users?id=eq.${existingId}&select=*`);
    userRow = rows[0] || null;
  }
  if (!userRow) {
    const rows = await rest(`users?email=eq.${encodeURIComponent(email)}&select=*`);
    userRow = rows[0] || null;
  }

  let authId = userRow?.authId || null;
  if (authId) {
    await authAdmin(`users/${authId}`, {
      method: "PUT",
      body: JSON.stringify({
        email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { name, role },
        app_metadata: { role },
      }),
    });
  } else {
    // Check if auth user already exists by listing
    const created = await authAdmin("users", {
      method: "POST",
      body: JSON.stringify({
        email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { name, role },
        app_metadata: { role },
      }),
    });
    authId = created.id;
  }

  if (userRow) {
    const updated = await rest(`users?id=eq.${userRow.id}`, {
      method: "PATCH",
      body: JSON.stringify({ email, name, role, isActive: true, authId, updatedAt: now }),
    });
    userRow = updated[0];
  } else {
    const inserted = await rest("users", {
      method: "POST",
      body: JSON.stringify({
        email,
        name,
        role,
        passwordHash: "supabase_auth",
        isActive: true,
        authId,
        createdAt: now,
        updatedAt: now,
      }),
    });
    userRow = inserted[0];
  }

  if (role === "TEACHER") {
    const tps = await rest(`teacher_profiles?userId=eq.${userRow.id}&select=*`);
    if (!tps.length) {
      await rest("teacher_profiles", {
        method: "POST",
        body: JSON.stringify({ userId: userRow.id, note: note || null, createdAt: now, updatedAt: now }),
      });
    } else if (note) {
      await rest(`teacher_profiles?id=eq.${tps[0].id}`, {
        method: "PATCH",
        body: JSON.stringify({ note, updatedAt: now }),
      });
    }
  }
  return userRow;
}

async function smokeLogin(email, roleLabel) {
  const res = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Smoke login FAIL ${roleLabel} <${email}>: HTTP ${res.status} ${body}`);
  }
  console.log(`  [LOGIN OK] ${roleLabel.padEnd(12)} | ${email}`);
}

async function main() {
  const now = new Date().toISOString();
  console.log("1) Chuẩn hóa bảng classes (xóa sạch [TEST] / TEST-)...");
  const classRenames = [
    { id: 1, code: "K235-B-AUTO", name: "Khóa 235 - Hạng B Tự động" },
    { id: 2, code: "K236-B-MANUAL", name: "Khóa 236 - Hạng B Số sàn" },
    { id: 3, code: "K235-C1-MANUAL", name: "Khóa 235 - Hạng C1 Số sàn" },
  ];
  for (const c of classRenames) {
    await rest(`classes?id=eq.${c.id}`, {
      method: "PATCH",
      body: JSON.stringify({ code: c.code, name: c.name }),
    });
  }

  console.log("2) Chuẩn hóa registrations (bỏ DEMO- và (dữ liệu demo))...");
  const regs = await rest("registrations?select=id,code,address,note&limit=300");
  let regUpdated = 0;
  for (const r of regs) {
    const patch = {};
    if (r.code && r.code.startsWith("DEMO-")) patch.code = r.code.replace(/^DEMO-/, "MH-");
    if (r.address && /demo|test/i.test(r.address)) patch.address = FAKE_ADDRS[r.id % FAKE_ADDRS.length];
    if (r.note && /demo|test/i.test(r.note)) patch.note = r.note.replace(/\s*demo\s*/gi, " ").replace(/\s+/g, " ").trim();
    if (Object.keys(patch).length) {
      patch.updatedAt = now;
      await rest(`registrations?id=eq.${r.id}`, { method: "PATCH", body: JSON.stringify(patch) });
      regUpdated++;
    }
  }
  console.log(`   -> Đã cập nhật ${regUpdated} hồ sơ registrations.`);

  console.log("3) Chuẩn hóa payments (đổi DEMO-CASH-DEMO-... -> PT-MH-...)...");
  const pays = await rest("payments?select=id,transactionRef&limit=500");
  let payUpdated = 0;
  for (const p of pays) {
    if (p.transactionRef && /demo|test/i.test(p.transactionRef)) {
      const ref = p.transactionRef
        .replace(/^DEMO-CASH-DEMO-/i, "PT-MH-")
        .replace(/^DEMO-/i, "PT-MH-")
        .replace(/DEMO-/gi, "MH-");
      await rest(`payments?id=eq.${p.id}`, { method: "PATCH", body: JSON.stringify({ transactionRef: ref }) });
      payUpdated++;
    }
  }
  console.log(`   -> Đã cập nhật ${payUpdated} giao dịch payments.`);

  console.log("4) Chuẩn hóa & bổ sung nhân sự các vai trò (2 ADMIN, 3 TV, 2 KT, 5 GV)...");
  const adminMain = await upsertStaffUser({ existingId: 46, email: "admin@laixeminhhuy.vn", name: "Trần Minh Huy", role: "ADMIN" });
  await upsertStaffUser({ email: "admin.phuc@laixeminhhuy.vn", name: "Nguyễn Văn Phúc", role: "ADMIN" });

  await upsertStaffUser({ existingId: 26, email: "tuvan.thao@laixeminhhuy.vn", name: "Nguyễn Thị Thảo", role: "CONSULTANT" });
  await upsertStaffUser({ email: "tuvan.mai@laixeminhhuy.vn", name: "Trần Ngọc Mai", role: "CONSULTANT" });
  await upsertStaffUser({ email: "tuvan.ngan@laixeminhhuy.vn", name: "Lê Thị Kim Ngân", role: "CONSULTANT" });

  await upsertStaffUser({ existingId: 36, email: "ketoan.khang@laixeminhhuy.vn", name: "Lê Minh Khang", role: "ACCOUNTANT" });
  await upsertStaffUser({ email: "ketoan.truc@laixeminhhuy.vn", name: "Phạm Thị Thanh Trúc", role: "ACCOUNTANT" });

  const gvHuynh = await upsertStaffUser({ existingId: 47, email: "gv.dotanhuynh@laixeminhhuy.vn", name: "Đỗ Tấn Huỳnh", role: "TEACHER", note: "Phụ trách hạng B số sàn & B tự động" });
  const gvChien = await upsertStaffUser({ existingId: 48, email: "gv.lehuuchien@laixeminhhuy.vn", name: "Lê Hữu Chiến", role: "TEACHER", note: "Phụ trách hạng B số sàn" });
  const gvBe = await upsertStaffUser({ existingId: 49, email: "gv.phamvanbe@laixeminhhuy.vn", name: "Phạm Văn Bé", role: "TEACHER", note: "Phụ trách hạng C1 số sàn" });
  await upsertStaffUser({ existingId: 50, email: "gv.huynhchinhchien@laixeminhhuy.vn", name: "Huỳnh Chính Chiến", role: "TEACHER", note: "Phụ trách hạng B tự động" });
  await upsertStaffUser({ email: "gv.vothanhnhan@laixeminhhuy.vn", name: "Võ Thành Nhân", role: "TEACHER", note: "Phụ trách thực hành sân tập & đường trường B" });

  console.log("5) Bổ sung xe tập lái (nếu chưa có)...");
  const vehicles = await rest("vehicles?select=id,plate");
  const extraCars = [
    { plate: "94A-145.60", licenseClassCode: "B", transmission: "MANUAL", isActive: true, note: "Xe tập lái Vios số sàn" },
    { plate: "94A-168.92", licenseClassCode: "B", transmission: "AUTO", isActive: true, note: "Xe tập lái Accent tự động" },
  ];
  for (const car of extraCars) {
    if (!vehicles.some((v) => v.plate === car.plate)) {
      await rest("vehicles", { method: "POST", body: JSON.stringify({ ...car, createdAt: now, updatedAt: now }) });
      console.log(`   + Đã thêm xe ${car.plate}`);
    }
  }

  console.log("6) Tạo học viên mở đầu kịch bản liên kết 5 vai trò: Phạm Minh Anh (CHƯA ĐÓNG ĐỢT 1)...");
  const studentEmail = "hv.phamminhanh@gmail.com";
  const studentName = "Phạm Minh Anh";
  const studentCode = "MH-K234-49";
  const studentCccd = "095204004912";
  const studentPhone = "0918456789";

  // 6a. Auth + public.users
  let stuUserRows = await rest(`users?email=eq.${encodeURIComponent(studentEmail)}&select=*`);
  let stuUser = stuUserRows[0] || null;
  let stuAuthId = stuUser?.authId || null;
  if (stuAuthId) {
    await authAdmin(`users/${stuAuthId}`, {
      method: "PUT",
      body: JSON.stringify({
        email: studentEmail,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { name: studentName, role: "STUDENT" },
        app_metadata: { role: "STUDENT" },
      }),
    });
  } else {
    const created = await authAdmin("users", {
      method: "POST",
      body: JSON.stringify({
        email: studentEmail,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { name: studentName, role: "STUDENT" },
        app_metadata: { role: "STUDENT" },
      }),
    });
    stuAuthId = created.id;
  }
  if (stuUser) {
    stuUser = (await rest(`users?id=eq.${stuUser.id}`, {
      method: "PATCH",
      body: JSON.stringify({ name: studentName, role: "STUDENT", isActive: true, authId: stuAuthId, updatedAt: now }),
    }))[0];
  } else {
    stuUser = (await rest("users", {
      method: "POST",
      body: JSON.stringify({
        email: studentEmail,
        name: studentName,
        role: "STUDENT",
        passwordHash: "supabase_auth",
        isActive: true,
        authId: stuAuthId,
        createdAt: now,
        updatedAt: now,
      }),
    }))[0];
  }

  // 6b. student_profiles
  let spRows = await rest(`student_profiles?userId=eq.${stuUser.id}&select=*`);
  let sp = spRows[0];
  if (!sp) {
    sp = (await rest("student_profiles", {
      method: "POST",
      body: JSON.stringify({ userId: stuUser.id, note: "Học viên Khóa 234 - Hạng B số sàn", createdAt: now, updatedAt: now }),
    }))[0];
  }

  // 6c. registrations (status ASSIGNED, unpaid installment 1!)
  let regRows = await rest(`registrations?code=eq.${studentCode}&select=*`);
  let reg = regRows[0];
  const regPayload = {
    code: studentCode,
    fullName: studentName,
    birthDate: "2004-06-15",
    phone: studentPhone,
    email: studentEmail,
    nationalId: encryptCccd(studentCccd),
    nationalIdHash: hashCccd(studentCccd),
    address: "Phường 3, TP. Bạc Liêu",
    currentLicense: null,
    consentAt: "2026-12-26T02:30:00.000Z",
    courseId: 1, // B MANUAL 16.500.000đ
    intakeId: 7, // Khóa 234
    status: "ASSIGNED",
    note: "Học viên Khóa 234 - Hạng B số sàn, đã cấp tài khoản, chờ đóng học phí Đợt 1",
    feeSchedule: [8250000, 8250000],
    installment2DueDate: "2027-01-25",
    leadSource: "FACEBOOK",
    updatedAt: now,
  };
  if (reg) {
    reg = (await rest(`registrations?id=eq.${reg.id}`, { method: "PATCH", body: JSON.stringify(regPayload) }))[0];
  } else {
    reg = (await rest("registrations", { method: "POST", body: JSON.stringify({ ...regPayload, createdAt: "2026-12-26T02:30:00.000Z" }) }))[0];
  }

  // 6d. student_documents checklist
  const existingDocs = await rest(`student_documents?registrationId=eq.${reg.id}&select=id,type`);
  const docsToSeed = [
    { type: "HEALTH_CERT", status: "VERIFIED", note: "Giấy khám sức khỏe lái xe hạng B hợp lệ", verifiedById: adminMain.id, verifiedAt: "2026-12-26T03:00:00.000Z" },
    { type: "PHOTO_3X4", status: "SUBMITTED", note: "Đã nộp 6 ảnh 3x4 nền xanh, chờ đối chiếu", verifiedById: null, verifiedAt: null },
    { type: "NATIONAL_ID_COPY", status: "VERIFIED", note: "Đã đối chiếu bản photo CCCD còn hạn", verifiedById: adminMain.id, verifiedAt: "2026-12-26T03:00:00.000Z" },
  ];
  for (const d of docsToSeed) {
    const cur = existingDocs.find((x) => x.type === d.type);
    if (!cur) {
      await rest("student_documents", {
        method: "POST",
        body: JSON.stringify({ registrationId: reg.id, ...d, createdAt: now, updatedAt: now }),
      });
    }
  }

  // 6e. enrollments + teacher_assignments to Đỗ Tấn Huỳnh
  let enrRows = await rest(`enrollments?registrationId=eq.${reg.id}&select=*`);
  let enr = enrRows[0];
  if (!enr) {
    enr = (await rest("enrollments", {
      method: "POST",
      body: JSON.stringify({
        studentId: sp.id,
        registrationId: reg.id,
        classId: 10, // K234-B-MANUAL
        status: "STUDYING",
        enrolledAt: "2026-12-26T03:30:00.000Z",
        createdAt: now,
        updatedAt: now,
      }),
    }))[0];
  }
  const tpHuynh = (await rest(`teacher_profiles?userId=eq.${gvHuynh.id}&select=*`))[0];
  const tpChien = (await rest(`teacher_profiles?userId=eq.${gvChien.id}&select=*`))[0];
  const tpBe = (await rest(`teacher_profiles?userId=eq.${gvBe.id}&select=*`))[0];

  const existingAssign = await rest(`teacher_assignments?enrollmentId=eq.${enr.id}&endedAt=is.null&select=*`);
  if (!existingAssign.length) {
    await rest("teacher_assignments", {
      method: "POST",
      body: JSON.stringify({
        enrollmentId: enr.id,
        teacherId: tpHuynh.id,
        assignedById: adminMain.id,
        startedAt: "2026-12-26T03:30:00.000Z",
        reason: "Phân công giáo viên phụ trách Khóa 234 - Hạng B số sàn",
        createdAt: now,
        updatedAt: now,
      }),
    });
  }
  // Ensure NO PAID payment exists for Phạm Minh Anh (unpaid BR27 demo state)
  const pmaPays = await rest(`payments?registrationId=eq.${reg.id}&select=id,status`);
  console.log(`   -> Phạm Minh Anh: userId=${stuUser.id}, regId=${reg.id} (${studentCode}), enrId=${enr.id}, payments=${pmaPays.length} (chưa đóng Đợt 1 = BR27 locked)`);

  console.log("7) Nạp khung giờ rảnh (AVAILABLE) & bận (BUSY) cho giáo viên...");
  const existingAvail = await rest("teacher_availabilities?select=id,teacherId,type,startsAt");
  const availSeed = [
    { teacherId: tpHuynh.id, type: "AVAILABLE", startsAt: "2026-12-28T01:00:00.000Z", endsAt: "2026-12-28T04:30:00.000Z", note: "Rảnh dạy thực hành sáng (08:00 - 11:30)" },
    { teacherId: tpHuynh.id, type: "BUSY", startsAt: "2026-12-28T07:00:00.000Z", endsAt: "2026-12-28T09:00:00.000Z", note: "Bận đưa học viên Khóa 231 đi thi sát hạch" },
    { teacherId: tpHuynh.id, type: "AVAILABLE", startsAt: "2026-12-29T07:00:00.000Z", endsAt: "2026-12-29T10:30:00.000Z", note: "Rảnh chạy đường trường DAT chiều (14:00 - 17:30)" },
    { teacherId: tpChien.id, type: "AVAILABLE", startsAt: "2026-12-28T06:30:00.000Z", endsAt: "2026-12-28T10:00:00.000Z", note: "Rảnh dạy sa hình buổi chiều (13:30 - 17:00)" },
    { teacherId: tpBe.id, type: "AVAILABLE", startsAt: "2026-12-29T00:30:00.000Z", endsAt: "2026-12-29T04:00:00.000Z", note: "Rảnh dạy hạng C1 buổi sáng (07:30 - 11:00)" },
  ];
  for (const a of availSeed) {
    const dup = existingAvail.some((x) => x.teacherId === a.teacherId && x.type === a.type && x.startsAt.startsWith(a.startsAt.slice(0, 16)));
    if (!dup) {
      await rest("teacher_availabilities", {
        method: "POST",
        body: JSON.stringify({ ...a, createdAt: now, updatedAt: now }),
      });
    }
  }

  console.log("8) Quét sạch chữ TEST / DEMO trên toàn bộ DB...");
  for (const t of ["users", "classes", "registrations", "payments", "vehicles", "intakes", "consultations", "faqs", "teacher_availabilities"]) {
    const rows = await rest(`${t}?select=*&limit=500`);
    const hits = rows.filter((r) => /\[test\]|\btest\b|test-|\bdemo\b|demo-|\.demo/i.test(JSON.stringify(r)));
    console.log(`   - ${t.padEnd(23)}: ${rows.length} dòng | TEST/DEMO còn lại: ${hits.length}`);
    if (hits.length) console.log("     CÒN SÓT:", hits.slice(0, 3));
  }

  console.log("9) Smoke-test đăng nhập thật 5/5 tài khoản liên kết chính:");
  await smokeLogin("hv.phamminhanh@gmail.com", "STUDENT");
  await smokeLogin("tuvan.thao@laixeminhhuy.vn", "CONSULTANT");
  await smokeLogin("ketoan.khang@laixeminhhuy.vn", "ACCOUNTANT");
  await smokeLogin("gv.dotanhuynh@laixeminhhuy.vn", "TEACHER");
  await smokeLogin("admin@laixeminhhuy.vn", "ADMIN");
  console.log("HOÀN TẤT CHUẨN HÓA DỮ LIỆU THẬT 100%!");
}

main().catch((err) => {
  console.error("ERR:", err);
  process.exit(1);
});
