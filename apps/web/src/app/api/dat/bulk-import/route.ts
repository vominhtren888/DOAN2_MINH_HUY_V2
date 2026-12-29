import { createHash, createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { xacThucPhienServer } from "../_auth";
import { parseCsv, parseXlsx } from "../_spreadsheet";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const SO_DONG_TOI_DA = 2000;

type RowError = { line: number; message: string };

type PreviewRow = {
  line: number;
  identifier: string;
  enrollmentId: number | null;
  studentName: string | null;
  studentCode: string | null;
  date: string | null;
  distanceKm: number | null;
  dayHours: number | null;
  nightHours: number | null;
  note: string;
  status: "VALID" | "DUPLICATE" | "ERROR";
  error?: string;
};

type ValidItem = {
  line: number;
  identifier: string;
  enrollmentId: number;
  studentName: string;
  studentCode: string;
  date: string;
  distanceMeters: number;
  durationSeconds: number;
  nightSeconds: number;
  dayHours: number;
  nightHours: number;
  note: string;
  dedupKey: string;
  startedAt: Date;
  endedAt: Date;
  payload: Record<string, string | number>;
};

const normHeader = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function findCol(headers: string[], candidates: string[]): number {
  const norm = headers.map(normHeader);
  for (const c of candidates) {
    const idx = norm.findIndex((h) => h === c || h.includes(c));
    if (idx >= 0) return idx;
  }
  return -1;
}

function parseDateOnly(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  // Hỗ trợ chuỗi ISO trả về từ ô ngày Excel (vd: 2026-12-20T00:00:00)
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(s);
  const dmy = iso ? null : /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?: .*)?$/.exec(s);
  if (!iso && !dmy) return null;
  const y = Number(iso ? iso[1] : dmy![3]);
  const m = Number(iso ? iso[2] : dmy![2]);
  const d = Number(iso ? iso[3] : dmy![1]);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return null;
  const maxDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d > maxDay) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parseNumber(raw: string): number | null {
  const s = raw.trim();
  if (s === "") return null;
  const normalized = s.includes(",") && !s.includes(".") ? s.replace(",", ".") : s.replace(/,/g, "");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : Number.NaN;
}

function hmacCccd(plain: string): string | null {
  const key = process.env.NATIONAL_ID_HMAC_KEY;
  if (!key) return null;
  const digits = plain.replace(/\D/g, "");
  if (!digits) return null;
  return createHmac("sha256", Buffer.from(key, "base64")).update(digits).digest("hex");
}

function findFreeSlot(
  intervals: [number, number][],
  dayStartMs: number,
  dayEndMs: number,
  durMs: number,
): [number, number] | null {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const preferredStartMs = dayStartMs + 7 * 3600_000;

  for (const pad of [60_000, 0]) {
    const merged: [number, number][] = [];
    for (const [rawStart, rawEnd] of sorted) {
      const s = Math.max(dayStartMs, rawStart - pad);
      const e = Math.min(dayEndMs, rawEnd + pad);
      if (s >= e) continue;
      if (merged.length && s <= merged[merged.length - 1][1]) {
        merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
      } else {
        merged.push([s, e]);
      }
    }

    const gaps: [number, number][] = [];
    let cursor = dayStartMs;
    for (const [s, e] of merged) {
      if (s > cursor) gaps.push([cursor, s]);
      cursor = Math.max(cursor, e);
    }
    if (cursor < dayEndMs) gaps.push([cursor, dayEndMs]);

    // Ưu tiên bắt đầu 07:00 giờ VN nếu nằm trọn trong một khoảng trống hợp lệ
    for (const [gs, ge] of gaps) {
      if (preferredStartMs >= gs && preferredStartMs + durMs <= ge) {
        return [preferredStartMs, preferredStartMs + durMs];
      }
    }
    // Nếu không (vd phiên > 17 giờ hoặc 07:00 đã bận), chọn khoảng trống đầu tiên đủ dài
    for (const [gs, ge] of gaps) {
      if (ge - gs >= durMs) {
        return [gs, gs + durMs];
      }
    }
  }
  return null;
}

function parseTable(fileName: string, buf: Buffer): string[][] {
  const ext = fileName.toLowerCase().split(".").pop();
  if (ext === "csv") return parseCsv(buf.toString("utf8"));
  if (ext === "xlsx") return parseXlsx(buf);
  if (ext === "xls") {
    throw new Error(
      "Định dạng .xls cũ (Excel 97-2003) chưa được hỗ trợ trực tiếp. Vui lòng lưu lại thành .xlsx hoặc .csv rồi tải lên.",
    );
  }
  throw new Error("Chỉ nhận file .xlsx hoặc .csv.");
}

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const { actor, adminDb } = auth;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ message: "Yêu cầu phải ở dạng multipart/form-data." }, { status: 400 });
  }

  const uploaded = form.get("file");
  if (!(uploaded instanceof File) || uploaded.size === 0) {
    return NextResponse.json({ message: "Chưa chọn file." }, { status: 400 });
  }
  if (uploaded.size > MAX_FILE_BYTES) {
    return NextResponse.json({ message: "File quá lớn (tối đa 5 MB)." }, { status: 413 });
  }

  const url = new URL(req.url);
  const rawStep = (url.searchParams.get("step") ?? String(form.get("step") ?? "preview")).toLowerCase();
  const step: "preview" | "commit" = rawStep === "commit" ? "commit" : "preview";

  let table: string[][];
  try {
    const buf = Buffer.from(await uploaded.arrayBuffer());
    table = parseTable(uploaded.name, buf);
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Không đọc được file." },
      { status: 400 },
    );
  }

  if (table.length < 2) {
    return NextResponse.json({ message: "File không có dòng dữ liệu nào." }, { status: 400 });
  }

  const headers = table[0] ?? [];
  const colId = findCol(headers, ["ma hoc vien", "email", "cccd", "ma ghi danh", "hoc vien"]);
  const colDate = findCol(headers, ["ngay chay", "ngay"]);
  const colKm = findCol(headers, ["so km", "quang duong", "km"]);
  const colDay = findCol(headers, ["so gio ban ngay", "gio ban ngay", "ban ngay", "gio ngay"]);
  const colNight = findCol(headers, ["so gio ban dem", "gio ban dem", "ban dem", "gio dem"]);
  const colNote = findCol(headers, ["ghi chu", "note"]);

  const missing: string[] = [];
  if (colId < 0) missing.push("Mã học viên / Email / CCCD");
  if (colDate < 0) missing.push("Ngày chạy");
  if (colKm < 0) missing.push("Số km");
  if (colDay < 0 && colNight < 0) missing.push("Số giờ ban ngày / ban đêm");
  if (missing.length) {
    return NextResponse.json({ message: `Thiếu cột bắt buộc: ${missing.join(", ")}` }, { status: 400 });
  }

  const rawRows = table
    .slice(1)
    .map((cells, idx) => ({ line: idx + 2, cells }))
    .filter(({ cells }) => cells.some((c) => (c ?? "").trim() !== ""));

  if (!rawRows.length) {
    return NextResponse.json({ message: "File không có dòng dữ liệu hợp lệ." }, { status: 400 });
  }
  if (rawRows.length > SO_DONG_TOI_DA) {
    return NextResponse.json({ message: `Mỗi file tối đa ${SO_DONG_TOI_DA} dòng.` }, { status: 400 });
  }

  // Xác định quyền phụ trách của giáo viên (nếu actor là TEACHER)
  let teacherProfileId: number | null = null;
  let assignedEnrollmentIds: Set<number> | null = null;
  if (actor.role === "TEACHER") {
    const { data: tp } = await adminDb
      .from("ho_so_giao_vien")
      .select("id")
      .eq("userId", actor.id)
      .maybeSingle();
    if (!tp) {
      return NextResponse.json({ message: "Không tìm thấy hồ sơ giáo viên." }, { status: 403 });
    }
    teacherProfileId = tp.id;
    const { data: assigns } = await adminDb
      .from("phan_cong_giao_vien")
      .select("enrollmentId")
      .eq("teacherId", tp.id)
      .is("endedAt", null);
    assignedEnrollmentIds = new Set((assigns ?? []).map((a) => a.enrollmentId));
  }

  // Tải danh sách enrollment + registration + học phí để đối chiếu và kiểm tra kích hoạt BR27
  const [
    { data: enrollData, error: enrollErr },
    { data: feeInstallments, error: feeErr },
    { data: paidPayments, error: payErr },
  ] = await Promise.all([
    adminDb
      .from("ghi_danh")
      .select(
        "id, registrationId, status, registrations:ho_so_dang_ky(id, code, fullName, email, nationalIdHash, courseId, feeSchedule, status), student_profiles:ho_so_hoc_vien(users:nguoi_dung(email, name))",
      )
      .order("id", { ascending: false }),
    adminDb
      .from("dot_dong_hoc_phi")
      .select("courseId, order, amount")
      .order("order", { ascending: true }),
    adminDb.from("giao_dich_thanh_toan").select("registrationId, amount").eq("status", "PAID"),
  ]);

  if (enrollErr || feeErr || payErr) {
    return NextResponse.json({ message: "Không tải được danh sách học viên." }, { status: 500 });
  }

  const firstInstallmentByCourse = new Map<number, number>();
  for (const fi of feeInstallments ?? []) {
    if (!firstInstallmentByCourse.has(fi.courseId)) {
      firstInstallmentByCourse.set(fi.courseId, fi.amount);
    }
  }
  const paidByRegistration = new Map<number, number>();
  for (const p of paidPayments ?? []) {
    paidByRegistration.set(p.registrationId, (paidByRegistration.get(p.registrationId) ?? 0) + p.amount);
  }

  type EnrollRec = {
    id: number;
    code: string;
    name: string;
    regEmail: string | null;
    userEmail: string | null;
    nationalIdHash: string | null;
    activated: boolean;
  };
  const byEnrollId = new Map<number, EnrollRec>();
  const byCode = new Map<string, EnrollRec>();
  const byEmail = new Map<string, EnrollRec>();
  const byCccdHash = new Map<string, EnrollRec>();

  for (const row of enrollData ?? []) {
    const reg = Array.isArray(row.registrations) ? row.registrations[0] : row.registrations;
    const sp = Array.isArray(row.student_profiles) ? row.student_profiles[0] : row.student_profiles;
    const usr = sp ? (Array.isArray(sp.users) ? sp.users[0] : sp.users) : null;
    if (!reg) continue;
    const requiredFirst =
      (Array.isArray(reg.feeSchedule) && reg.feeSchedule.length > 0 ? reg.feeSchedule[0] : undefined) ??
      firstInstallmentByCourse.get(reg.courseId) ??
      0;
    const paidTotal = paidByRegistration.get(reg.id) ?? 0;
    const activated =
      reg.status !== "CANCELLED" && reg.status !== "REJECTED" && paidTotal >= requiredFirst;
    const rec: EnrollRec = {
      id: row.id,
      code: reg.code,
      name: usr?.name ?? reg.fullName,
      regEmail: reg.email?.toLowerCase() ?? null,
      userEmail: usr?.email?.toLowerCase() ?? null,
      nationalIdHash: reg.nationalIdHash ?? null,
      activated,
    };
    byEnrollId.set(rec.id, rec);
    byCode.set(rec.code.toLowerCase(), rec);
    if (rec.userEmail) byEmail.set(rec.userEmail, rec);
    if (rec.regEmail) byEmail.set(rec.regEmail, rec);
    if (rec.nationalIdHash) byCccdHash.set(rec.nationalIdHash, rec);
  }

  const resolveStudent = (rawId: string): EnrollRec | null => {
    const s = rawId.trim();
    if (!s) return null;
    const lower = s.toLowerCase();
    if (byCode.has(lower)) return byCode.get(lower)!;
    if (byEmail.has(lower)) return byEmail.get(lower)!;
    if (/^\d{1,8}$/.test(s)) {
      const idNum = Number(s);
      if (byEnrollId.has(idNum)) return byEnrollId.get(idNum)!;
    }
    if (/^\d{9,12}$/.test(s)) {
      const h = hmacCccd(s);
      if (h && byCccdHash.has(h)) return byCccdHash.get(h)!;
    }
    return null;
  };

  // Bước 1: Kiểm tra dữ liệu từng dòng
  const previewRows: PreviewRow[] = [];
  const errors: RowError[] = [];
  type DraftValid = {
    line: number;
    identifier: string;
    rec: EnrollRec;
    date: string;
    distanceKm: number;
    distanceMeters: number;
    dayHours: number;
    nightHours: number;
    durationSeconds: number;
    nightSeconds: number;
    note: string;
    dedupKey: string;
  };
  const drafts: DraftValid[] = [];

  for (const { line, cells } of rawRows) {
    const identifier = (cells[colId] ?? "").trim();
    const rawDate = (cells[colDate] ?? "").trim();
    const rawKm = (cells[colKm] ?? "").trim();
    const rawDay = colDay >= 0 ? (cells[colDay] ?? "").trim() : "0";
    const rawNight = colNight >= 0 ? (cells[colNight] ?? "").trim() : "0";
    const note = colNote >= 0 ? (cells[colNote] ?? "").trim().slice(0, 500) : "";

    const fail = (msg: string, extra?: Partial<PreviewRow>) => {
      errors.push({ line, message: msg });
      previewRows.push({
        line,
        identifier,
        enrollmentId: extra?.enrollmentId ?? null,
        studentName: extra?.studentName ?? null,
        studentCode: extra?.studentCode ?? null,
        date: extra?.date ?? (rawDate || null),
        distanceKm: extra?.distanceKm ?? null,
        dayHours: extra?.dayHours ?? null,
        nightHours: extra?.nightHours ?? null,
        note,
        status: "ERROR",
        error: msg,
      });
    };

    const rec = resolveStudent(identifier);
    if (!rec) {
      fail(`Không tìm thấy học viên "${identifier}".`);
      continue;
    }
    if (assignedEnrollmentIds && !assignedEnrollmentIds.has(rec.id)) {
      fail(`Học viên ${rec.name} (${rec.code}) không thuộc quyền phụ trách của bạn.`, {
        enrollmentId: rec.id,
        studentName: rec.name,
        studentCode: rec.code,
      });
      continue;
    }
    if (!rec.activated) {
      fail(`Học viên ${rec.name} (${rec.code}) chưa đóng đủ Đợt 1 nên chưa thể nhập DAT.`, {
        enrollmentId: rec.id,
        studentName: rec.name,
        studentCode: rec.code,
      });
      continue;
    }

    const date = parseDateOnly(rawDate);
    if (!date) {
      fail(`Ngày chạy "${rawDate}" không hợp lệ (dùng YYYY-MM-DD hoặc DD/MM/YYYY).`, {
        enrollmentId: rec.id,
        studentName: rec.name,
        studentCode: rec.code,
      });
      continue;
    }

    const distanceKm = parseNumber(rawKm);
    if (distanceKm === null || Number.isNaN(distanceKm) || distanceKm < 0) {
      fail(`Số km "${rawKm}" phải là số >= 0.`, {
        enrollmentId: rec.id,
        studentName: rec.name,
        studentCode: rec.code,
        date,
      });
      continue;
    }

    const dayHours = rawDay === "" ? 0 : parseNumber(rawDay);
    const nightHours = rawNight === "" ? 0 : parseNumber(rawNight);
    if (dayHours === null || Number.isNaN(dayHours) || dayHours < 0) {
      fail(`Số giờ ban ngày "${rawDay}" phải là số >= 0.`, {
        enrollmentId: rec.id,
        studentName: rec.name,
        studentCode: rec.code,
        date,
        distanceKm,
      });
      continue;
    }
    if (nightHours === null || Number.isNaN(nightHours) || nightHours < 0) {
      fail(`Số giờ ban đêm "${rawNight}" phải là số >= 0.`, {
        enrollmentId: rec.id,
        studentName: rec.name,
        studentCode: rec.code,
        date,
        distanceKm,
        dayHours,
      });
      continue;
    }

    const totalHours = dayHours + nightHours;
    if (totalHours <= 0 || totalHours > 24) {
      fail(`Tổng số giờ (ngày + đêm = ${totalHours}) phải > 0 và <= 24 giờ.`, {
        enrollmentId: rec.id,
        studentName: rec.name,
        studentCode: rec.code,
        date,
        distanceKm,
        dayHours,
        nightHours,
      });
      continue;
    }

    const distanceMeters = Math.round(distanceKm * 1000);
    const durationSeconds = Math.round(totalHours * 3600);
    const nightSeconds = Math.round(nightHours * 3600);
    const dedupKey = `bulk-dat:${createHash("sha256")
      .update(JSON.stringify([rec.id, date, distanceMeters, durationSeconds, nightSeconds]))
      .digest("hex")}`;

    drafts.push({
      line,
      identifier,
      rec,
      date,
      distanceKm,
      distanceMeters,
      dayHours,
      nightHours,
      durationSeconds,
      nightSeconds,
      note,
      dedupKey,
    });
  }

  // Bước 2: Kiểm tra trùng lặp trong file và trong database
  const existingDedupKeys = new Set<string>();
  const allDedupKeys = [...new Set(drafts.map((d) => d.dedupKey))];
  for (let i = 0; i < allDedupKeys.length; i += 200) {
    const chunk = allDedupKeys.slice(i, i + 200);
    const { data: existRows } = await adminDb
      .from("du_lieu_dat_tho")
      .select("dedupKey")
      .in("dedupKey", chunk);
    for (const r of existRows ?? []) existingDedupKeys.add(r.dedupKey);
  }

  // Tải các phiên VERIFIED hiện có để tránh trùng khoảng thời gian (ràng buộc GiST dat_sessions_verified_overlap)
  const enrollIds = [...new Set(drafts.map((d) => d.rec.id))];
  const dates = [...new Set(drafts.map((d) => d.date))].sort();
  const intervalsByDay = new Map<string, [number, number][]>(); // key = `${enrollmentId}:${date}` -> [[startMs, endMs], ...]
  const dayBounds = new Map<string, [number, number]>(
    dates.map((date) => {
      const startMs = new Date(`${date}T00:00:00+07:00`).getTime();
      return [date, [startMs, startMs + 86_400_000]];
    }),
  );

  if (enrollIds.length > 0 && dates.length > 0) {
    const minUtc = new Date(dayBounds.get(dates[0])![0]).toISOString();
    const maxUtc = new Date(dayBounds.get(dates[dates.length - 1])![1]).toISOString();
    const toMs = (raw: string) =>
      new Date(raw.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(raw) ? raw : `${raw}Z`).getTime();
    for (let i = 0; i < enrollIds.length; i += 200) {
      const { data: existingSessions } = await adminDb
        .from("phien_chay_dat")
        .select("enrollmentId, startedAt, endedAt")
        .eq("verification", "VERIFIED")
        .in("enrollmentId", enrollIds.slice(i, i + 200))
        .gte("endedAt", minUtc)
        .lte("startedAt", maxUtc);

      for (const s of existingSessions ?? []) {
        const startMs = toMs(s.startedAt);
        const endMs = toMs(s.endedAt);
        for (const date of dates) {
          const [dayStartMs, dayEndMs] = dayBounds.get(date)!;
          if (startMs < dayEndMs && endMs > dayStartMs) {
            const dayKey = `${s.enrollmentId}:${date}`;
            const list = intervalsByDay.get(dayKey) ?? [];
            list.push([Math.max(startMs, dayStartMs), Math.min(endMs, dayEndMs)]);
            intervalsByDay.set(dayKey, list);
          }
        }
      }
    }
  }

  const seenInFile = new Set<string>();
  const validItems: ValidItem[] = [];
  let duplicateRows = 0;

  for (const d of drafts) {
    if (seenInFile.has(d.dedupKey) || existingDedupKeys.has(d.dedupKey)) {
      duplicateRows++;
      previewRows.push({
        line: d.line,
        identifier: d.identifier,
        enrollmentId: d.rec.id,
        studentName: d.rec.name,
        studentCode: d.rec.code,
        date: d.date,
        distanceKm: d.distanceKm,
        dayHours: d.dayHours,
        nightHours: d.nightHours,
        note: d.note,
        status: "DUPLICATE",
        error: seenInFile.has(d.dedupKey)
          ? "Dòng trùng lặp trong file."
          : "Dữ liệu này đã được nhập trước đó trong hệ thống.",
      });
      continue;
    }

    // Xếp khung giờ hợp lệ trong đủ 24 giờ của ngày VN (ưu tiên 07:00, hoặc chèn vào khoảng trống)
    const dayKey = `${d.rec.id}:${d.date}`;
    const [dayStartMs, dayEndMs] = dayBounds.get(d.date)!;
    const intervals = intervalsByDay.get(dayKey) ?? [];
    const slot = findFreeSlot(intervals, dayStartMs, dayEndMs, d.durationSeconds * 1000);

    if (!slot) {
      const msg = `Tổng thời gian các phiên trong ngày ${d.date} vượt quá khung giờ cho phép trong ngày.`;
      errors.push({ line: d.line, message: msg });
      previewRows.push({
        line: d.line,
        identifier: d.identifier,
        enrollmentId: d.rec.id,
        studentName: d.rec.name,
        studentCode: d.rec.code,
        date: d.date,
        distanceKm: d.distanceKm,
        dayHours: d.dayHours,
        nightHours: d.nightHours,
        note: d.note,
        status: "ERROR",
        error: msg,
      });
      continue;
    }

    const [startMs, endMs] = slot;
    intervals.push(slot);
    intervalsByDay.set(dayKey, intervals);
    seenInFile.add(d.dedupKey);
    validItems.push({
      line: d.line,
      identifier: d.identifier,
      enrollmentId: d.rec.id,
      studentName: d.rec.name,
      studentCode: d.rec.code,
      date: d.date,
      distanceMeters: d.distanceMeters,
      durationSeconds: d.durationSeconds,
      nightSeconds: d.nightSeconds,
      dayHours: d.dayHours,
      nightHours: d.nightHours,
      note: d.note,
      dedupKey: d.dedupKey,
      startedAt: new Date(startMs),
      endedAt: new Date(endMs),
      payload: {
        ma_hoc_vien: d.rec.code,
        ngay_chay: d.date,
        so_km: d.distanceKm,
        gio_ban_ngay: d.dayHours,
        gio_ban_dem: d.nightHours,
        ghi_chu: d.note,
      },
    });
    previewRows.push({
      line: d.line,
      identifier: d.identifier,
      enrollmentId: d.rec.id,
      studentName: d.rec.name,
      studentCode: d.rec.code,
      date: d.date,
      distanceKm: d.distanceKm,
      dayHours: d.dayHours,
      nightHours: d.nightHours,
      note: d.note,
      status: "VALID",
    });
  }

  errors.sort((a, b) => a.line - b.line);
  previewRows.sort((a, b) => a.line - b.line);

  if (step === "preview") {
    return NextResponse.json({
      totalRows: rawRows.length,
      validRows: validItems.length,
      duplicateRows,
      errorCount: errors.length,
      errors,
      rows: previewRows,
    });
  }

  // Bước 3: Bulk insert trực tiếp vào dat_sessions (VERIFIED + FILE -> cộng ngay vào tiến độ DAT)
  if (!validItems.length) {
    return NextResponse.json(
      {
        message: "Không có dòng hợp lệ mới nào để nhập.",
        totalRows: rawRows.length,
        importedRows: 0,
        duplicateRows,
        errorCount: errors.length,
        errors,
      },
      { status: 400 },
    );
  }

  const { data: job, error: jobErr } = await adminDb
    .from("phien_nhap_dat")
    .insert({
      source: "FILE",
      fileName: uploaded.name.slice(0, 200),
      totalRows: rawRows.length,
      createdById: actor.id,
      status: "PENDING",
    })
    .select("id")
    .single();

  if (jobErr || !job) {
    return NextResponse.json({ message: jobErr?.message ?? "Không tạo được phiên nhập DAT." }, { status: 500 });
  }

  const { data: insertedRaws, error: rawErr } = await adminDb
    .from("du_lieu_dat_tho")
    .upsert(
      validItems.map((item) => ({
        importJobId: job.id,
        dedupKey: item.dedupKey,
        payload: item.payload,
      })),
      { onConflict: "dedupKey", ignoreDuplicates: true },
    )
    .select("id, dedupKey");

  if (rawErr) {
    await adminDb
      .from("phien_nhap_dat")
      .update({
        status: "FAILED",
        errorRows: errors.length + validItems.length,
        errors: [...errors, { line: 0, message: rawErr.message }],
        finishedAt: new Date().toISOString(),
      })
      .eq("id", job.id);
    return NextResponse.json({ message: "Lỗi ghi bản ghi gốc DAT." }, { status: 500 });
  }

  const rawIdByKey = new Map((insertedRaws ?? []).map((r) => [r.dedupKey, r.id]));
  const nowIso = new Date().toISOString();
  const sessionsToInsert = validItems
    .filter((item) => rawIdByKey.has(item.dedupKey))
    .map((item) => ({
      rawRecordId: rawIdByKey.get(item.dedupKey)!,
      source: "FILE" as const,
      enrollmentId: item.enrollmentId,
      teacherId: teacherProfileId,
      startedAt: item.startedAt.toISOString(),
      endedAt: item.endedAt.toISOString(),
      distanceMeters: item.distanceMeters,
      durationSeconds: item.durationSeconds,
      nightSeconds: item.nightSeconds,
      verification: "VERIFIED" as const,
      verifiedById: actor.id,
      verifiedAt: nowIso,
    }));

  if (sessionsToInsert.length > 0) {
    const { error: sessErr } = await adminDb.from("phien_chay_dat").insert(sessionsToInsert);
    if (sessErr) {
      await adminDb
        .from("phien_nhap_dat")
        .update({
          status: "FAILED",
          errorRows: errors.length + sessionsToInsert.length,
          errors: [...errors, { line: 0, message: sessErr.message }],
          finishedAt: new Date().toISOString(),
        })
        .eq("id", job.id);
      return NextResponse.json(
        { message: `Lỗi ghi phiên DAT: ${sessErr.message}` },
        { status: 500 },
      );
    }
  }

  const importedRows = sessionsToInsert.length;
  const finalStatus = errors.length === 0 ? "COMPLETED" : importedRows > 0 ? "PARTIAL" : "FAILED";

  await adminDb
    .from("phien_nhap_dat")
    .update({
      status: finalStatus,
      importedRows,
      duplicateRows: duplicateRows + (validItems.length - importedRows),
      errorRows: errors.length,
      errors: errors.length ? errors : null,
      finishedAt: new Date().toISOString(),
    })
    .eq("id", job.id);

  await adminDb.from("nhat_ky_thao_tac").insert({
    actorId: actor.id,
    action: "BULK_IMPORT_DAT_EXCEL",
    entity: "DatImportJob",
    entityId: String(job.id),
    ip: actor.ip,
    after: {
      fileName: uploaded.name.slice(0, 200),
      role: actor.role,
      importedRows,
      duplicateRows,
      errorRows: errors.length,
    },
  });

  return NextResponse.json(
    {
      jobId: job.id,
      status: finalStatus,
      totalRows: rawRows.length,
      importedRows,
      duplicateRows,
      errorCount: errors.length,
      errors,
    },
    { status: 201 },
  );
}
