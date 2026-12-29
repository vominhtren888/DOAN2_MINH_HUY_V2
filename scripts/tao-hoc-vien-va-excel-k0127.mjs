#!/usr/bin/env node
/**
 * Tạo idempotent 6 học viên mẫu (chưa phân công GV) vào khóa K-0127
 * và xuất file Excel docs/PHAN_CONG_GIAO_VIEN_K0127.xlsx khớp 100% /api/admin/assignments/import.
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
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

const SPECS = [
  {
    name: "Trần Quốc Bảo",
    email: "hv.k0127.01@gmail.com",
    phone: "0912700001",
    cccd: "094200012701",
    birthDate: "1999-03-12",
    regCode: "MH-K0127-01",
    teacherEmail: "gv.dotanhuynh@laixeminhhuy.vn",
    teacherName: "Đỗ Tấn Huỳnh",
  },
  {
    name: "Nguyễn Thị Ngọc Mai",
    email: "hv.k0127.02@gmail.com",
    phone: "0912700002",
    cccd: "094200012702",
    birthDate: "2001-07-24",
    regCode: "MH-K0127-02",
    teacherEmail: "gv.nguyenvanthang@laixeminhhuy.vn",
    teacherName: "Nguyễn Văn Thắng",
  },
  {
    name: "Lê Hoàng Minh",
    email: "hv.k0127.03@gmail.com",
    phone: "0912700003",
    cccd: "094200012703",
    birthDate: "1997-11-05",
    regCode: "MH-K0127-03",
    teacherEmail: "gv.phamvanbe@laixeminhhuy.vn",
    teacherName: "Phạm Văn Bé",
  },
  {
    name: "Phạm Thùy Linh",
    email: "hv.k0127.04@gmail.com",
    phone: "0912700004",
    cccd: "094200012704",
    birthDate: "2000-02-18",
    regCode: "MH-K0127-04",
    teacherEmail: "gv.letrangiahuy@laixeminhhuy.vn",
    teacherName: "Lê Trần Gia Huy",
  },
  {
    name: "Võ Thành Đạt",
    email: "hv.k0127.05@gmail.com",
    phone: "0912700005",
    cccd: "094200012705",
    birthDate: "1998-09-09",
    regCode: "MH-K0127-05",
    teacherEmail: "gv.lehuuchien@laixeminhhuy.vn",
    teacherName: "Lê Hữu Chiến",
  },
  {
    name: "Huỳnh Gia Hân",
    email: "hv.k0127.06@gmail.com",
    phone: "0912700006",
    cccd: "094200012706",
    birthDate: "2002-05-30",
    regCode: "MH-K0127-06",
    teacherEmail: "gv.nguyenthitrinh@laixeminhhuy.vn",
    teacherName: "Nguyễn Thị Trinh",
  },
];

const classes = await rest("lop_hoc?code=eq.K-0127&select=id,code,name,licenseClassCode,transmission");
if (!classes.length) {
  throw new Error("Không tìm thấy khóa K-0127 trên Supabase!");
}
const cls = classes[0];
const courses = await rest(
  `khoa_hoc?licenseClassCode=eq.${cls.licenseClassCode}&transmission=eq.${cls.transmission}&select=id&limit=1`,
);
const courseId = courses[0]?.id;
const intakes = await rest("dot_khai_giang?select=id&order=id.desc&limit=1");
const intakeId = intakes[0]?.id ?? null;

const teachers = await rest("ho_so_giao_vien?select=id,nguoi_dung!inner(name,email,isActive)&order=id.asc");
const activeTeachers = teachers
  .map((t) => ({ id: t.id, name: t.nguoi_dung.name, email: t.nguoi_dung.email, active: t.nguoi_dung.isActive }))
  .filter((t) => t.active);

const listRes = await fetch(`${SB_URL}/auth/v1/admin/users?per_page=1000`, { headers });
const { users: authUsers } = await listRes.json();
const authByEmail = new Map((authUsers || []).map((u) => [(u.email || "").toLowerCase(), u]));

const now = new Date().toISOString();
const excelRows = [];

for (const s of SPECS) {
  let authUser = authByEmail.get(s.email);
  if (!authUser) {
    const cr = await fetch(`${SB_URL}/auth/v1/admin/users`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: s.email,
        password: "MinhHuy@2026",
        email_confirm: true,
        user_metadata: { name: s.name, role: "STUDENT" },
      }),
    });
    const cj = await cr.json();
    if (!cr.ok) throw new Error(`Auth create ${s.email}: ${JSON.stringify(cj)}`);
    authUser = cj.user || cj;
  }

  let [nd] = await rest(`nguoi_dung?email=eq.${encodeURIComponent(s.email)}&select=id`);
  if (!nd) {
    [nd] = await rest("nguoi_dung", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        email: s.email,
        name: s.name,
        role: "STUDENT",
        isActive: true,
        authId: authUser.id,
        createdAt: now,
        updatedAt: now,
      }),
    });
  }

  let [hv] = await rest(`ho_so_hoc_vien?userId=eq.${nd.id}&select=id`);
  if (!hv) {
    [hv] = await rest("ho_so_hoc_vien", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        userId: nd.id,
        note: `Học viên demo phân công khóa ${cls.code}`,
        createdAt: now,
        updatedAt: now,
      }),
    });
  }

  let [reg] = await rest(`ho_so_dang_ky?code=eq.${encodeURIComponent(s.regCode)}&select=id`);
  if (!reg) {
    const nationalIdHash = crypto.createHmac("sha256", HMAC_KEY).update(s.cccd).digest("hex");
    [reg] = await rest("ho_so_dang_ky", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        code: s.regCode,
        fullName: s.name,
        birthDate: s.birthDate,
        phone: s.phone,
        email: s.email,
        nationalId: s.cccd,
        nationalIdHash,
        address: "Phường Bạc Liêu, Tỉnh Cà Mau",
        consentAt: now,
        courseId,
        intakeId,
        status: "APPROVED",
        feeSchedule: [2000],
        leadSource: "WEB",
        createdAt: now,
        updatedAt: now,
      }),
    });
  }

  let [gd] = await rest(`ghi_danh?registrationId=eq.${reg.id}&select=id,classId`);
  if (!gd) {
    [gd] = await rest("ghi_danh", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        studentId: hv.id,
        registrationId: reg.id,
        classId: cls.id,
        status: "STUDYING",
        createdAt: now,
        updatedAt: now,
      }),
    });
  } else if (gd.classId !== cls.id) {
    await rest(`ghi_danh?id=eq.${gd.id}`, {
      method: "PATCH",
      body: JSON.stringify({ classId: cls.id, updatedAt: now }),
    });
  }

  const pays = await rest(`giao_dich_thanh_toan?registrationId=eq.${reg.id}&status=eq.PAID&select=id`);
  if (!pays.length) {
    await rest("giao_dich_thanh_toan", {
      method: "POST",
      body: JSON.stringify({
        registrationId: reg.id,
        installment: 1,
        amount: 2000,
        channel: "CASH",
        status: "PAID",
        paidAt: now,
        createdAt: now,
        updatedAt: now,
      }),
    });
  }

  excelRows.push([
    String(gd.id),
    s.name,
    s.email,
    cls.code,
    s.teacherEmail,
    `Phân công đầu khóa ${cls.code} — GV ${s.teacherName}`,
  ]);
}

const outXlsx = path.join(rootDir, "docs", "PHAN_CONG_GIAO_VIEN_K0127.xlsx");
const payload = JSON.stringify({
  outPath: outXlsx,
  studentRows: excelRows,
  teacherRows: activeTeachers.map((t) => [String(t.id), t.name, t.email]),
});

const pyCode = `
import json, sys
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

data = json.loads(sys.argv[1])
wb = openpyxl.Workbook()

ws1 = wb.active
ws1.title = "Phan_cong_giao_vien"
headers1 = ["Mã GD", "Họ tên học viên", "Email học viên", "Mã khóa", "Email hoặc Tên giáo viên phụ trách", "Lý do / Ghi chú"]
ws1.append(headers1)
for r in data["studentRows"]:
    ws1.append(r)

ws2 = wb.create_sheet("Danh_sach_giao_vien")
ws2.append(["Mã GV", "Họ tên giáo viên", "Email giáo viên"])
for r in data["teacherRows"]:
    ws2.append(r)

header_fill = PatternFill("solid", fgColor="0B3C59")
header_font = Font(bold=True, color="FFFFFF", size=11)
thin = Side(style="thin", color="CBD5E1")
border = Border(left=thin, right=thin, top=thin, bottom=thin)

for ws in (ws1, ws2):
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")
    for row in ws.iter_rows(min_row=1, max_row=ws.max_row, min_col=1, max_col=ws.max_column):
        for cell in row:
            cell.border = border
    for col in ws.columns:
        max_len = max(len(str(c.value or "")) for c in col)
        ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 46)

wb.save(data["outPath"])
print(f"OK: {data['outPath']} ({len(data['studentRows'])} học viên, {len(data['teacherRows'])} giáo viên)")
`;

const pyOut = execFileSync("uv", ["run", "--with", "openpyxl", "python", "-c", pyCode, payload], {
  encoding: "utf8",
});
console.log(pyOut.trim());
console.log("Danh sách dòng trong file Excel:");
for (const r of excelRows) {
  console.log(`  Mã GD ${r[0]} | ${r[1]} (${r[2]}) -> ${r[4]}`);
}
