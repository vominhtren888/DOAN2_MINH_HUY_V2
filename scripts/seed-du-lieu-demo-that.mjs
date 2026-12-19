// Nạp idempotent 4 giáo viên, 3 đợt khai giảng (8 lớp), 48 học viên (đã kích hoạt BR27) và 48 phiên DAT lên Supabase Cloud.
// Chạy từ thư mục export-supabase:
//   node scripts/seed-du-lieu-demo-that.mjs
// Đọc biến môi trường từ apps/web/.env.local và supabase/functions/.env (không in khóa bí mật).
import assert from "node:assert/strict";
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const loadIfExists = (rel) => {
  const path = new URL(rel, import.meta.url);
  if (existsSync(path)) process.loadEnvFile(path);
};
loadIfExists("../apps/web/.env.local");
loadIfExists("../supabase/functions/.env");

const {
  NEXT_PUBLIC_SUPABASE_URL: url,
  SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  NATIONAL_ID_ENC_KEY: encKeyB64,
  NATIONAL_ID_HMAC_KEY: hmacKeyB64,
} = process.env;
const PASSWORD = process.env.DEMO_PASSWORD ?? "MinhHuy@123";

assert(url?.includes(".supabase.co"), `NEXT_PUBLIC_SUPABASE_URL không trỏ tới Supabase Cloud: ${url ?? "(trống)"}`);
assert(/^[\x21-\x7e]+$/.test(serviceKey ?? ""), "Thiếu hoặc sai định dạng SUPABASE_SERVICE_ROLE_KEY");
const encKey = Buffer.from(encKeyB64 ?? "", "base64");
const hmacKey = Buffer.from(hmacKeyB64 ?? "", "base64");
assert.equal(encKey.length, 32, "NATIONAL_ID_ENC_KEY phải đủ 32 byte (base64)");
assert.equal(hmacKey.length, 32, "NATIONAL_ID_HMAC_KEY phải đủ 32 byte (base64)");

// Cùng định dạng với supabase/functions/_shared/chung.ts: base64(iv 12 byte | tag 16 byte | ciphertext)
function maHoaCccd(plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encKey, iv, { authTagLength: 16 });
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, data]).toString("base64");
}
function giaiMaCccd(stored) {
  const raw = Buffer.from(stored, "base64");
  const decipher = createDecipheriv("aes-256-gcm", encKey, raw.subarray(0, 12), { authTagLength: 16 });
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}
function bamCccd(plain) {
  return createHmac("sha256", hmacKey).update(plain, "utf8").digest("hex");
}
assert.equal(giaiMaCccd(maHoaCccd("095000000001")), "095000000001", "Kiểm thử khứ hồi AES-256-GCM thất bại");

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = async (q, label) => {
  const { data, error } = await q;
  if (error) throw new Error(`${label ? `[${label}] ` : ""}${error.message}`);
  return data;
};

console.log("Đích nạp dữ liệu (Cloud):", url);

const TEACHERS = [
  { key: "DTH", name: "Đỗ Tấn Huỳnh", email: "gv.dotanhuynh@minhhuy.demo" },
  { key: "LHC", name: "Lê Hữu Chiến", email: "gv.lehuuchien@minhhuy.demo" },
  { key: "PVB", name: "Phạm Văn Bé", email: "gv.phamvanbe@minhhuy.demo" },
  { key: "HCC", name: "Huỳnh Chinh Chiến", email: "gv.huynhchinhchien@minhhuy.demo" },
];

const KHOA = {
  "231": { start: "2025-07-01", end: "2025-10-01", status: "CLOSED" },
  "232": { start: "2025-10-02", end: "2026-01-02", status: "CLOSED" },
  "234": { start: "2026-02-02", end: "2026-05-02", status: "OPEN" },
};

const MOC_DAT = {
  "B:AUTO": { km: 710, hours: 12, label: "Hạng B Tự động" },
  "B:MANUAL": { km: 810, hours: 20, label: "Hạng B Số sàn" },
  "C1:MANUAL": { km: 825, hours: 24, label: "Hạng C1 Số sàn" },
};

// [khóa, hạng, hộp số, giáo viên, họ tên, năm sinh, email, km, giờ đêm, đủ mốc?]
const STUDENTS = [
  // KHÓA 231 — Hạng B Tự động — GV: Đỗ Tấn Huỳnh
  ["231", "B", "AUTO", "DTH", "Trần Tấn Tuyền", 1988, "hv.trantantuyen.1988@gmail.com", 470, 2, false],
  ["231", "B", "AUTO", "DTH", "Trương Minh Thơi", 1986, "hv.truongminhthoi.1986@gmail.com", 250, 1, false],
  ["231", "B", "AUTO", "DTH", "Mã Hồng Mi", 1984, "hv.mahongmi.1984@gmail.com", 450, 2, false],
  ["231", "B", "AUTO", "DTH", "Trần Ngọc Anh Thư", 1999, "hv.tranngocanhthu.1999@gmail.com", 310, 2, false],
  ["231", "B", "AUTO", "DTH", "Nguyễn Thị Hải Mi", 1996, "hv.nguyenthihaimi.1996@gmail.com", 400, 1.5, false],
  ["231", "B", "AUTO", "DTH", "Lê Nguyễn Ngọc Hiền", 1984, "hv.lenguyenngochien.1984@gmail.com", 370, 1, false],
  ["231", "B", "AUTO", "DTH", "Lâm Nhựt Quốc", 2007, "hv.lamnhutquoc.2007@gmail.com", 350, 1.5, false],
  // KHÓA 231 — Hạng B Số sàn — GV: Lê Hữu Chiến
  ["231", "B", "MANUAL", "LHC", "Lâm Gia Huy", 2007, "hv.lamgiahuy.2007@gmail.com", 270, 1, false],
  ["231", "B", "MANUAL", "LHC", "Dương Tiến Vinh", 1987, "hv.duongtienvinh.1987@gmail.com", 420, 3, false],
  ["231", "B", "MANUAL", "LHC", "Trương Ngọc Thơ", 1992, "hv.truongngoctho.1992@gmail.com", 210, 2, false],
  ["231", "B", "MANUAL", "LHC", "Bùi Thanh Tuyền", 1988, "hv.buithanhtuyen.1988@gmail.com", 320, 1.5, false],
  ["231", "B", "MANUAL", "LHC", "Nguyễn Vũ Khánh", 2006, "hv.nguyenvukhanh.2006@gmail.com", 710, 2, false],
  ["231", "B", "MANUAL", "LHC", "Nguyễn Quốc Luân", 2005, "hv.nguyenquocluan.2005@gmail.com", 810, 2, true],

  // KHÓA 232 — Hạng B Tự động — GV: Lê Hữu Chiến
  ["232", "B", "AUTO", "LHC", "Nguyễn Văn Chọn", 1986, "hv.nguyenvanchon.1986@gmail.com", 450, 2, false],
  ["232", "B", "AUTO", "LHC", "Lê Chí Nhân", 1995, "hv.lechinhan.1995@gmail.com", 370, 1.5, false],
  // KHÓA 232 — Hạng B Số sàn — GV: Đỗ Tấn Huỳnh
  ["232", "B", "MANUAL", "DTH", "Lê Hoàng Yên", 1996, "hv.lehoangyen.1996@gmail.com", 715, 2, false],
  ["232", "B", "MANUAL", "DTH", "Trần Chí Cường", 1994, "hv.tranchicuong.1994@gmail.com", 810, 2, true],
  // KHÓA 232 — Hạng C1 Số sàn — GV: Phạm Văn Bé
  ["232", "C1", "MANUAL", "PVB", "Võ Huỳnh Thanh Vinh", 2005, "hv.vohuynhthanhvinh.2005@gmail.com", 290, 1, false],
  ["232", "C1", "MANUAL", "PVB", "Nguyễn Văn Lợi", 1996, "hv.nguyenvanloi.1996@gmail.com", 800, 1, false],
  ["232", "C1", "MANUAL", "PVB", "Nguyễn Thanh Hoàng", 1997, "hv.nguyenthanhhoang.1997@gmail.com", 750, 1.5, false],
  ["232", "C1", "MANUAL", "PVB", "Nguyễn Vũ Luân", 2007, "hv.nguyenvuluan.2007@gmail.com", 720, 2, false],
  ["232", "C1", "MANUAL", "PVB", "Tân Minh Dũng", 1980, "hv.tanminhdung.1980@gmail.com", 510, 1.5, false],

  // KHÓA 234 — Hạng B Tự động — GV: Huỳnh Chinh Chiến
  ["234", "B", "AUTO", "HCC", "Huỳnh Thu Anh", 1977, "hv.huynhthuanh.1977@gmail.com", 170, 1, false],
  ["234", "B", "AUTO", "HCC", "Diệp Bích Trân", 1999, "hv.diepbichtran.1999@gmail.com", 560, 1.5, false],
  ["234", "B", "AUTO", "HCC", "Phạm Như Huỳnh", 2000, "hv.phamnhuhuynh.2000@gmail.com", 490, 1, false],
  ["234", "B", "AUTO", "HCC", "Trần Thị Thuý Ngân", 1995, "hv.tranthithuyngan.1995@gmail.com", 710, 2, true],
  ["234", "B", "AUTO", "HCC", "Nguyễn Thị Ngọc Huyền", 1995, "hv.nguyenthingochuyen.1995@gmail.com", 600, 1, false],
  ["234", "B", "AUTO", "HCC", "Đỗ Thị Ngọc Hương", 1990, "hv.dothingochuong.1990@gmail.com", 570, 1.5, false],
  // KHÓA 234 — Hạng B Số sàn — GV: Đỗ Tấn Huỳnh
  ["234", "B", "MANUAL", "DTH", "Trần Minh Quân", 2001, "hv.tranminhquan.2001@gmail.com", 520, 1, false],
  ["234", "B", "MANUAL", "DTH", "Phạm Hoàng Quốc Phi", 2000, "hv.phamhoangquocphi.2000@gmail.com", 430, 1.5, false],
  ["234", "B", "MANUAL", "DTH", "Ngô Hồng Chi", 1983, "hv.ngohongchi.1983@gmail.com", 450, 1, false],
  ["234", "B", "MANUAL", "DTH", "Huỳnh Tân Thời", 2000, "hv.huynhtanthoi.2000@gmail.com", 270, 1, false],
  ["234", "B", "MANUAL", "DTH", "Lê Văn Kiệt", 1999, "hv.levankiet.1999@gmail.com", 300, 1.5, false],
  ["234", "B", "MANUAL", "DTH", "Phạm Văn Thịnh", 1981, "hv.phamvanthinh.1981@gmail.com", 810, 2, true],
  // KHÓA 234 — Hạng C1 Số sàn — GV: Phạm Văn Bé
  ["234", "C1", "MANUAL", "PVB", "Lâm Lê Phúc Hậu", 2006, "hv.lamlephuchau.2006@gmail.com", 190, 1, false],
  ["234", "C1", "MANUAL", "PVB", "Trương Hoàng Khải", 2004, "hv.truonghoangkhai.2004@gmail.com", 270, 1, false],
  ["234", "C1", "MANUAL", "PVB", "Trần Phúc Hậu", 2004, "hv.tranphuchau.2004@gmail.com", 720, 2, false],
  ["234", "C1", "MANUAL", "PVB", "Mai Thanh Dương", 1992, "hv.maithanhduong.1992@gmail.com", 650, 1.5, false],
  ["234", "C1", "MANUAL", "PVB", "Tăng Bảo Phụng", 2002, "hv.tangbaophung.2002@gmail.com", 620, 1, false],
  ["234", "C1", "MANUAL", "PVB", "Võ Thanh Toàn", 1987, "hv.vothanhtoan.1987@gmail.com", 410, 1.5, false],
  ["234", "C1", "MANUAL", "PVB", "Trương Tiến Đạt", 2003, "hv.truongtiendat.2003@gmail.com", 490, 1.5, false],
  ["234", "C1", "MANUAL", "PVB", "Nguyễn Yến Như", 2001, "hv.nguyenyennhu.2001@gmail.com", 550, 1, false],
  ["234", "C1", "MANUAL", "PVB", "Nguyễn Ngân Giang", 2003, "hv.nguyenngangiang.2003@gmail.com", 590, 1.5, false],
  ["234", "C1", "MANUAL", "PVB", "Lê Kim Yến", 1991, "hv.lekimyen.1991@gmail.com", 630, 2, false],
  ["234", "C1", "MANUAL", "PVB", "Dương Văn Tiến", 1972, "hv.duongvantien.1972@gmail.com", 650, 2, false],
  ["234", "C1", "MANUAL", "PVB", "Lâm Văn Tường", 1988, "hv.lamvantuong.1988@gmail.com", 730, 2, false],
  ["234", "C1", "MANUAL", "PVB", "Nguyễn Quốc Môn", 2004, "hv.nguyenquocmon.2004@gmail.com", 770, 2, false],
  ["234", "C1", "MANUAL", "PVB", "Nguyễn Ngọc Phon", 1986, "hv.nguyenngocphon.1986@gmail.com", 825, 2, true],
];

assert.equal(STUDENTS.length, 48, `Danh sách phải đúng 48 học viên, hiện có ${STUDENTS.length}`);
assert.equal(new Set(STUDENTS.map((s) => s[6])).size, 48, "Email học viên bị trùng!");

// Tải toàn bộ auth user hiện có (phân trang)
const authByEmail = new Map();
for (let page = 1; ; page++) {
  const { users } = await ok(db.auth.admin.listUsers({ page, perPage: 1000 }), "listUsers");
  for (const u of users) if (u.email) authByEmail.set(u.email.toLowerCase(), u);
  if (users.length < 1000) break;
}

const now = new Date().toISOString();

async function ensureAuthAndUser({ email, name, role }) {
  const lower = email.toLowerCase();
  const existingAuth = authByEmail.get(lower);
  const { user: authUser } = await ok(
    existingAuth
      ? db.auth.admin.updateUserById(existingAuth.id, { password: PASSWORD, email_confirm: true, app_metadata: { role, name } })
      : db.auth.admin.createUser({ email: lower, password: PASSWORD, email_confirm: true, app_metadata: { role, name } }),
    `auth ${lower}`,
  );
  authByEmail.set(lower, authUser);

  const [existingPublic] = await ok(db.from("users").select("id,name,role,authId,isActive").eq("email", lower), `select user ${lower}`);
  if (existingPublic) {
    const updated = await ok(
      db.from("users").update({ name, role, isActive: true, authId: authUser.id, updatedAt: now }).eq("id", existingPublic.id).select("id").single(),
      `update user ${lower}`,
    );
    return updated.id;
  }
  const inserted = await ok(
    db.from("users").insert({ email: lower, name, role, isActive: true, authId: authUser.id, updatedAt: now }).select("id").single(),
    `insert user ${lower}`,
  );
  return inserted.id;
}

// Admin thực hiện phân công/xác nhận DAT
const admins = await ok(db.from("users").select("id,email,authId").eq("role", "ADMIN").eq("isActive", true).order("id"), "select admins");
const adminRow = admins.find((a) => a.authId) ?? admins[0];
assert(adminRow, "Không tìm thấy tài khoản ADMIN đang hoạt động");

// Nạp danh mục khóa học & đợt đóng mặc định
const courses = await ok(db.from("courses").select("id,licenseClassCode,transmission,tuition"), "select courses");
const feeRows = await ok(db.from("fee_installments").select("courseId,order,amount").order("order"), "select fee_installments");
const courseByKey = new Map();
for (const c of courses) {
  const sched = feeRows.filter((f) => f.courseId === c.id).map((f) => f.amount);
  courseByKey.set(`${c.licenseClassCode}:${c.transmission}`, {
    ...c,
    feeSchedule: sched.length ? sched : [Math.floor(c.tuition / 2), c.tuition - Math.floor(c.tuition / 2)],
  });
}

// 1. Tạo 4 giáo viên
const teacherProfileByKey = new Map();
for (const t of TEACHERS) {
  const userId = await ensureAuthAndUser({ email: t.email, name: t.name, role: "TEACHER" });
  await ok(db.from("teacher_profiles").upsert({ userId, updatedAt: now }, { onConflict: "userId", ignoreDuplicates: true }), `teacher_profile ${t.email}`);
  const tp = await ok(db.from("teacher_profiles").select("id").eq("userId", userId).single(), `get teacher_profile ${t.email}`);
  teacherProfileByKey.set(t.key, { userId, teacherId: tp.id, ...t });
}
console.log(`Đã đồng bộ ${teacherProfileByKey.size} giáo viên.`);

// 2. Tạo đợt khai giảng (intakes) và lớp học (classes)
const intakeIdByKey = new Map();
const classIdByKey = new Map();
const classKeys = [...new Set(STUDENTS.map((s) => `${s[0]}:${s[1]}:${s[2]}`))];

for (const k of classKeys) {
  const [khoa, hang, so] = k.split(":");
  const info = KHOA[khoa];
  const intakeKey = `${khoa}:${hang}`;
  if (!intakeIdByKey.has(intakeKey)) {
    const [existing] = await ok(
      db.from("intakes").select("id").eq("licenseClassCode", hang).eq("startDate", info.start),
      `select intake ${intakeKey}`,
    );
    if (existing) {
      intakeIdByKey.set(intakeKey, existing.id);
    } else {
      const inserted = await ok(
        db.from("intakes").insert({
          licenseClassCode: hang,
          startDate: info.start,
          capacity: 30,
          status: info.status,
          updatedAt: now,
        }).select("id").single(),
        `insert intake ${intakeKey}`,
      );
      intakeIdByKey.set(intakeKey, inserted.id);
    }
  }
  const classCode = `K${khoa}-${hang}-${so}`;
  const className = `Khóa ${khoa} - ${MOC_DAT[`${hang}:${so}`].label}`;
  const [existingCls] = await ok(db.from("classes").select("id").eq("code", classCode), `select class ${classCode}`);
  if (existingCls) {
    classIdByKey.set(k, existingCls.id);
  } else {
    const insertedCls = await ok(
      db.from("classes").insert({
        code: classCode,
        name: className,
        licenseClassCode: hang,
        intakeId: intakeIdByKey.get(intakeKey),
        startDate: info.start,
        endDate: info.end,
        updatedAt: now,
      }).select("id").single(),
      `insert class ${classCode}`,
    );
    classIdByKey.set(k, insertedCls.id);
  }
}
console.log(`Đã đồng bộ ${intakeIdByKey.size} đợt khai giảng (hạng x khóa) và ${classIdByKey.size} lớp học.`);

// Tạo / lấy job import DAT chung cho script này (idempotent theo fileName)
const JOB_FILE_NAME = "seed-du-lieu-demo-that.mjs";
let [datJob] = await ok(
  db.from("dat_import_jobs").select("id").eq("fileName", JOB_FILE_NAME).order("id", { ascending: false }).limit(1),
  "select dat_import_jobs",
);
if (!datJob) {
  datJob = await ok(
    db.from("dat_import_jobs").insert({
      source: "FILE",
      fileName: JOB_FILE_NAME,
      status: "COMPLETED",
      totalRows: STUDENTS.length,
      importedRows: STUDENTS.length,
      duplicateRows: 0,
      errorRows: 0,
      createdById: adminRow.id,
      finishedAt: now,
      updatedAt: now,
    }).select("id").single(),
    "insert dat_import_jobs",
  );
} else {
  await ok(
    db.from("dat_import_jobs").update({
      status: "COMPLETED",
      totalRows: STUDENTS.length,
      importedRows: STUDENTS.length,
      duplicateRows: 0,
      errorRows: 0,
      finishedAt: now,
      updatedAt: now,
    }).eq("id", datJob.id),
    "update dat_import_jobs",
  );
}

// 3 & 4. Tạo 48 học viên + hồ sơ + ghi danh + phân công GV + thanh toán Đợt 1 + phiên DAT
let activatedCount = 0;
let datFullCount = 0;

for (const [idx, [khoa, hang, so, gvKey, fullName, birthYear, email, km, nightHours, isFull]] of STUDENTS.entries()) {
  const num = idx + 1;
  const nn = String(num).padStart(2, "0");
  const code = `DEMO-K${khoa}-${nn}`;
  const khoaInfo = KHOA[khoa];
  const courseKey = `${hang}:${so}`;
  const course = courseByKey.get(courseKey);
  assert(course, `Không tìm thấy khóa học ${courseKey}`);
  const moc = MOC_DAT[courseKey];
  const teacher = teacherProfileByKey.get(gvKey);
  assert(teacher, `Không tìm thấy giáo viên ${gvKey}`);
  const intakeId = intakeIdByKey.get(`${khoa}:${hang}`);
  const classId = classIdByKey.get(`${khoa}:${hang}:${so}`);
  const startIso = `${khoaInfo.start}T01:00:00.000Z`;

  // Auth + public.users + student_profiles
  const userId = await ensureAuthAndUser({ email, name: fullName, role: "STUDENT" });
  await ok(db.from("student_profiles").upsert({ userId, updatedAt: now }, { onConflict: "userId", ignoreDuplicates: true }), `student_profile ${code}`);
  const sp = await ok(db.from("student_profiles").select("id").eq("userId", userId).single(), `get student_profile ${code}`);

  // Registration (mã hóa CCCD giả lập 12 số khi tạo mới)
  let [reg] = await ok(db.from("registrations").select("id,feeSchedule").eq("code", code), `select reg ${code}`);
  if (!reg) {
    const fakeCccd = `095${String(birthYear).slice(2)}000${String(num).padStart(5, "0")}`;
    const fakePhone = `091234${String(num).padStart(4, "0")}`;
    reg = await ok(
      db.from("registrations").insert({
        code,
        fullName,
        birthDate: `${birthYear}-01-15`,
        phone: fakePhone,
        email: email.toLowerCase(),
        nationalId: maHoaCccd(fakeCccd),
        nationalIdHash: bamCccd(fakeCccd),
        address: "Phường Bạc Liêu, Tỉnh Cà Mau (dữ liệu demo)",
        consentAt: startIso,
        courseId: course.id,
        intakeId,
        status: "ASSIGNED",
        feeSchedule: course.feeSchedule,
        note: `Học viên demo Khóa ${khoa} - ${moc.label}`,
        createdAt: startIso,
        updatedAt: now,
      }).select("id,feeSchedule").single(),
      `insert reg ${code}`,
    );
  } else {
    await ok(
      db.from("registrations").update({
        fullName,
        birthDate: `${birthYear}-01-15`,
        email: email.toLowerCase(),
        courseId: course.id,
        intakeId,
        status: "ASSIGNED",
        updatedAt: now,
      }).eq("id", reg.id),
      `update reg ${code}`,
    );
  }

  // Enrollment (STUDYING)
  let [enr] = await ok(db.from("enrollments").select("id").eq("registrationId", reg.id), `select enr ${code}`);
  if (!enr) {
    enr = await ok(
      db.from("enrollments").insert({
        studentId: sp.id,
        registrationId: reg.id,
        classId,
        status: "STUDYING",
        enrolledAt: startIso,
        updatedAt: now,
      }).select("id").single(),
      `insert enr ${code}`,
    );
  } else {
    await ok(
      db.from("enrollments").update({ studentId: sp.id, classId, status: "STUDYING", updatedAt: now }).eq("id", enr.id),
      `update enr ${code}`,
    );
  }

  // Teacher assignment (endedAt = null)
  const activeAssign = await ok(
    db.from("teacher_assignments").select("id,teacherId").eq("enrollmentId", enr.id).is("endedAt", null),
    `select assign ${code}`,
  );
  if (!activeAssign.length) {
    await ok(
      db.from("teacher_assignments").insert({
        enrollmentId: enr.id,
        teacherId: teacher.teacherId,
        assignedById: adminRow.id,
        startedAt: startIso,
        updatedAt: now,
      }),
      `insert assign ${code}`,
    );
  } else if (activeAssign[0].teacherId !== teacher.teacherId) {
    await ok(db.from("teacher_assignments").update({ endedAt: now, updatedAt: now }).eq("id", activeAssign[0].id), `end old assign ${code}`);
    await ok(
      db.from("teacher_assignments").insert({
        enrollmentId: enr.id,
        teacherId: teacher.teacherId,
        assignedById: adminRow.id,
        startedAt: now,
        updatedAt: now,
      }),
      `reassign ${code}`,
    );
  }

  // Payment Đợt 1 (BR27)
  const dot1 = reg.feeSchedule?.[0] ?? course.feeSchedule[0];
  const paidRows = await ok(
    db.from("payments").select("id,amount,status").eq("registrationId", reg.id).eq("status", "PAID"),
    `select payments ${code}`,
  );
  const totalPaid = paidRows.reduce((sum, p) => sum + Number(p.amount), 0);
  if (totalPaid < dot1) {
    await ok(
      db.from("payments").insert({
        registrationId: reg.id,
        installment: 1,
        amount: dot1 - totalPaid,
        channel: "CASH",
        status: "PAID",
        transactionRef: `DEMO-CASH-${code}`,
        paidAt: startIso,
        recordedById: adminRow.id,
        createdAt: startIso,
        updatedAt: now,
      }),
      `insert payment ${code}`,
    );
  }

  // DAT session (VERIFIED, source = FILE)
  const targetKm = isFull ? moc.km : km;
  const targetNightHours = isFull ? 2 : nightHours;
  const rawHours = isFull ? moc.hours : Math.max((targetKm / moc.km) * moc.hours, targetNightHours + 1);
  const distanceMeters = Math.round(targetKm * 1000);
  const durationSeconds = Math.round(rawHours * 3600);
  const nightSeconds = Math.round(targetNightHours * 3600);
  assert(nightSeconds <= durationSeconds && durationSeconds > 0, `DAT giờ không hợp lệ cho ${code}`);

  const baseDate = new Date(`${khoaInfo.start}T08:00:00.000Z`);
  baseDate.setUTCDate(baseDate.getUTCDate() + 10 + (idx % 20));
  const startedAt = baseDate.toISOString();
  const endedAt = new Date(baseDate.getTime() + durationSeconds * 1000).toISOString();

  const dedupKey = `DEMO-DAT:${code}`;
  const payload = {
    code,
    fullName,
    khoa,
    licenseClass: hang,
    transmission: so,
    teacher: teacher.name,
    km: targetKm,
    hours: Number((durationSeconds / 3600).toFixed(2)),
    nightHours: targetNightHours,
    full: isFull,
  };
  let [rawRec] = await ok(db.from("dat_raw_records").select("id").eq("dedupKey", dedupKey), `select raw ${code}`);
  if (!rawRec) {
    rawRec = await ok(
      db.from("dat_raw_records").insert({
        importJobId: datJob.id,
        externalRef: code,
        dedupKey,
        payload,
      }).select("id").single(),
      `insert raw ${code}`,
    );
  } else {
    await ok(
      db.from("dat_raw_records").update({ importJobId: datJob.id, payload }).eq("id", rawRec.id),
      `update raw ${code}`,
    );
  }

  const [existingSes] = await ok(db.from("dat_sessions").select("id").eq("rawRecordId", rawRec.id), `select ses ${code}`);
  const sesData = {
    rawRecordId: rawRec.id,
    source: "FILE",
    enrollmentId: enr.id,
    teacherId: teacher.teacherId,
    startedAt,
    endedAt,
    distanceMeters,
    durationSeconds,
    nightSeconds,
    verification: "VERIFIED",
    verifiedById: adminRow.id,
    verifiedAt: now,
    updatedAt: now,
  };
  if (!existingSes) {
    await ok(db.from("dat_sessions").insert(sesData), `insert ses ${code}`);
  } else {
    await ok(db.from("dat_sessions").update(sesData).eq("id", existingSes.id), `update ses ${code}`);
  }

  const active = await ok(db.rpc("da_kich_hoat", { user_id: userId }), `da_kich_hoat ${code}`);
  if (active) activatedCount++;
  if (isFull) datFullCount++;
}

console.log(`Hoàn tất: 4 GV, ${STUDENTS.length} HV (đã kích hoạt BR27: ${activatedCount}/${STUDENTS.length}), ${STUDENTS.length} phiên DAT (đủ mốc: ${datFullCount}).`);
