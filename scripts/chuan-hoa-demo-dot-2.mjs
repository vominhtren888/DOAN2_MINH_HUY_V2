#!/usr/bin/env node
/**
 * Script chuẩn hóa mật khẩu Auth cho bộ tài khoản demo Đợt 2 (idempotent).
 * Dữ liệu nghiệp vụ SQL tương ứng nằm tại: scripts/chuan-hoa-demo-dot-2.sql
 * Chạy: node scripts/chuan-hoa-demo-dot-2.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../apps/web/.env.local");

function loadEnv(file) {
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = loadEnv(envPath);
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trong apps/web/.env.local");
  process.exit(1);
}

const sb = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "MinhHuy@2026";
const DEMO_EMAILS = [
  "admin@laixeminhhuy.vn",
  "gv.dotanhuynh@laixeminhhuy.vn",
  "hv.phamvanthinh.1981@gmail.com", // HV 1: Đủ 100% 4 điều kiện dự thi
  "hv.tranminhquan.2001@gmail.com", // HV 2: Thiếu giờ chạy đêm & lý thuyết
  "hv.phamhoangquocphi.2000@gmail.com", // HV 3: Đang học bình thường + lịch tuần
  "hv.phamminhanh@gmail.com", // HV 4: Chưa đóng Đợt 1 (khóa BR-27)
];

async function main() {
  const { data: users, error } = await sb
    .from("nguoi_dung")
    .select("id, name, email, role, authId, isActive")
    .in("email", DEMO_EMAILS);

  if (error) throw error;

  for (const u of users ?? []) {
    if (!u.authId) {
      console.warn(`Bỏ qua ${u.email}: chưa có authId`);
      continue;
    }
    const { error: updErr } = await sb.auth.admin.updateUserById(u.authId, {
      password: DEMO_PASSWORD,
      email_confirm: true,
    });
    if (updErr) throw updErr;
    console.log(`✓ Đã chuẩn hóa mật khẩu demo cho [${u.role}] ${u.name} (${u.email})`);
  }
}

main().catch((err) => {
  console.error("Lỗi chuẩn hóa tài khoản demo:", err);
  process.exit(1);
});
