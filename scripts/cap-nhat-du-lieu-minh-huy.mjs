#!/usr/bin/env node
/**
 * Đợt cập nhật lớn dữ liệu Trung tâm Đào tạo Lái xe Ô tô Minh Huy (Supabase Cloud)
 * - 1 Admin duy nhất: Trần Minh Huy (admin@laixeminhhuy.vn)
 * - 6 Giáo viên (giữ 3 GV cũ: Đỗ Tấn Huỳnh, Lê Hữu Chiến, Phạm Văn Bé; tạo mới 3 GV: Nguyễn Thị Trinh, Lê Trần Gia Huy, Nguyễn Văn Thắng)
 * - 6 Xe tập lái giữ nguyên (2 B-AUTO, 2 B-MANUAL, 2 C1-MANUAL)
 * - 3 Phòng học Lý thuyết 100% Online với 3 link riêng biệt (Phòng Online 101 / 102 / 103)
 * - 6 Khóa học từ K-726 đến K-1226 (ngày 01 mở ĐK, ngày 15 khai giảng, kéo dài 3 tháng):
 *     K-726, K-826, K-926: COMPLETED (mỗi khóa 30 HV = 5 HV/GV, tất cả LICENSED)
 *     K-1026: IN_PROGRESS (30 HV = 5 HV/GV, thi TN 31/12/2026, thi SH 15/01/2027)
 *     K-1126: IN_PROGRESS (30 HV = 5 HV/GV)
 *     K-1226: IN_PROGRESS (24 HV = 4 HV/GV, tích hợp đầy đủ bộ kịch bản demo tay)
 * - Tổng: 174 học viên tên tiếng Việt ngẫu nhiên không trùng, chia đều 29 HV/GV.
 * - Mức học phí giữ nguyên 2.000đ đóng 1 đợt duy nhất (khóa chức năng học viên khi chưa đóng).
 * - Mật khẩu chung toàn hệ thống: MinhHuy@2026
 */

import { createCipheriv, createHmac, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WORKSPACE_ROOT = path.resolve(ROOT, "..");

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
  throw new Error("Thiếu biến môi trường trong apps/web/.env.local hoặc supabase/functions/.env");
}

const encKey = Buffer.from(ENC_KEY_B64, "base64");
const hmacKey = Buffer.from(HMAC_KEY_B64, "base64");
if (encKey.length !== 32 || hmacKey.length !== 32) {
  throw new Error("Khóa AES/HMAC phải đúng 32 bytes (base64)");
}

const PASSWORD = process.env.DEMO_PASSWORD || "MinhHuy@2026";
const ADMIN_USER_ID = 46;
const PRESERVED_AUTH_IDS = new Set([
  "74166579-317f-4d85-9c62-ca664b416380", // id=46 Trần Minh Huy (ADMIN)
  "294096ca-509f-49ef-a2a2-0cfbdd0ec7b5", // id=47 Đỗ Tấn Huỳnh (TEACHER)
  "1eaa92ee-f076-4b1c-9ace-c1e11a366c6a", // id=48 Lê Hữu Chiến (TEACHER)
  "437986a6-3a75-4806-8a83-b9069279a3dd", // id=49 Phạm Văn Bé (TEACHER)
]);

const ONLINE_ROOMS = {
  101: { name: "Phòng Online 101", url: "https://meet.google.com/minhhuy-101" },
  102: { name: "Phòng Online 102", url: "https://meet.google.com/minhhuy-102" },
  103: { name: "Phòng Online 103", url: "https://meet.google.com/minhhuy-103" },
};

const EXAM_LOCATION = "Trung tâm sát hạch lái xe Khang Minh Cà Mau";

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

function slugifyVi(str) {
  return str
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

function vnToUtc(dateYmd, hhmm) {
  return new Date(`${dateYmd}T${hhmm}:00+07:00`).toISOString();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJsonWithRetry(url, opts = {}, retries = 4) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const res = await fetch(url, opts);
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    if (res.ok) return json;
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      await sleep(400 * attempt);
      continue;
    }
    throw new Error(`HTTP ${res.status} ${opts.method || "GET"} ${url}: ${JSON.stringify(json)}`);
  }
}

async function rest(endpoint, opts = {}) {
  return fetchJsonWithRetry(`${SB_URL}/rest/v1/${endpoint}`, {
    ...opts,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: opts.prefer || "return=representation",
      ...(opts.headers || {}),
    },
  });
}

async function restInsertChunked(table, rows, chunkSize = 200, returnRows = true) {
  const out = [];
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    const res = await rest(table, {
      method: "POST",
      prefer: returnRows ? "return=representation" : "return=minimal",
      body: JSON.stringify(slice),
    });
    if (returnRows && Array.isArray(res)) out.push(...res);
  }
  return out;
}

async function authAdmin(endpoint, opts = {}) {
  return fetchJsonWithRetry(`${SB_URL}/auth/v1/admin/${endpoint}`, {
    ...opts,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
}

async function mapConcurrent(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (true) {
      const cur = idx++;
      if (cur >= items.length) break;
      results[cur] = await fn(items[cur], cur);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

// Deterministic PRNG (Mulberry32) để tên học viên ngẫu nhiên nhưng sạch & ổn định
function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateUniqueVietnameseNames(count) {
  const rng = createRng(20261229);
  const hoList = [
    "Nguyễn", "Trần", "Lê", "Phạm", "Huỳnh", "Hoàng", "Phan", "Vũ", "Võ",
    "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý", "Trương", "Lâm", "Tăng", "Mã",
  ];
  const demNam = [
    "Văn", "Minh", "Hoàng", "Quốc", "Tuấn", "Hữu", "Đức", "Thanh", "Gia",
    "Anh", "Bảo", "Chí", "Công", "Duy", "Hải", "Khánh", "Nhựt", "Phúc", "Tấn", "Tiến",
  ];
  const tenNam = [
    "An", "Bình", "Cường", "Dũng", "Đạt", "Hải", "Hậu", "Hiếu", "Hùng", "Khang",
    "Khánh", "Khoa", "Kiệt", "Lâm", "Long", "Lộc", "Luân", "Nam", "Nghĩa", "Nhân",
    "Phát", "Phong", "Phú", "Quân", "Quốc", "Sơn", "Tài", "Tâm", "Thái", "Thành",
    "Thịnh", "Toàn", "Trí", "Trung", "Trường", "Tú", "Tùng", "Vinh", "Vũ", "Vương",
  ];
  const demNu = [
    "Thị", "Ngọc", "Thị Kim", "Thị Thanh", "Thị Thu", "Thị Mỹ", "Thị Hồng",
    "Thị Ngọc", "Thị Bảo", "Thị Yến", "Phương", "Thùy", "Khánh", "Minh", "Hoài",
  ];
  const tenNu = [
    "Anh", "Châu", "Chi", "Diệp", "Dung", "Giang", "Hà", "Hạnh", "Hiền", "Hoa",
    "Hương", "Huyền", "Lan", "Linh", "Loan", "Mai", "Mi", "My", "Nga", "Ngân",
    "Ngọc", "Nhi", "Như", "Oanh", "Phương", "Quỳnh", "Tâm", "Thảo", "Thơ", "Thu",
    "Thư", "Trang", "Trâm", "Trân", "Trúc", "Tuyền", "Uyên", "Vân", "Vy", "Yến",
  ];
  const forbidden = new Set([
    "Trần Minh Huy",
    "Đỗ Tấn Huỳnh",
    "Lê Hữu Chiến",
    "Phạm Văn Bé",
    "Nguyễn Thị Trinh",
    "Lê Trần Gia Huy",
    "Nguyễn Văn Thắng",
  ]);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const names = [];
  const used = new Set(forbidden);
  while (names.length < count) {
    const isFemale = rng() < 0.35;
    const fullName = isFemale
      ? `${pick(hoList)} ${pick(demNu)} ${pick(tenNu)}`
      : `${pick(hoList)} ${pick(demNam)} ${pick(tenNam)}`;
    if (!used.has(fullName)) {
      used.add(fullName);
      names.push(fullName);
    }
  }
  return names;
}

const ADDRS = [
  "Phường 1, TP. Bạc Liêu, Cà Mau",
  "Phường 2, TP. Bạc Liêu, Cà Mau",
  "Phường 3, TP. Bạc Liêu, Cà Mau",
  "Phường 5, TP. Bạc Liêu, Cà Mau",
  "Phường 7, TP. Bạc Liêu, Cà Mau",
  "Phường 8, TP. Bạc Liêu, Cà Mau",
  "Phường Nhà Mát, TP. Bạc Liêu, Cà Mau",
  "Phường Hộ Phòng, TX. Giá Rai, Cà Mau",
  "Thị trấn Hòa Bình, H. Hòa Bình, Cà Mau",
  "Thị trấn Châu Hưng, H. Vĩnh Lợi, Cà Mau",
  "Thị trấn Phước Long, H. Phước Long, Cà Mau",
  "Thị trấn Gành Hào, H. Đông Hải, Cà Mau",
];

// 6 khóa từ K-726 đến K-1226
const COURSES_PLAN = [
  {
    code: "K-726",
    month: 7,
    regOpen: "2026-07-01",
    regClose: "2026-07-15",
    startDate: "2026-07-15",
    endDate: "2026-10-15",
    gradDate: "2026-10-01",
    licDate: "2026-10-15",
    classStatus: "COMPLETED",
    intakeStatus: "CLOSED",
    perTeacher: 5,
  },
  {
    code: "K-826",
    month: 8,
    regOpen: "2026-08-01",
    regClose: "2026-08-15",
    startDate: "2026-08-15",
    endDate: "2026-11-15",
    gradDate: "2026-11-01",
    licDate: "2026-11-15",
    classStatus: "COMPLETED",
    intakeStatus: "CLOSED",
    perTeacher: 5,
  },
  {
    code: "K-926",
    month: 9,
    regOpen: "2026-09-01",
    regClose: "2026-09-15",
    startDate: "2026-09-15",
    endDate: "2026-12-15",
    gradDate: "2026-12-01",
    licDate: "2026-12-15",
    classStatus: "COMPLETED",
    intakeStatus: "CLOSED",
    perTeacher: 5,
  },
  {
    code: "K-1026",
    month: 10,
    regOpen: "2026-10-01",
    regClose: "2026-10-15",
    startDate: "2026-10-15",
    endDate: "2027-01-15",
    gradDate: "2026-12-31", // Riêng K-1026 thi tốt nghiệp ngày 31/12/2026
    licDate: "2027-01-15",
    classStatus: "IN_PROGRESS",
    intakeStatus: "CLOSED",
    perTeacher: 5,
  },
  {
    code: "K-1126",
    month: 11,
    regOpen: "2026-11-01",
    regClose: "2026-11-15",
    startDate: "2026-11-15",
    endDate: "2027-02-15",
    gradDate: "2027-02-01",
    licDate: "2027-02-15",
    classStatus: "IN_PROGRESS",
    intakeStatus: "CLOSED",
    perTeacher: 5,
  },
  {
    code: "K-1226",
    month: 12,
    regOpen: "2026-12-01",
    regClose: "2026-12-15",
    startDate: "2026-12-15",
    endDate: "2027-03-15",
    gradDate: "2027-03-01",
    licDate: "2027-03-15",
    classStatus: "IN_PROGRESS",
    intakeStatus: "OPEN",
    perTeacher: 4,
  },
];

// 6 Giáo viên (khớp 1-1 với 6 xe tập lái)
const TEACHERS_PLAN = [
  {
    key: "huynh",
    existingUserId: 47,
    existingTeacherId: 13,
    name: "Đỗ Tấn Huỳnh",
    email: "gv.dotanhuynh@laixeminhhuy.vn",
    licenseClassCode: "B",
    transmission: "MANUAL",
    courseId: 1,
    vehicleId: 2,
    plate: "94A-056.27",
    note: "Phụ trách hạng B số sàn",
  },
  {
    key: "thang",
    existingUserId: null,
    existingTeacherId: null,
    name: "Nguyễn Văn Thắng",
    email: "gv.nguyenvanthang@laixeminhhuy.vn",
    licenseClassCode: "B",
    transmission: "MANUAL",
    courseId: 1,
    vehicleId: 4,
    plate: "94A-025.08",
    note: "Phụ trách hạng B số sàn",
  },
  {
    key: "be",
    existingUserId: 49,
    existingTeacherId: 15,
    name: "Phạm Văn Bé",
    email: "gv.phamvanbe@laixeminhhuy.vn",
    licenseClassCode: "B",
    transmission: "AUTO",
    courseId: 2,
    vehicleId: 1,
    plate: "94A-022.23",
    note: "Phụ trách hạng B tự động",
  },
  {
    key: "huy",
    existingUserId: null,
    existingTeacherId: null,
    name: "Lê Trần Gia Huy",
    email: "gv.letrangiahuy@laixeminhhuy.vn",
    licenseClassCode: "B",
    transmission: "AUTO",
    courseId: 2,
    vehicleId: 5,
    plate: "69A-283.67",
    note: "Phụ trách hạng B tự động",
  },
  {
    key: "chien",
    existingUserId: 48,
    existingTeacherId: 14,
    name: "Lê Hữu Chiến",
    email: "gv.lehuuchien@laixeminhhuy.vn",
    licenseClassCode: "C1",
    transmission: "MANUAL",
    courseId: 3,
    vehicleId: 3,
    plate: "69A-313.75",
    note: "Phụ trách hạng C1 số sàn",
  },
  {
    key: "trinh",
    existingUserId: null,
    existingTeacherId: null,
    name: "Nguyễn Thị Trinh",
    email: "gv.nguyenthitrinh@laixeminhhuy.vn",
    licenseClassCode: "C1",
    transmission: "MANUAL",
    courseId: 3,
    vehicleId: 6,
    plate: "94A-169.19",
    note: "Phụ trách hạng C1 số sàn",
  },
];

const DAT_TARGETS = {
  "B-AUTO": { minKm: 710, fullKm: 720, fullSec: 13 * 3600 },
  "B-MANUAL": { minKm: 810, fullKm: 820, fullSec: 21 * 3600 },
  "C1-MANUAL": { minKm: 825, fullKm: 835, fullSec: 25 * 3600 },
};

async function cleanupOrphanAuthUsers() {
  console.log("1. Đang quét & xóa tài khoản auth.users thừa...");
  const toDelete = [];
  for (let page = 1; page <= 20; page++) {
    const res = await authAdmin(`users?page=${page}&per_page=100`);
    const users = res?.users || [];
    if (users.length === 0) break;
    for (const u of users) {
      if (!PRESERVED_AUTH_IDS.has(u.id)) {
        toDelete.push(u);
      }
    }
    if (users.length < 100) break;
  }
  console.log(`   Tìm thấy ${toDelete.length} auth.users cần xóa.`);
  await mapConcurrent(toDelete, 6, async (u) => {
    await authAdmin(`users/${u.id}`, { method: "DELETE" });
  });
  console.log("   Đã xóa sạch auth.users thừa.");
}

async function setupStaffAndTeachers() {
  console.log("2. Đang chuẩn hóa 1 Admin + 6 Giáo viên...");
  const now = new Date().toISOString();

  // Đảm bảo mật khẩu Admin + 3 GV giữ lại đều là MinhHuy@2026
  const preservedUsers = await rest("nguoi_dung?id=in.(46,47,48,49)&select=id,email,name,role,authId");
  for (const u of preservedUsers) {
    await authAdmin(`users/${u.authId}`, {
      method: "PUT",
      body: JSON.stringify({
        email: u.email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { name: u.name, role: u.role },
        app_metadata: { role: u.role },
      }),
    });
  }

  const resolvedTeachers = [];
  for (const t of TEACHERS_PLAN) {
    if (t.existingUserId) {
      await rest(`ho_so_giao_vien?id=eq.${t.existingTeacherId}`, {
        method: "PATCH",
        body: JSON.stringify({ note: t.note, updatedAt: now }),
      });
      await rest(`nguoi_dung?id=eq.${t.existingUserId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: t.name, isActive: true, updatedAt: now }),
      });
      resolvedTeachers.push({
        ...t,
        userId: t.existingUserId,
        teacherId: t.existingTeacherId,
      });
    } else {
      const authCreated = await authAdmin("users", {
        method: "POST",
        body: JSON.stringify({
          email: t.email,
          password: PASSWORD,
          email_confirm: true,
          user_metadata: { name: t.name, role: "TEACHER" },
          app_metadata: { role: "TEACHER" },
        }),
      });
      const [nd] = await rest("nguoi_dung", {
        method: "POST",
        body: JSON.stringify({
          email: t.email,
          name: t.name,
          role: "TEACHER",
          isActive: true,
          authId: authCreated.id,
          createdAt: now,
          updatedAt: now,
        }),
      });
      const [gv] = await rest("ho_so_giao_vien", {
        method: "POST",
        body: JSON.stringify({
          userId: nd.id,
          note: t.note,
          createdAt: now,
          updatedAt: now,
        }),
      });
      resolvedTeachers.push({
        ...t,
        userId: nd.id,
        teacherId: gv.id,
        authId: authCreated.id,
      });
    }
  }
  console.log(`   Đã sẵn sàng 1 Admin + ${resolvedTeachers.length} Giáo viên.`);
  return resolvedTeachers;
}

async function setupCoursesClassesExams() {
  console.log("3. Đang tạo 6 khóa học (K-726 -> K-1226), 12 đợt khai giảng, 18 lớp & 24 kỳ thi...");
  const now = new Date().toISOString();
  const intakeMap = {}; // `${courseCode}-${licenseClassCode}` -> intake row
  const classMap = {}; // `${courseCode}-${licenseClassCode}-${transmission}` -> class row
  const examMap = {}; // `${courseCode}-${licenseClassCode}-${kind}` -> ky_thi row

  for (const c of COURSES_PLAN) {
    const intakeRows = await restInsertChunked("dot_khai_giang", [
      {
        licenseClassCode: "B",
        startDate: c.startDate,
        capacity: 20,
        status: c.intakeStatus,
        createdAt: now,
        updatedAt: now,
      },
      {
        licenseClassCode: "C1",
        startDate: c.startDate,
        capacity: 10,
        status: c.intakeStatus,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    for (const row of intakeRows) {
      intakeMap[`${c.code}-${row.licenseClassCode}`] = row;
    }

    const classSpecs = [
      { cls: "B", tx: "AUTO", label: "Hạng B Tự động" },
      { cls: "B", tx: "MANUAL", label: "Hạng B Số sàn" },
      { cls: "C1", tx: "MANUAL", label: "Hạng C1 Số sàn" },
    ];
    const lopRows = await restInsertChunked(
      "lop_hoc",
      classSpecs.map((s) => ({
        code: `${c.code}-${s.cls}-${s.tx}`,
        name: `Khóa ${c.code} - ${s.label}`,
        licenseClassCode: s.cls,
        transmission: s.tx,
        intakeId: intakeMap[`${c.code}-${s.cls}`].id,
        regOpenDate: c.regOpen,
        regCloseDate: c.regClose,
        startDate: c.startDate,
        endDate: c.endDate,
        maxSlots: 10,
        status: c.classStatus,
        createdAt: now,
        updatedAt: now,
      })),
    );
    for (const row of lopRows) {
      classMap[row.code] = row;
    }

    const examPayloads = [];
    for (const lic of ["B", "C1"]) {
      const gradDue = new Date(`${c.gradDate}T00:00:00Z`);
      gradDue.setUTCDate(gradDue.getUTCDate() - 5);
      const licDue = new Date(`${c.licDate}T00:00:00Z`);
      licDue.setUTCDate(licDue.getUTCDate() - 5);
      examPayloads.push({
        kind: "GRADUATION",
        licenseClassCode: lic,
        examDate: c.gradDate,
        tuitionDueDate: gradDue.toISOString().slice(0, 10),
        location: EXAM_LOCATION,
        note: `Thi tốt nghiệp Hạng ${lic} — Khóa ${c.code}`,
        createdById: ADMIN_USER_ID,
        classId: null,
        createdAt: now,
        updatedAt: now,
      });
      examPayloads.push({
        kind: "LICENSING",
        licenseClassCode: lic,
        examDate: c.licDate,
        tuitionDueDate: licDue.toISOString().slice(0, 10),
        location: EXAM_LOCATION,
        note: `Thi sát hạch Hạng ${lic} — Khóa ${c.code}`,
        createdById: ADMIN_USER_ID,
        classId: null,
        createdAt: now,
        updatedAt: now,
      });
    }
    const createdExams = await restInsertChunked("ky_thi", examPayloads);
    for (const ex of createdExams) {
      examMap[`${c.code}-${ex.licenseClassCode}-${ex.kind}`] = ex;
    }
  }
  console.log(
    `   Đã tạo ${Object.keys(intakeMap).length} đợt khai giảng, ${Object.keys(classMap).length} lớp học, ${Object.keys(examMap).length} kỳ thi.`,
  );
  return { intakeMap, classMap, examMap };
}

async function seed174Students(teachers, intakeMap, classMap, examMap) {
  console.log("4. Đang tạo 174 học viên (auth + hồ sơ + phân công + học phí + DAT + sa hình + thi thử + kết quả thi)...");
  const now = new Date().toISOString();
  const names = generateUniqueVietnameseNames(174);
  const studentSpecs = [];
  let nameIdx = 0;

  for (const c of COURSES_PLAN) {
    let courseSeq = 0;
    for (const t of teachers) {
      for (let i = 0; i < c.perTeacher; i++) {
        courseSeq++;
        const fullName = names[nameIdx++];
        const courseShort = c.code.replace("-", "").toLowerCase(); // k726 .. k1226
        const seqStr = String(courseSeq).padStart(2, "0");
        const email = `hv.${slugifyVi(fullName)}.${courseShort}.${seqStr}@gmail.com`;
        const regCode = `MH-${c.code}-${seqStr}`;
        const birthYear = 1982 + ((nameIdx * 7) % 24);
        const birthMonth = String(1 + ((nameIdx * 3) % 12)).padStart(2, "0");
        const birthDay = String(1 + ((nameIdx * 5) % 27)).padStart(2, "0");
        const phone = `09${String(10000000 + nameIdx * 4127).slice(0, 8)}`;
        const cccd = `095${String(birthYear).slice(2)}${String(1000000 + nameIdx * 7919).slice(0, 7)}`;

        // Xác định kịch bản học tập
        let scenario = "COMPLETED";
        if (c.code === "K-1026") {
          scenario = i < 4 ? "K10_READY" : "K10_MISSING";
        } else if (c.code === "K-1126") {
          scenario = "K11_MID";
        } else if (c.code === "K-1226") {
          if (t.key === "huynh") {
            scenario = ["DEMO_HV1_READY", "DEMO_HV2_NOT_READY", "DEMO_HV3_STUDYING", "DEMO_HV4_LOCKED"][i];
          } else if ((t.key === "be" || t.key === "chien") && i === 0) {
            scenario = "K12_EXTRA_READY";
          } else {
            scenario = "K12_EARLY";
          }
        }

        const enrollDay = String(2 + ((courseSeq - 1) % 12)).padStart(2, "0");
        const enrollDateIso = `${c.startDate.slice(0, 8)}${enrollDay}T03:00:00.000Z`;

        studentSpecs.push({
          idx: nameIdx,
          course: c,
          teacher: t,
          slotIndex: i,
          courseSeq,
          fullName,
          email,
          regCode,
          birthDate: `${birthYear}-${birthMonth}-${birthDay}`,
          phone,
          cccd,
          address: ADDRS[nameIdx % ADDRS.length],
          enrollDateIso,
          scenario,
          classObj: classMap[`${c.code}-${t.licenseClassCode}-${t.transmission}`],
          intakeObj: intakeMap[`${c.code}-${t.licenseClassCode}`],
        });
      }
    }
  }

  // 4.1 Tạo 174 auth.users song song có kiểm soát tốc độ (concurrency = 6)
  console.log("   4.1 Tạo 174 tài khoản Supabase Auth (mật khẩu MinhHuy@2026)...");
  const authIds = await mapConcurrent(studentSpecs, 6, async (s, i) => {
    const created = await authAdmin("users", {
      method: "POST",
      body: JSON.stringify({
        email: s.email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { name: s.fullName, role: "STUDENT" },
        app_metadata: { role: "STUDENT" },
      }),
    });
    if ((i + 1) % 30 === 0 || i === studentSpecs.length - 1) {
      console.log(`       Auth: ${i + 1}/${studentSpecs.length}`);
    }
    return created.id;
  });
  studentSpecs.forEach((s, i) => {
    s.authId = authIds[i];
  });

  // 4.2 Bulk insert nguoi_dung (view profiles tự đồng bộ), ho_so_hoc_vien, ho_so_dang_ky
  console.log("   4.2 Nạp nguoi_dung, ho_so_hoc_vien, ho_so_dang_ky...");
  const ndRows = await restInsertChunked(
    "nguoi_dung",
    studentSpecs.map((s) => ({
      email: s.email,
      name: s.fullName,
      role: "STUDENT",
      isActive: true,
      authId: s.authId,
      createdAt: s.enrollDateIso,
      updatedAt: now,
    })),
  );
  const ndByEmail = new Map(ndRows.map((r) => [r.email.toLowerCase(), r]));
  studentSpecs.forEach((s) => {
    s.userId = ndByEmail.get(s.email.toLowerCase()).id;
  });

  const hvRows = await restInsertChunked(
    "ho_so_hoc_vien",
    studentSpecs.map((s) => ({
      userId: s.userId,
      note:
        s.scenario === "DEMO_HV1_READY"
          ? "Đủ 4/4 điều kiện dự thi"
          : s.scenario === "DEMO_HV2_NOT_READY"
            ? "Thiếu giờ chạy đêm và số bộ đề lý thuyết"
            : s.scenario === "DEMO_HV3_STUDYING"
              ? "Đang học bình thường"
              : s.scenario === "DEMO_HV4_LOCKED"
                ? "Chưa đóng học phí (khóa chức năng học viên)"
                : `Học viên khóa ${s.course.code}`,
      createdAt: s.enrollDateIso,
      updatedAt: now,
    })),
  );
  const hvByUid = new Map(hvRows.map((r) => [r.userId, r]));
  studentSpecs.forEach((s) => {
    s.studentProfileId = hvByUid.get(s.userId).id;
  });

  const regRows = await restInsertChunked(
    "ho_so_dang_ky",
    studentSpecs.map((s) => ({
      code: s.regCode,
      fullName: s.fullName,
      birthDate: s.birthDate,
      phone: s.phone,
      email: s.email,
      nationalId: encryptCccd(s.cccd),
      nationalIdHash: hashCccd(s.cccd),
      address: s.address,
      consentAt: s.enrollDateIso,
      courseId: s.teacher.courseId,
      intakeId: s.intakeObj.id,
      status: "APPROVED",
      feeSchedule: [2000],
      leadSource: "WEB",
      createdAt: s.enrollDateIso,
      updatedAt: now,
    })),
  );
  const regByCode = new Map(regRows.map((r) => [r.code, r]));
  studentSpecs.forEach((s) => {
    s.registrationId = regByCode.get(s.regCode).id;
  });

  // 4.3 Giấy tờ học viên (3 loại đều VERIFIED) + ghi_danh + phan_cong_giao_vien + thanh toán 2.000đ
  console.log("   4.3 Nạp giấy tờ, ghi danh, phân công giáo viên & giao dịch học phí 2.000đ...");
  const docRows = [];
  for (const s of studentSpecs) {
    for (const docType of ["HEALTH_CERT", "PHOTO_3X4", "NATIONAL_ID_COPY"]) {
      docRows.push({
        registrationId: s.registrationId,
        type: docType,
        status: "VERIFIED",
        verifiedById: ADMIN_USER_ID,
        verifiedAt: s.enrollDateIso,
        createdAt: s.enrollDateIso,
        updatedAt: now,
      });
    }
  }
  await restInsertChunked("giay_to_hoc_vien", docRows, 300, false);

  const gdRows = await restInsertChunked(
    "ghi_danh",
    studentSpecs.map((s) => ({
      studentId: s.studentProfileId,
      registrationId: s.registrationId,
      classId: s.classObj.id,
      status: s.course.classStatus === "COMPLETED" ? "LICENSED" : "STUDYING",
      enrolledAt: s.enrollDateIso,
      endedAt: s.course.classStatus === "COMPLETED" ? `${s.course.endDate}T10:00:00.000Z` : null,
      createdAt: s.enrollDateIso,
      updatedAt: now,
    })),
  );
  const gdByRegId = new Map(gdRows.map((r) => [r.registrationId, r]));
  studentSpecs.forEach((s) => {
    s.enrollmentId = gdByRegId.get(s.registrationId).id;
  });

  await restInsertChunked(
    "phan_cong_giao_vien",
    studentSpecs.map((s) => ({
      enrollmentId: s.enrollmentId,
      teacherId: s.teacher.teacherId,
      assignedById: ADMIN_USER_ID,
      startedAt: s.enrollDateIso,
      endedAt: null,
      reason: `Phân công khóa ${s.course.code} (${s.classObj.code})`,
      createdAt: s.enrollDateIso,
      updatedAt: now,
    })),
    200,
    false,
  );

  // Thanh toán 2.000đ (trừ HV Demo 4 bị khóa chức năng học viên)
  const paymentRows = [];
  let orderBase = 26120001;
  for (const s of studentSpecs) {
    if (s.scenario === "DEMO_HV4_LOCKED") continue;
    paymentRows.push({
      registrationId: s.registrationId,
      installment: 1,
      orderCode: orderBase++,
      amount: 2000,
      channel: s.idx % 2 === 0 ? "PAYOS" : "CASH",
      status: "PAID",
      transactionRef: `MH-HP-${s.regCode}`,
      paidAt: s.enrollDateIso,
      recordedById: ADMIN_USER_ID,
      createdAt: s.enrollDateIso,
      updatedAt: now,
    });
  }
  await restInsertChunked("giao_dich_thanh_toan", paymentRows, 200, false);

  // 4.4 DAT (phien_nhap_dat -> du_lieu_dat_tho -> phien_chay_dat)
  console.log("   4.4 Nạp dữ liệu chạy DAT đã xác minh...");
  const [importJob] = await rest("phien_nhap_dat", {
    method: "POST",
    body: JSON.stringify({
      source: "FILE",
      fileName: "tong-hop-dat-minh-huy-k726-k1226.xlsx",
      status: "COMPLETED",
      totalRows: 0,
      importedRows: 0,
      duplicateRows: 0,
      errorRows: 0,
      createdById: ADMIN_USER_ID,
      finishedAt: now,
      createdAt: now,
      updatedAt: now,
    }),
  });

  const datPlan = [];
  for (const s of studentSpecs) {
    if (s.scenario === "DEMO_HV4_LOCKED") continue;
    const key = `${s.teacher.licenseClassCode}-${s.teacher.transmission}`;
    const target = DAT_TARGETS[key];

    let totalKm = target.fullKm;
    let totalSec = target.fullSec;
    let nightSec = 9000; // 2.5 giờ đêm
    let baseDate = s.course.startDate; // YYYY-MM-DD

    if (s.scenario === "COMPLETED" || s.scenario === "K10_READY" || s.scenario === "K12_EXTRA_READY") {
      totalKm = target.fullKm;
      totalSec = target.fullSec;
      nightSec = 9000;
    } else if (s.scenario === "K10_MISSING") {
      totalKm = target.minKm;
      totalSec = target.fullSec;
      nightSec = 3600; // 1h đêm (thiếu)
    } else if (s.scenario === "K11_MID") {
      totalKm = Math.round(target.minKm * 0.65);
      totalSec = Math.round(target.fullSec * 0.65);
      nightSec = 5400; // 1.5h đêm
    } else if (s.scenario === "DEMO_HV1_READY") {
      totalKm = 810;
      totalSec = 20 * 3600;
      nightSec = 9000; // 2.5h đêm
    } else if (s.scenario === "DEMO_HV2_NOT_READY") {
      totalKm = 810;
      totalSec = 20 * 3600;
      nightSec = 3600; // 1.0h đêm (thiếu)
    } else if (s.scenario === "DEMO_HV3_STUDYING") {
      totalKm = 540;
      totalSec = 14 * 3600;
      nightSec = 9000; // 2.5h đêm
    } else {
      // K12_EARLY
      totalKm = Math.round(target.minKm * 0.35);
      totalSec = Math.round(target.fullSec * 0.35);
      nightSec = 3600;
    }

    // Chia thành 2 phiên DAT sạch (1 phiên ban ngày + 1 phiên chiều/tối có giờ chạy đêm)
    const d1 = new Date(`${baseDate}T00:00:00Z`);
    d1.setUTCDate(d1.getUTCDate() + 2 + (s.slotIndex % 3));
    const d1Ymd = d1.toISOString().slice(0, 10);
    const d2 = new Date(`${baseDate}T00:00:00Z`);
    d2.setUTCDate(d2.getUTCDate() + 6 + (s.slotIndex % 4));
    const d2Ymd = d2.toISOString().slice(0, 10);

    const dayKm = Math.round(totalKm * 0.6);
    const nightKm = totalKm - dayKm;
    const daySec = totalSec - nightSec;

    datPlan.push({
      s,
      part: 1,
      startedAt: vnToUtc(d1Ymd, "08:00"),
      endedAt: vnToUtc(d1Ymd, "11:00"),
      distanceMeters: dayKm * 1000,
      durationSeconds: Math.max(3600, daySec),
      nightSeconds: 0,
    });
    datPlan.push({
      s,
      part: 2,
      startedAt: vnToUtc(d2Ymd, "18:00"),
      endedAt: vnToUtc(d2Ymd, "21:00"),
      distanceMeters: nightKm * 1000,
      durationSeconds: Math.max(3600, nightSec),
      nightSeconds: nightSec,
    });
  }

  const rawRows = await restInsertChunked(
    "du_lieu_dat_tho",
    datPlan.map((d, i) => ({
      importJobId: importJob.id,
      externalRef: `DAT-${d.s.regCode}-P${d.part}`,
      dedupKey: `MINHHUY-${d.s.regCode}-P${d.part}-${i + 1}`,
      payload: {
        studentCode: d.s.regCode,
        plate: d.s.teacher.plate,
        km: d.distanceMeters / 1000,
        nightHours: d.nightSeconds / 3600,
      },
      createdAt: now,
    })),
    200,
    true,
  );

  await restInsertChunked(
    "phien_chay_dat",
    datPlan.map((d, i) => ({
      rawRecordId: rawRows[i].id,
      source: "FILE",
      enrollmentId: d.s.enrollmentId,
      teacherId: d.s.teacher.teacherId,
      vehicleId: d.s.teacher.vehicleId,
      startedAt: d.startedAt,
      endedAt: d.endedAt,
      distanceMeters: d.distanceMeters,
      durationSeconds: d.durationSeconds,
      nightSeconds: d.nightSeconds,
      verification: "VERIFIED",
      verifiedById: ADMIN_USER_ID,
      verifiedAt: now,
      createdAt: now,
      updatedAt: now,
    })),
    200,
    false,
  );

  await rest(`phien_nhap_dat?id=eq.${importJob.id}`, {
    method: "PATCH",
    body: JSON.stringify({
      totalRows: rawRows.length,
      importedRows: rawRows.length,
      updatedAt: now,
    }),
  });

  // 4.5 Sa hình (lich_thuc_hanh + buoi_thuc_hanh PRESENT)
  console.log("   4.5 Nạp lịch & biên bản tập sa hình...");
  const shPlan = [];
  for (const s of studentSpecs) {
    if (s.scenario === "DEMO_HV4_LOCKED") continue;
    let hours = 2;
    if (s.scenario === "K11_MID" || s.scenario === "DEMO_HV3_STUDYING") hours = 1;
    else if (s.scenario === "K12_EARLY") hours = s.slotIndex % 2 === 0 ? 1 : 0;
    if (hours === 0) continue;

    // Đặt ngày tập sa hình trong quá khứ (trước tuần demo 28/12) để không đụng lưới tuần demo
    const shDate = new Date(`${s.course.startDate}T00:00:00Z`);
    shDate.setUTCDate(shDate.getUTCDate() + 4 + (s.slotIndex % 5));
    const shYmd = shDate.toISOString().slice(0, 10);
    const startH = 7 + (s.slotIndex % 3);
    const startHhmm = `${String(startH).padStart(2, "0")}:00`;
    const endHhmm = `${String(startH + hours).padStart(2, "0")}:00`;
    shPlan.push({
      s,
      startedAt: vnToUtc(shYmd, startHhmm),
      endedAt: vnToUtc(shYmd, endHhmm),
      content: `Tập sa hình 11 bài thi sát hạch Hạng ${s.teacher.licenseClassCode}`,
    });
  }

  const shSchedules = await restInsertChunked(
    "lich_thuc_hanh",
    shPlan.map((x) => ({
      enrollmentId: x.s.enrollmentId,
      teacherId: x.s.teacher.teacherId,
      vehicleId: x.s.teacher.vehicleId,
      startsAt: x.startedAt,
      endsAt: x.endedAt,
      content: x.content,
      status: "CONFIRMED",
      confirmedAt: x.startedAt,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    })),
    200,
    true,
  );

  await restInsertChunked(
    "buoi_thuc_hanh",
    shPlan.map((x, i) => ({
      scheduleId: shSchedules[i].id,
      vehicleId: x.s.teacher.vehicleId,
      attendance: "PRESENT",
      startedAt: x.startedAt,
      endedAt: x.endedAt,
      content: x.content,
      comment: "Hoàn thành tốt các bài tập sân sa hình.",
      visibleToStudent: true,
      recordedById: x.s.teacher.userId,
      createdAt: now,
      updatedAt: now,
    })),
    200,
    false,
  );

  // 4.6 Lượt thi thử 20 bộ đề (luot_thi_thu)
  console.log("   4.6 Nạp lượt thi thử bộ đề lý thuyết...");
  const attemptRows = [];
  for (const s of studentSpecs) {
    if (s.scenario === "DEMO_HV4_LOCKED") continue;
    const isC1 = s.teacher.licenseClassCode === "C1";
    const examConfigId = isC1 ? 2 : 1;
    const paperOffset = isC1 ? 20 : 0; // B: 1..20, C1: 21..40
    const passScore = isC1 ? 34 : 29;

    let passedCount = 20;
    if (s.scenario === "COMPLETED" || s.scenario === "K10_READY" || s.scenario === "DEMO_HV1_READY" || s.scenario === "K12_EXTRA_READY") {
      passedCount = 20;
    } else if (s.scenario === "K10_MISSING" || s.scenario === "DEMO_HV2_NOT_READY") {
      passedCount = 12;
    } else if (s.scenario === "K11_MID") {
      passedCount = 10 + (s.slotIndex % 5);
    } else if (s.scenario === "DEMO_HV3_STUDYING") {
      passedCount = 8;
    } else {
      passedCount = 4 + (s.slotIndex % 4);
    }

    const baseTs = new Date(`${s.course.startDate}T02:00:00Z`).getTime() + 86400_000;
    for (let p = 1; p <= passedCount; p++) {
      const startMs = baseTs + p * 3600_000;
      attemptRows.push({
        enrollmentId: s.enrollmentId,
        examConfigId,
        paperId: paperOffset + p,
        startedAt: new Date(startMs).toISOString(),
        submittedAt: new Date(startMs + 16 * 60_000).toISOString(),
        correctCount: passScore,
        failedCritical: false,
        passed: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  await restInsertChunked("luot_thi_thu", attemptRows, 400, false);

  // 4.7 Kết quả thi TN & SH cho 3 khóa đã kết thúc (K-726, K-826, K-926)
  console.log("   4.7 Nạp đăng ký & kết quả thi (PASSED) cho 90 HV khóa đã kết thúc...");
  const examRegRows = [];
  for (const s of studentSpecs) {
    if (s.course.classStatus !== "COMPLETED") continue;
    const gradExam = examMap[`${s.course.code}-${s.teacher.licenseClassCode}-GRADUATION`];
    const licExam = examMap[`${s.course.code}-${s.teacher.licenseClassCode}-LICENSING`];
    for (const ex of [gradExam, licExam]) {
      examRegRows.push({
        sessionId: ex.id,
        enrollmentId: s.enrollmentId,
        teacherReadinessConfirmed: true,
        teacherComment: "Đủ 4/4 điều kiện, tay lái vững.",
        teacherConfirmedById: s.teacher.userId,
        teacherConfirmedAt: `${s.course.endDate}T01:00:00.000Z`,
        status: "APPROVED",
        eligibilitySnapshot: { datKmOk: true, nightOk: true, saHinhOk: true, theoryOk: true },
        approvedById: ADMIN_USER_ID,
        approvedAt: `${s.course.endDate}T02:00:00.000Z`,
        attended: true,
        theoryResult: "PASSED",
        saHinhResult: "PASSED",
        result: "PASSED",
        resultNote: ex.kind === "GRADUATION" ? "Đạt kỳ thi tốt nghiệp" : "Đạt kỳ thi sát hạch — Đã cấp GPLX",
        resultRecordedById: ADMIN_USER_ID,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  await restInsertChunked("dang_ky_du_thi", examRegRows, 200, false);

  console.log(`   Hoàn tất 174 học viên (${attemptRows.length} lượt thi thử, ${datPlan.length} phiên DAT, ${examRegRows.length} kết quả thi).`);
  return studentSpecs;
}

async function seedDemoWeekSchedules(teachers, classMap, studentSpecs) {
  console.log("5. Đang tạo lịch tuần demo (28/12/2026 – 03/01/2027), 3 phòng Online 101/102/103 & 3 đơn đăng ký lịch dạy...");
  const now = new Date().toISOString();

  // 5.1 Khung giờ rảnh cho 6 GV từ 28/12/2026 -> 03/01/2027
  const weekDays = [
    "2026-12-28",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
  ];
  const availRows = [];
  for (const t of teachers) {
    for (const d of weekDays) {
      availRows.push({
        teacherId: t.teacherId,
        type: "AVAILABLE",
        startsAt: vnToUtc(d, "07:30"),
        endsAt: vnToUtc(d, "21:30"),
        note: "Khung giờ sẵn sàng giảng dạy",
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  await restInsertChunked("lich_ranh_giao_vien", availRows, 200, false);

  const byKey = new Map(teachers.map((t) => [t.key, t]));
  const huynh = byKey.get("huynh");
  const thang = byKey.get("thang");
  const be = byKey.get("be");
  const huy = byKey.get("huy");
  const chien = byKey.get("chien");
  const trinh = byKey.get("trinh");

  const hv1 = studentSpecs.find((s) => s.scenario === "DEMO_HV1_READY");
  const hv2 = studentSpecs.find((s) => s.scenario === "DEMO_HV2_NOT_READY");
  const hv3 = studentSpecs.find((s) => s.scenario === "DEMO_HV3_STUDYING");
  const otherByTeacher = (tKey) =>
    studentSpecs.find((s) => s.course.code === "K-1226" && s.teacher.key === tKey);

  // 5.2 Lịch Lý thuyết Online (100% 3 phòng 101/102/103 với 3 link khác nhau, KHÔNG TRÙNG giờ/phòng/GV/lớp)
  const theoryRows = [
    // GV Đỗ Tấn Huỳnh (K-1226-B-MANUAL & K-1026-B-MANUAL)
    {
      classId: classMap["K-1226-B-MANUAL"].id,
      teacherId: huynh.teacherId,
      startsAt: vnToUtc("2026-12-28", "18:30"),
      endsAt: vnToUtc("2026-12-28", "20:30"),
      room: ONLINE_ROOMS[101].name,
      meetingUrl: ONLINE_ROOMS[101].url,
      content: "Luật giao thông đường bộ & hệ thống biển báo (Online 101)",
      status: "SCHEDULED",
      createdById: ADMIN_USER_ID,
      createdAt: now,
      updatedAt: now,
    },
    {
      classId: classMap["K-1226-B-MANUAL"].id,
      teacherId: huynh.teacherId,
      startsAt: vnToUtc("2026-12-30", "18:30"),
      endsAt: vnToUtc("2026-12-30", "20:30"),
      room: ONLINE_ROOMS[101].name,
      meetingUrl: ONLINE_ROOMS[101].url,
      content: "Giải sa hình & 60 câu điểm liệt Hạng B (Online 101)",
      status: "SCHEDULED",
      createdById: ADMIN_USER_ID,
      createdAt: now,
      updatedAt: now,
    },
    {
      classId: classMap["K-1026-B-MANUAL"].id,
      teacherId: huynh.teacherId,
      startsAt: vnToUtc("2027-01-02", "18:30"),
      endsAt: vnToUtc("2027-01-02", "20:30"),
      room: ONLINE_ROOMS[102].name,
      meetingUrl: ONLINE_ROOMS[102].url,
      content: "Tổng ôn lý thuyết chuẩn bị sát hạch K-1026 (Online 102)",
      status: "SCHEDULED",
      createdById: ADMIN_USER_ID,
      createdAt: now,
      updatedAt: now,
    },
    // GV Phạm Văn Bé (B-AUTO) — Phòng Online 102
    {
      classId: classMap["K-1226-B-AUTO"].id,
      teacherId: be.teacherId,
      startsAt: vnToUtc("2026-12-28", "18:30"),
      endsAt: vnToUtc("2026-12-28", "20:30"),
      room: ONLINE_ROOMS[102].name,
      meetingUrl: ONLINE_ROOMS[102].url,
      content: "Kỹ thuật lái xe số tự động & quy tắc nhường đường (Online 102)",
      status: "SCHEDULED",
      createdById: ADMIN_USER_ID,
      createdAt: now,
      updatedAt: now,
    },
    // GV Lê Hữu Chiến (C1-MANUAL) — Phòng Online 103
    {
      classId: classMap["K-1226-C1-MANUAL"].id,
      teacherId: chien.teacherId,
      startsAt: vnToUtc("2026-12-28", "18:30"),
      endsAt: vnToUtc("2026-12-28", "20:30"),
      room: ONLINE_ROOMS[103].name,
      meetingUrl: ONLINE_ROOMS[103].url,
      content: "Quy định tải trọng & nghiệp vụ vận tải Hạng C1 (Online 103)",
      status: "SCHEDULED",
      createdById: ADMIN_USER_ID,
      createdAt: now,
      updatedAt: now,
    },
    // GV Nguyễn Văn Thắng — Phòng Online 102 (Thứ 4 tối)
    {
      classId: classMap["K-1126-B-MANUAL"].id,
      teacherId: thang.teacherId,
      startsAt: vnToUtc("2026-12-30", "18:30"),
      endsAt: vnToUtc("2026-12-30", "20:30"),
      room: ONLINE_ROOMS[102].name,
      meetingUrl: ONLINE_ROOMS[102].url,
      content: "Ôn tập tốc độ & khoảng cách an toàn K-1126 (Online 102)",
      status: "SCHEDULED",
      createdById: ADMIN_USER_ID,
      createdAt: now,
      updatedAt: now,
    },
    // GV Lê Trần Gia Huy — Phòng Online 103 (Thứ 4 tối)
    {
      classId: classMap["K-1126-B-AUTO"].id,
      teacherId: huy.teacherId,
      startsAt: vnToUtc("2026-12-30", "18:30"),
      endsAt: vnToUtc("2026-12-30", "20:30"),
      room: ONLINE_ROOMS[103].name,
      meetingUrl: ONLINE_ROOMS[103].url,
      content: "Xử lý tình huống giao thông đô thị B tự động (Online 103)",
      status: "SCHEDULED",
      createdById: ADMIN_USER_ID,
      createdAt: now,
      updatedAt: now,
    },
    // GV Nguyễn Thị Trinh — Phòng Online 103 (Thứ 6 tối)
    {
      classId: classMap["K-1126-C1-MANUAL"].id,
      teacherId: trinh.teacherId,
      startsAt: vnToUtc("2027-01-01", "18:30"),
      endsAt: vnToUtc("2027-01-01", "20:30"),
      room: ONLINE_ROOMS[103].name,
      meetingUrl: ONLINE_ROOMS[103].url,
      content: "Ôn tập câu hỏi điểm liệt & sa hình C1 (Online 103)",
      status: "SCHEDULED",
      createdById: ADMIN_USER_ID,
      createdAt: now,
      updatedAt: now,
    },
  ];
  await restInsertChunked("lich_ly_thuyet", theoryRows, 50, false);

  // 5.3 Lịch Thực hành / Sa hình / DAT tuần demo (CHỪA TRỐNG Thứ 3 29/12 13:30-16:30 cho đơn PENDING của HV3 & GV Huỳnh + cả 2 xe B-MANUAL!)
  const practiceRows = [
    // GV Đỗ Tấn Huỳnh (xe 94A-056.27, id=2)
    {
      enrollmentId: hv3.enrollmentId,
      teacherId: huynh.teacherId,
      vehicleId: huynh.vehicleId,
      startsAt: vnToUtc("2026-12-28", "08:00"),
      endsAt: vnToUtc("2026-12-28", "11:00"),
      content: "Chạy DAT đường trường Quốc lộ 1A",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: hv1.enrollmentId,
      teacherId: huynh.teacherId,
      vehicleId: huynh.vehicleId,
      startsAt: vnToUtc("2026-12-28", "13:30"),
      endsAt: vnToUtc("2026-12-28", "16:30"),
      content: "Tập sa hình tổng ôn 11 bài sát hạch",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: hv2.enrollmentId,
      teacherId: huynh.teacherId,
      vehicleId: huynh.vehicleId,
      startsAt: vnToUtc("2026-12-29", "08:00"),
      endsAt: vnToUtc("2026-12-29", "11:00"),
      content: "Thực hành lái xe ghép dọc & ghép ngang",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: hv2.enrollmentId,
      teacherId: huynh.teacherId,
      vehicleId: huynh.vehicleId,
      startsAt: vnToUtc("2026-12-29", "18:30"),
      endsAt: vnToUtc("2026-12-29", "21:00"),
      content: "Chạy DAT ban đêm bổ sung đủ 2 giờ đêm",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: hv3.enrollmentId,
      teacherId: huynh.teacherId,
      vehicleId: huynh.vehicleId,
      startsAt: vnToUtc("2026-12-30", "08:00"),
      endsAt: vnToUtc("2026-12-30", "11:00"),
      content: "Tập sa hình liên hoàn đề-pa lên dốc",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    // Index 5: Buổi Thứ 4 chiều (30/12 13:30-16:30) dùng làm lịch gắn với đơn APPROVED mẫu (xe 94A-025.08, id=4)
    {
      enrollmentId: hv1.enrollmentId,
      teacherId: huynh.teacherId,
      vehicleId: 4,
      startsAt: vnToUtc("2026-12-30", "13:30"),
      endsAt: vnToUtc("2026-12-30", "16:30"),
      content: "Tập sa hình nâng cao trước kỳ thi sát hạch",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: hv3.enrollmentId,
      teacherId: huynh.teacherId,
      vehicleId: huynh.vehicleId,
      startsAt: vnToUtc("2026-12-31", "18:30"),
      endsAt: vnToUtc("2026-12-31", "21:00"),
      content: "Chạy DAT ban đêm tuyến TP. Bạc Liêu – Giá Rai",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: hv1.enrollmentId,
      teacherId: huynh.teacherId,
      vehicleId: huynh.vehicleId,
      startsAt: vnToUtc("2027-01-02", "08:00"),
      endsAt: vnToUtc("2027-01-02", "11:00"),
      content: "Thực hành kiểm tra kỹ năng tổng hợp",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: hv2.enrollmentId,
      teacherId: huynh.teacherId,
      vehicleId: huynh.vehicleId,
      startsAt: vnToUtc("2027-01-03", "08:00"),
      endsAt: vnToUtc("2027-01-03", "11:00"),
      content: "Tập sa hình & xử lý tình huống khẩn cấp",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    // Lịch nền cho 5 GV còn lại (mỗi GV dùng đúng xe của mình, không trùng Thứ 3 chiều)
    {
      enrollmentId: otherByTeacher("thang").enrollmentId,
      teacherId: thang.teacherId,
      vehicleId: thang.vehicleId,
      startsAt: vnToUtc("2026-12-28", "08:00"),
      endsAt: vnToUtc("2026-12-28", "11:00"),
      content: "Chạy DAT đường trường Hạng B số sàn",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: otherByTeacher("be").enrollmentId,
      teacherId: be.teacherId,
      vehicleId: be.vehicleId,
      startsAt: vnToUtc("2026-12-29", "08:00"),
      endsAt: vnToUtc("2026-12-29", "11:00"),
      content: "Tập sa hình Hạng B số tự động",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: otherByTeacher("huy").enrollmentId,
      teacherId: huy.teacherId,
      vehicleId: huy.vehicleId,
      startsAt: vnToUtc("2026-12-30", "08:00"),
      endsAt: vnToUtc("2026-12-30", "11:00"),
      content: "Chạy DAT đường trường Hạng B tự động",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: otherByTeacher("chien").enrollmentId,
      teacherId: chien.teacherId,
      vehicleId: chien.vehicleId,
      startsAt: vnToUtc("2026-12-29", "08:00"),
      endsAt: vnToUtc("2026-12-29", "11:00"),
      content: "Chạy DAT đường trường Hạng C1",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      enrollmentId: otherByTeacher("trinh").enrollmentId,
      teacherId: trinh.teacherId,
      vehicleId: trinh.vehicleId,
      startsAt: vnToUtc("2026-12-30", "13:30"),
      endsAt: vnToUtc("2026-12-30", "16:30"),
      content: "Tập sa hình xe tải Hạng C1",
      status: "CONFIRMED",
      confirmedAt: now,
      createdById: ADMIN_USER_ID,
      is_night_session: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
  const createdPractice = await restInsertChunked("lich_thuc_hanh", practiceRows, 50, true);
  const approvedPracticeScheduleId = createdPractice[5].id;

  // 5.4 Tạo 3 đơn mẫu trong teaching_schedule_requests (APPROVED, PENDING, REJECTED)
  await restInsertChunked(
    "teaching_schedule_requests",
    [
      {
        teacherId: huynh.teacherId,
        sessionType: "SA_HINH",
        enrollmentId: hv1.enrollmentId,
        startsAt: vnToUtc("2026-12-30", "13:30"),
        endsAt: vnToUtc("2026-12-30", "16:30"),
        requestedVehicleId: 4,
        approvedVehicleId: 4,
        teacherNote: "Tập sa hình nâng cao trước kỳ thi sát hạch",
        status: "APPROVED",
        reviewedById: ADMIN_USER_ID,
        reviewedAt: now,
        reviewNote: "Đã duyệt và gán xe 94A-025.08",
        createdPracticeScheduleId: approvedPracticeScheduleId,
        is_night_session: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        teacherId: huynh.teacherId,
        sessionType: "PRACTICE",
        enrollmentId: hv3.enrollmentId,
        startsAt: vnToUtc("2026-12-29", "13:30"),
        endsAt: vnToUtc("2026-12-29", "16:30"),
        requestedVehicleId: 2,
        approvedVehicleId: null,
        teacherNote: "Rèn tay lái đường đô thị & vào cua cho học viên K-1226",
        status: "PENDING",
        reviewedById: null,
        reviewedAt: null,
        reviewNote: null,
        createdPracticeScheduleId: null,
        is_night_session: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        teacherId: huynh.teacherId,
        sessionType: "DAT",
        enrollmentId: hv2.enrollmentId,
        startsAt: vnToUtc("2026-12-31", "08:00"),
        endsAt: vnToUtc("2026-12-31", "11:00"),
        requestedVehicleId: 2,
        approvedVehicleId: null,
        teacherNote: "Đăng ký bổ sung buổi chạy DAT buổi sáng",
        status: "REJECTED",
        reviewedById: ADMIN_USER_ID,
        reviewedAt: now,
        reviewNote: "Hết xe tập lái khung giờ này",
        createdPracticeScheduleId: null,
        is_night_session: false,
        createdAt: now,
        updatedAt: now,
      },
    ],
    10,
    false,
  );
  console.log("   Đã tạo xong lịch tuần demo & 3 đơn đăng ký lịch dạy mẫu.");
}

async function smokeTestLogins(teachers, demoStudents) {
  console.log("6. Đang smoke-test đăng nhập thật (signInWithPassword)...");
  const accounts = [
    { label: "ADMIN", email: "admin@laixeminhhuy.vn" },
    ...teachers.map((t) => ({ label: `GV ${t.name}`, email: t.email })),
    ...demoStudents.map((s) => ({ label: s.scenario, email: s.email })),
  ];
  for (const a of accounts) {
    const res = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: a.email, password: PASSWORD }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Đăng nhập thất bại cho ${a.label} (${a.email}): ${res.status} ${txt}`);
    }
    console.log(`   [OK] ${a.label.padEnd(22)} | ${a.email}`);
  }
}

function writeDemoAccountFile(teachers, studentSpecs) {
  const hv1 = studentSpecs.find((s) => s.scenario === "DEMO_HV1_READY");
  const hv2 = studentSpecs.find((s) => s.scenario === "DEMO_HV2_NOT_READY");
  const hv3 = studentSpecs.find((s) => s.scenario === "DEMO_HV3_STUDYING");
  const hv4 = studentSpecs.find((s) => s.scenario === "DEMO_HV4_LOCKED");
  const extraReady = studentSpecs.filter((s) => s.scenario === "K12_EXTRA_READY");

  const lines = [
    "DANH SÁCH TÀI KHOẢN DEMO MỚI — TRUNG TÂM ĐÀO TẠO LÁI XE Ô TÔ MINH HUY",
    `Mật khẩu chung toàn hệ thống: ${PASSWORD}`,
    "Mức học phí hiện tại: 2.000đ (đóng 1 đợt duy nhất — chưa đóng sẽ khóa chức năng học viên)",
    "==========================================================================================================",
    "",
    "1. QUẢN TRỊ VIÊN DUY NHẤT (1 ADMIN)",
    "----------------------------------------------------------------------------------------------------------",
    "  - Trần Minh Huy          | admin@laixeminhhuy.vn           | Toàn quyền quản trị (174 HV, 6 GV, 6 khóa)",
    "",
    "2. DANH SÁCH 6 GIÁO VIÊN (CHIA ĐỀU 29 HV/GV: 5 HV/KHÓA K-726..K-1126, 4 HV KHÓA K-1226)",
    "----------------------------------------------------------------------------------------------------------",
    ...teachers.map(
      (t, i) =>
        `  ${i + 1}. ${t.name.padEnd(22)} | ${t.email.padEnd(34)} | ${t.licenseClassCode} (${t.transmission === "AUTO" ? "Tự động" : "Số sàn"}) | Xe ${t.plate}`,
    ),
    "",
    "3. BỘ 4 TÀI KHOẢN HỌC VIÊN DEMO TAY — KHÓA K-1226 (LỚP K-1226-B-MANUAL, GV ĐỖ TẤN HUỲNH)",
    "----------------------------------------------------------------------------------------------------------",
    `  HV 1 (Đủ 4/4 dự thi)     | ${hv1.fullName.padEnd(22)} | ${hv1.email}`,
    "       -> 810/810 km DAT, 2.5/2h đêm, 2/2h sa hình, 20/20 đề đạt -> Demo Đề xuất & Duyệt lịch thi",
    `  HV 2 (Chưa đủ 2/4)       | ${hv2.fullName.padEnd(22)} | ${hv2.email}`,
    "       -> 810/810 km DAT, 2/2h sa hình, thiếu 1/2h đêm & 12/20 đề -> Demo Chặn đề xuất thi",
    `  HV 3 (Đang học)          | ${hv3.fullName.padEnd(22)} | ${hv3.email}`,
    "       -> 540/810 km DAT, 2.5/2h đêm, 1/2h sa hình, 8/20 đề, có đơn chờ duyệt Thứ 3 29/12 chiều -> Demo Dashboard, Lịch Online, Đặt thêm sa hình, Nhập DAT",
    `  HV 4 (Chưa đóng 2.000đ)  | ${hv4.fullName.padEnd(22)} | ${hv4.email}`,
    "       -> Chưa đóng học phí (0đ) -> Demo khóa chức năng học viên & quét QR PayOS / Admin thu 2.000đ mở khóa tức thì",
    "",
    "  * Dự phòng đa hạng (K-1226 đã đủ 4/4 điều kiện):",
    ...extraReady.map(
      (s) =>
        `  - ${s.classObj.code.padEnd(18)} | ${s.fullName.padEnd(22)} | ${s.email} (GV ${s.teacher.name})`,
    ),
    "",
    "4. 3 PHÒNG HỌC LÝ THUYẾT 100% ONLINE (3 LINK RIÊNG BIỆT)",
    "----------------------------------------------------------------------------------------------------------",
    `  - ${ONLINE_ROOMS[101].name} -> ${ONLINE_ROOMS[101].url}`,
    `  - ${ONLINE_ROOMS[102].name} -> ${ONLINE_ROOMS[102].url}`,
    `  - ${ONLINE_ROOMS[103].name} -> ${ONLINE_ROOMS[103].url}`,
    "",
    "5. TỔNG QUAN 6 KHÓA HỌC (MỞ ĐK NGÀY 01, KHAI GIẢNG NGÀY 15, KÉO DÀI 3 THÁNG)",
    "----------------------------------------------------------------------------------------------------------",
    "  - K-726  (15/07/2026 - 15/10/2026) | 30 HV (5/GV) | ĐÃ KẾT THÚC (COMPLETED / LICENSED) | TN 01/10 | SH 15/10",
    "  - K-826  (15/08/2026 - 15/11/2026) | 30 HV (5/GV) | ĐÃ KẾT THÚC (COMPLETED / LICENSED) | TN 01/11 | SH 15/11",
    "  - K-926  (15/09/2026 - 15/12/2026) | 30 HV (5/GV) | ĐÃ KẾT THÚC (COMPLETED / LICENSED) | TN 01/12 | SH 15/12",
    "  - K-1026 (15/10/2026 - 15/01/2027) | 30 HV (5/GV) | ĐANG ĐÀO TẠO (IN_PROGRESS)         | TN 31/12 | SH 15/01/2027",
    "  - K-1126 (15/11/2026 - 15/02/2027) | 30 HV (5/GV) | ĐANG ĐÀO TẠO (IN_PROGRESS)         | TN 01/02 | SH 15/02/2027",
    "  - K-1226 (15/12/2026 - 15/03/2027) | 24 HV (4/GV) | ĐANG ĐÀO TẠO (IN_PROGRESS + DEMO)  | TN 01/03 | SH 15/03/2027",
    "==========================================================================================================",
  ];

  const outPath = path.join(WORKSPACE_ROOT, "DANH_SACH_TAI_KHOAN_DEMO_MOI.txt");
  fs.writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");
  console.log(`7. Đã xuất danh sách tài khoản demo mới tại: ${outPath}`);
}

async function main() {
  const t0 = Date.now();
  await cleanupOrphanAuthUsers();
  const teachers = await setupStaffAndTeachers();
  const { intakeMap, classMap, examMap } = await setupCoursesClassesExams();
  const studentSpecs = await seed174Students(teachers, intakeMap, classMap, examMap);
  await seedDemoWeekSchedules(teachers, classMap, studentSpecs);

  const demoStudents = studentSpecs.filter((s) => s.scenario.startsWith("DEMO_HV"));
  await smokeTestLogins(teachers, demoStudents);
  writeDemoAccountFile(teachers, studentSpecs);

  console.log(`\nHOÀN TẤT TOÀN BỘ TRONG ${((Date.now() - t0) / 1000).toFixed(1)}s!`);
}

main().catch((err) => {
  console.error("LỖI NGHIÊM TRỌNG:", err);
  process.exit(1);
});
