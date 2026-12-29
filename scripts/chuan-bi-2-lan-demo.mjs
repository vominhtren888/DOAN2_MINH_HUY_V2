#!/usr/bin/env node
/**
 * Chuẩn bị dữ liệu độc lập cho 2 lần demo (DEMO1 & DEMO2) với 10 tài khoản liên kết đủ 5 vai trò.
 * - DEMO1 (Hạng B số sàn): dùng Phạm Minh Anh (MH-K234-49) + 4 nhân sự sẵn có.
 * - DEMO2 (Hạng C1 số sàn): tạo mới (idempotent) Nguyễn Hoàng Nam (MH-K234-50) + bổ sung lịch rảnh/bận GV Phạm Văn Bé.
 * - Đảm bảo 10/10 tài khoản có mật khẩu MinhHuy@2026, isActive=true, app_metadata.role khớp DB.
 * - Smoke-test đăng nhập 10/10 tài khoản, kiểm tra trạng thái BR27, kiểm tra 8 học viên Excel, quét 0 chuỗi TEST/DEMO.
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

async function findAuthUserByEmail(email) {
  const target = email.toLowerCase();
  for (let page = 1; page <= 10; page++) {
    const data = await authAdmin(`users?page=${page}&per_page=200`);
    const users = data?.users || [];
    const hit = users.find((u) => (u.email || "").toLowerCase() === target);
    if (hit) return hit;
    if (users.length < 200) break;
  }
  return null;
}

async function ensureAuthAndPublicUser({ email, name, role }) {
  const now = new Date().toISOString();
  const rows = await rest(`users?email=eq.${encodeURIComponent(email)}&select=*`);
  let userRow = rows[0] || null;
  let authId = userRow?.authId || null;

  if (!authId) {
    const existingAuth = await findAuthUserByEmail(email);
    if (existingAuth) authId = existingAuth.id;
  }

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
    userRow = (
      await rest(`users?id=eq.${userRow.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, role, isActive: true, authId, updatedAt: now }),
      })
    )[0];
  } else {
    userRow = (
      await rest("users", {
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
      })
    )[0];
  }
  return userRow;
}

async function smokeLogin(group, role, name, email) {
  const res = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Smoke login FAIL [${group}] ${role} <${email}>: HTTP ${res.status} ${body}`);
  }
  console.log(`  [LOGIN OK] ${group} | ${role.padEnd(10)} | ${name.padEnd(22)} | ${email}`);
}

const TEN_ACCOUNTS = [
  // DEMO 1 — Hạng B số sàn
  { group: "DEMO1", role: "STUDENT", name: "Phạm Minh Anh", email: "hv.phamminhanh@gmail.com" },
  { group: "DEMO1", role: "CONSULTANT", name: "Nguyễn Thị Thảo", email: "tuvan.thao@laixeminhhuy.vn" },
  { group: "DEMO1", role: "ACCOUNTANT", name: "Lê Minh Khang", email: "ketoan.khang@laixeminhhuy.vn" },
  { group: "DEMO1", role: "ADMIN", name: "Trần Minh Huy", email: "admin@laixeminhhuy.vn" },
  { group: "DEMO1", role: "TEACHER", name: "Đỗ Tấn Huỳnh", email: "gv.dotanhuynh@laixeminhhuy.vn" },
  // DEMO 2 — Hạng C1 số sàn
  { group: "DEMO2", role: "STUDENT", name: "Nguyễn Hoàng Nam", email: "hv.nguyenhoangnam@gmail.com" },
  { group: "DEMO2", role: "CONSULTANT", name: "Trần Ngọc Mai", email: "tuvan.mai@laixeminhhuy.vn" },
  { group: "DEMO2", role: "ACCOUNTANT", name: "Phạm Thị Thanh Trúc", email: "ketoan.truc@laixeminhhuy.vn" },
  { group: "DEMO2", role: "ADMIN", name: "Nguyễn Văn Phúc", email: "admin.phuc@laixeminhhuy.vn" },
  { group: "DEMO2", role: "TEACHER", name: "Phạm Văn Bé", email: "gv.phamvanbe@laixeminhhuy.vn" },
];

const EXCEL_STUDENTS = [
  // DEMO1 — GV Đỗ Tấn Huỳnh (tp_id=13), B số sàn (810 km / 20h)
  { group: "DEMO1", teacherId: 13, code: "MH-K234-29", email: "hv.tranminhquan.2001@gmail.com", minKm: 810, minHours: 20 },
  { group: "DEMO1", teacherId: 13, code: "MH-K234-31", email: "hv.ngohongchi.1983@gmail.com", minKm: 810, minHours: 20 },
  { group: "DEMO1", teacherId: 13, code: "MH-K234-32", email: "hv.huynhtanthoi.2000@gmail.com", minKm: 810, minHours: 20 },
  { group: "DEMO1", teacherId: 13, code: "MH-K234-33", email: "hv.levankiet.1999@gmail.com", minKm: 810, minHours: 20 },
  // DEMO2 — GV Phạm Văn Bé (tp_id=15), C1 số sàn (825 km / 24h)
  { group: "DEMO2", teacherId: 15, code: "MH-K234-35", email: "hv.lamlephuchau.2006@gmail.com", minKm: 825, minHours: 24 },
  { group: "DEMO2", teacherId: 15, code: "MH-K234-36", email: "hv.truonghoangkhai.2004@gmail.com", minKm: 825, minHours: 24 },
  { group: "DEMO2", teacherId: 15, code: "MH-K234-40", email: "hv.vothanhtoan.1987@gmail.com", minKm: 825, minHours: 24 },
  { group: "DEMO2", teacherId: 15, code: "MH-K234-41", email: "hv.truongtiendat.2003@gmail.com", minKm: 825, minHours: 24 },
];

async function main() {
  const now = new Date().toISOString();

  console.log("1) Đảm bảo 9 tài khoản sẵn có + tạo mới (idempotent) Nguyễn Hoàng Nam (DEMO2)...");
  const usersByEmail = new Map();
  for (const acc of TEN_ACCOUNTS) {
    const row = await ensureAuthAndPublicUser(acc);
    usersByEmail.set(acc.email, row);
    console.log(`   [OK] ${acc.group} ${acc.role.padEnd(10)} | id=${String(row.id).padEnd(3)} | ${acc.email}`);
  }

  const namUser = usersByEmail.get("hv.nguyenhoangnam@gmail.com");
  const adminPhuc = usersByEmail.get("admin.phuc@laixeminhhuy.vn");
  const gvBe = usersByEmail.get("gv.phamvanbe@laixeminhhuy.vn");

  const tpBeRows = await rest(`teacher_profiles?userId=eq.${gvBe.id}&select=id`);
  if (!tpBeRows.length) throw new Error("Không tìm thấy teacher_profiles của GV Phạm Văn Bé");
  const tpBeId = tpBeRows[0].id;
  console.log(`   -> GV Phạm Văn Bé: userId=${gvBe.id}, teacherProfileId=${tpBeId}; Admin Phúc: userId=${adminPhuc.id}`);

  console.log("2) Tạo/cập nhật hồ sơ học viên DEMO2: Nguyễn Hoàng Nam (MH-K234-50, Hạng C1 số sàn)...");
  let spRows = await rest(`student_profiles?userId=eq.${namUser.id}&select=*`);
  let sp = spRows[0];
  if (!sp) {
    sp = (
      await rest("student_profiles", {
        method: "POST",
        body: JSON.stringify({
          userId: namUser.id,
          note: "Học viên Khóa 234 - Hạng C1 số sàn",
          createdAt: now,
          updatedAt: now,
        }),
      })
    )[0];
  } else {
    sp = (
      await rest(`student_profiles?id=eq.${sp.id}`, {
        method: "PATCH",
        body: JSON.stringify({ note: "Học viên Khóa 234 - Hạng C1 số sàn", updatedAt: now }),
      })
    )[0];
  }

  const namCode = "MH-K234-50";
  const namCccd = "095201005018";
  const regPayload = {
    code: namCode,
    fullName: "Nguyễn Hoàng Nam",
    birthDate: "2001-08-20",
    phone: "0947234567",
    email: "hv.nguyenhoangnam@gmail.com",
    nationalId: encryptCccd(namCccd),
    nationalIdHash: hashCccd(namCccd),
    address: "Phường 5, TP. Bạc Liêu",
    currentLicense: null,
    consentAt: "2026-12-26T04:00:00.000Z",
    courseId: 3, // C1 MANUAL 18.500.000đ
    intakeId: 8, // Khóa 234 - C1 (OPEN)
    status: "ASSIGNED",
    note: "Học viên Khóa 234 - Hạng C1 số sàn, đã cấp tài khoản, chờ đóng học phí Đợt 1",
    feeSchedule: [2000, 18498000],
    installment2DueDate: "2027-01-25",
    leadSource: "ZALO",
    updatedAt: now,
  };

  let regRows = await rest(`registrations?code=eq.${namCode}&select=*`);
  let reg = regRows[0];
  if (reg) {
    reg = (await rest(`registrations?id=eq.${reg.id}`, { method: "PATCH", body: JSON.stringify(regPayload) }))[0];
  } else {
    reg = (
      await rest("registrations", {
        method: "POST",
        body: JSON.stringify({ ...regPayload, createdAt: "2026-12-26T04:00:00.000Z" }),
      })
    )[0];
  }

  const existingDocs = await rest(`student_documents?registrationId=eq.${reg.id}&select=id,type`);
  const docsToSeed = [
    {
      type: "HEALTH_CERT",
      status: "VERIFIED",
      note: "Giấy khám sức khỏe lái xe hạng C1 hợp lệ",
      verifiedById: adminPhuc.id,
      verifiedAt: "2026-12-26T04:15:00.000Z",
    },
    {
      type: "PHOTO_3X4",
      status: "SUBMITTED",
      note: "Đã nộp 6 ảnh 3x4 nền xanh, chờ đối chiếu",
      verifiedById: null,
      verifiedAt: null,
    },
    {
      type: "NATIONAL_ID_COPY",
      status: "VERIFIED",
      note: "Đã đối chiếu bản photo CCCD còn hạn",
      verifiedById: adminPhuc.id,
      verifiedAt: "2026-12-26T04:15:00.000Z",
    },
  ];
  for (const d of docsToSeed) {
    if (!existingDocs.some((x) => x.type === d.type)) {
      await rest("student_documents", {
        method: "POST",
        body: JSON.stringify({ registrationId: reg.id, ...d, createdAt: now, updatedAt: now }),
      });
    }
  }

  let enrRows = await rest(`enrollments?registrationId=eq.${reg.id}&select=*`);
  let enr = enrRows[0];
  if (!enr) {
    enr = (
      await rest("enrollments", {
        method: "POST",
        body: JSON.stringify({
          studentId: sp.id,
          registrationId: reg.id,
          classId: 11, // K234-C1-MANUAL
          status: "STUDYING",
          enrolledAt: "2026-12-26T04:30:00.000Z",
          createdAt: now,
          updatedAt: now,
        }),
      })
    )[0];
  }

  const existingAssign = await rest(`teacher_assignments?enrollmentId=eq.${enr.id}&endedAt=is.null&select=*`);
  if (!existingAssign.length) {
    await rest("teacher_assignments", {
      method: "POST",
      body: JSON.stringify({
        enrollmentId: enr.id,
        teacherId: tpBeId,
        assignedById: adminPhuc.id,
        startedAt: "2026-12-26T04:30:00.000Z",
        reason: "Phân công giáo viên phụ trách Khóa 234 - Hạng C1 số sàn",
        createdAt: now,
        updatedAt: now,
      }),
    });
  }
  console.log(`   -> MH-K234-50: regId=${reg.id}, enrId=${enr.id}, classId=${enr.classId}`);

  console.log("3) Bổ sung khung giờ BUSY & AVAILABLE cho GV Phạm Văn Bé (teacherId=15)...");
  const existingAvail = await rest(`teacher_availabilities?teacherId=eq.${tpBeId}&select=id,type,startsAt,endsAt,note`);
  const availSeed = [
    {
      teacherId: tpBeId,
      type: "BUSY",
      startsAt: "2026-12-29T07:00:00.000Z",
      endsAt: "2026-12-29T09:00:00.000Z",
      note: "Bận đưa học viên Hạng C1 tập sân sát hạch",
    },
    {
      teacherId: tpBeId,
      type: "AVAILABLE",
      startsAt: "2026-12-30T07:00:00.000Z",
      endsAt: "2026-12-30T10:30:00.000Z",
      note: "Rảnh chạy đường trường DAT Hạng C1 chiều (14:00 - 17:30)",
    },
  ];
  for (const a of availSeed) {
    const dup = existingAvail.some(
      (x) => x.type === a.type && x.startsAt.slice(0, 16) === a.startsAt.slice(0, 16),
    );
    if (!dup) {
      await rest("teacher_availabilities", {
        method: "POST",
        body: JSON.stringify({ ...a, createdAt: now, updatedAt: now }),
      });
      console.log(`   + Đã thêm ${a.type} ${a.startsAt} -> ${a.endsAt} (${a.note})`);
    } else {
      console.log(`   = Đã có sẵn ${a.type} ${a.startsAt}`);
    }
  }

  console.log("4) Kiểm tra trạng thái BR27 của 2 học viên chính (MH-K234-49 & MH-K234-50)...");
  for (const code of ["MH-K234-49", "MH-K234-50"]) {
    const r = (await rest(`registrations?code=eq.${code}&select=id,code,fullName,status,courseId,intakeId,feeSchedule`))[0];
    if (!r) throw new Error(`Thiếu hồ sơ ${code}`);
    const e = (await rest(`enrollments?registrationId=eq.${r.id}&select=id,classId,status`))[0];
    const pays = await rest(`payments?registrationId=eq.${r.id}&select=id,status,amount`);
    const scheds = await rest(`practice_schedules?enrollmentId=eq.${e.id}&select=id`);
    const dats = await rest(`dat_sessions?enrollmentId=eq.${e.id}&select=id`);
    const docs = await rest(`student_documents?registrationId=eq.${r.id}&select=type,status`);
    const assigns = await rest(`teacher_assignments?enrollmentId=eq.${e.id}&endedAt=is.null&select=teacherId`);
    console.log(
      `   - ${code} (${r.fullName}): status=${r.status}, docs=${docs.length}, teacherId=${assigns[0]?.teacherId}, payments=${pays.length}, schedules=${scheds.length}, dat=${dats.length}`,
    );
    if (pays.length !== 0 || scheds.length !== 0 || dats.length !== 0) {
      throw new Error(`Hồ sơ ${code} không ở trạng thái sạch BR27 (payments/schedules/dat phải = 0)`);
    }
    if (docs.length < 3 || !assigns.length) {
      throw new Error(`Hồ sơ ${code} thiếu student_documents hoặc teacher_assignments`);
    }
  }

  console.log("5) Kiểm tra 8 học viên trong 2 file Excel (đúng GV, đã đóng Đợt 1, chưa đủ DAT)...");
  for (const s of EXCEL_STUDENTS) {
    const r = (await rest(`registrations?code=eq.${s.code}&select=id,code,fullName,email,feeSchedule,courseId`))[0];
    if (!r) throw new Error(`Không tìm thấy ${s.code}`);
    if ((r.email || "").toLowerCase() !== s.email.toLowerCase()) {
      throw new Error(`Email lệch cho ${s.code}: DB=${r.email}, mong đợi=${s.email}`);
    }
    const e = (await rest(`enrollments?registrationId=eq.${r.id}&select=id`))[0];
    const assigns = await rest(`teacher_assignments?enrollmentId=eq.${e.id}&endedAt=is.null&select=teacherId`);
    if (assigns[0]?.teacherId !== s.teacherId) {
      throw new Error(`GV phụ trách lệch cho ${s.code}: DB=${assigns[0]?.teacherId}, mong đợi=${s.teacherId}`);
    }
    const pays = await rest(`payments?registrationId=eq.${r.id}&status=eq.PAID&select=amount`);
    const paidTotal = pays.reduce((acc, p) => acc + p.amount, 0);
    const reqFirst = Array.isArray(r.feeSchedule) && r.feeSchedule.length ? r.feeSchedule[0] : 0;
    if (paidTotal < reqFirst) {
      throw new Error(`${s.code} chưa đóng đủ Đợt 1 (${paidTotal} < ${reqFirst})`);
    }
    const dats = await rest(`dat_sessions?enrollmentId=eq.${e.id}&select=distanceMeters,durationSeconds,nightSeconds`);
    const km = dats.reduce((acc, d) => acc + d.distanceMeters, 0) / 1000;
    const hrs = dats.reduce((acc, d) => acc + d.durationSeconds, 0) / 3600;
    const nightHrs = dats.reduce((acc, d) => acc + d.nightSeconds, 0) / 3600;
    if (km >= s.minKm && hrs >= s.minHours) {
      throw new Error(`${s.code} đã đủ DAT rồi (${km} km / ${hrs}h)`);
    }
    console.log(
      `   [OK] ${s.group} | ${s.code} | ${r.fullName.padEnd(20)} | tp=${s.teacherId} | paid=${paidTotal} | km=${km.toFixed(1)}/${s.minKm} | hrs=${hrs.toFixed(1)}/${s.minHours} | night=${nightHrs.toFixed(1)}h`,
    );
  }

  console.log("6) Quét 0 chuỗi TEST / DEMO trong users, registrations, student_profiles, teacher_availabilities...");
  for (const t of ["users", "registrations", "student_profiles", "teacher_availabilities"]) {
    const rows = await rest(`${t}?select=*&limit=500`);
    const hits = rows.filter((r) => /\[test\]|\btest\b|test-|\bdemo\b|demo-|\.demo/i.test(JSON.stringify(r)));
    console.log(`   - ${t.padEnd(23)}: ${rows.length} dòng | TEST/DEMO còn lại: ${hits.length}`);
    if (hits.length) {
      console.log("     CẢNH BÁO CÒN SÓT:", hits.slice(0, 3));
    }
  }

  console.log("7) Smoke-test đăng nhập thật 10/10 tài khoản (DEMO1 + DEMO2):");
  for (const acc of TEN_ACCOUNTS) {
    await smokeLogin(acc.group, acc.role, acc.name, acc.email);
  }

  console.log("\nHOÀN TẤT: 10/10 tài khoản & dữ liệu DEMO1/DEMO2 sẵn sàng!");
}

main().catch((err) => {
  console.error("ERR:", err);
  process.exit(1);
});
