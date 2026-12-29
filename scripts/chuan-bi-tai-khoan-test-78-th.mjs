#!/usr/bin/env node
/**
 * Chuẩn bị idempotent 2 dữ liệu mẫu bổ sung phục vụ đủ 78 trường hợp demo (Chương 3):
 *  1. Tài khoản bị khóa (isActive = false): hv.bikhoa.demo@gmail.com / MinhHuy@2026 (test ngoại lệ UC-01)
 *  2. Hồ sơ đăng ký mới (status = 'NEW'): Nguyễn Minh Demo / 0912345678 (test UC-KH03 tra cứu Tên+SĐT & UC-AD02 duyệt hồ sơ)
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../apps/web/.env.local");

function loadEnv(p) {
  const out = {};
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = loadEnv(envPath);
const SB_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const HMAC_KEY = env.NATIONAL_ID_HMAC_KEY || "minh-huy-demo-hmac";

if (!SB_URL || !SERVICE_KEY) {
  console.error("Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trong apps/web/.env.local");
  process.exit(1);
}

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

async function rest(endpoint, opts = {}) {
  const res = await fetch(`${SB_URL}/rest/v1/${endpoint}`, {
    ...opts,
    headers: { ...headers, ...(opts.headers || {}) },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`REST ${opts.method || "GET"} ${endpoint} -> ${res.status}: ${text}`);
  return data;
}

async function ensureLockedAccount() {
  const email = "hv.bikhoa.demo@gmail.com";
  const password = "MinhHuy@2026";
  const now = new Date().toISOString();

  // Tìm hoặc tạo Auth User
  const listRes = await fetch(`${SB_URL}/auth/v1/admin/users?per_page=1000`, { headers });
  if (!listRes.ok) throw new Error(`Auth list failed: ${listRes.status}`);
  const { users } = await listRes.json();
  let authUser = (users || []).find((u) => (u.email || "").toLowerCase() === email);

  if (!authUser) {
    const createRes = await fetch(`${SB_URL}/auth/v1/admin/users`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: { name: "Trần Văn Khóa", role: "STUDENT" },
      }),
    });
    const created = await createRes.json();
    if (!createRes.ok) throw new Error(`Auth create failed: ${JSON.stringify(created)}`);
    authUser = created.user || created;
    console.log(`✓ Đã tạo Auth user bị khóa: ${email}`);
  } else {
    console.log(`• Auth user đã tồn tại: ${email}`);
  }

  const existing = await rest(`nguoi_dung?email=eq.${encodeURIComponent(email)}&select=id,isActive`);
  if (!existing.length) {
    await rest("nguoi_dung", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        email,
        name: "Trần Văn Khóa",
        role: "STUDENT",
        isActive: false,
        authId: authUser.id,
        createdAt: now,
        updatedAt: now,
      }),
    });
    console.log(`✓ Đã tạo bản ghi nguoi_dung (isActive=false): ${email}`);
  } else if (existing[0].isActive !== false) {
    await rest(`nguoi_dung?id=eq.${existing[0].id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: false, updatedAt: now }),
    });
    console.log(`✓ Đã đặt isActive=false cho: ${email}`);
  } else {
    console.log(`• nguoi_dung đã ở trạng thái khóa (isActive=false): ${email}`);
  }
}

async function ensureSampleRegistration() {
  const phone = "0912345678";
  const fullName = "Nguyễn Minh Demo";
  const code = "MHDEMO0001";
  const now = new Date().toISOString();

  const existing = await rest(`ho_so_dang_ky?phone=eq.${phone}&select=id,code,fullName,status`);
  if (existing.length) {
    console.log(`• Hồ sơ mẫu đã tồn tại: ${existing[0].code} | ${existing[0].fullName} | ${existing[0].status}`);
    return;
  }

  const courses = await rest("khoa_hoc?select=id,licenseClassCode,transmission&limit=5");
  const course = courses.find((c) => c.licenseClassCode === "B" && c.transmission === "MANUAL") || courses[0];
  const intakes = await rest("dot_khai_giang?select=id&order=id.desc&limit=5");
  const intake = intakes[0];

  const cccd = "094200099988";
  const nationalIdHash = crypto.createHmac("sha256", HMAC_KEY).update(cccd).digest("hex");

  await rest("ho_so_dang_ky", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      code,
      fullName,
      birthDate: "2000-05-15",
      phone,
      email: "nguyenminhdemo@gmail.com",
      nationalId: cccd,
      nationalIdHash,
      address: "20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau",
      consentAt: now,
      courseId: course.id,
      intakeId: intake ? intake.id : null,
      status: "NEW",
      feeSchedule: [2000],
      leadSource: "WEB",
      createdAt: now,
      updatedAt: now,
    }),
  });
  console.log(`✓ Đã tạo hồ sơ mẫu (NEW): ${code} | ${fullName} | ${phone}`);
}

async function verifyCoreAccounts() {
  const emails = [
    "admin@laixeminhhuy.vn",
    "gv.dotanhuynh@laixeminhhuy.vn",
    "gv.nguyenthitrinh@laixeminhhuy.vn",
    "hv.lyminhoanh.k1226.01@gmail.com",
    "hv.hohailuan.k1226.02@gmail.com",
    "hv.buihaitai.k1226.03@gmail.com",
    "hv.hothithanhnhu.k1226.04@gmail.com",
    "hv.bikhoa.demo@gmail.com",
  ];
  const rows = await rest(
    `nguoi_dung?email=in.(${emails.map((e) => `"${e}"`).join(",")})&select=email,role,isActive`,
  );
  console.log(`✓ Xác minh ${rows.length}/${emails.length} tài khoản demo trong nguoi_dung:`);
  for (const r of rows) {
    console.log(`  - ${r.email} (${r.role}, active=${r.isActive})`);
  }
}

await ensureLockedAccount();
await ensureSampleRegistration();
await verifyCoreAccounts();
