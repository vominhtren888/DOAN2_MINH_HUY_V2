import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { xacThucPhienServer } from "../_auth";
import { parseCsv, parseXlsx } from "../_spreadsheet";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const SO_DONG_TOI_DA = 5000;

type DongNguonDat = { line: number; data: Record<string, string> };
type LoiDong = { line: number; message: string };

type GiaTriDat = {
  startedAt: Date;
  endedAt: Date;
  distanceMeters: number;
  durationSeconds: number;
  nightSeconds: number | null;
};

type DongDat = GiaTriDat & {
  line: number;
  externalRef: string | null;
  enrollmentId: number | null;
  email: string | null;
  plate: string | null;
  deviceCode: string | null;
  payload: Record<string, string>;
};

type DaDoiChieu = Omit<DongDat, "enrollmentId"> & {
  enrollmentId: number;
  studentName: string;
  vehicleId: number | null;
  deviceId: number | null;
  dedupKey: string;
  fingerprint: string;
  duplicate: "FILE" | "DATABASE" | null;
};

const ISO_RE =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;
const DMY_RE = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2})(?::(\d{2}))?$/;

function docThoiGian(text: string): Date | null {
  const iso = ISO_RE.exec(text);
  const dmy = iso ? null : DMY_RE.exec(text);
  if (!iso && !dmy) return null;
  const [y, mo, d, h, mi, s = "00", tz = "+07:00"] = iso
    ? iso.slice(1)
    : [dmy![3], dmy![2], dmy![1], dmy![4], dmy![5], dmy![6]];
  const pad = (x: string) => x.padStart(2, "0");
  const days = new Date(Date.UTC(+y, +mo, 0)).getUTCDate();
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > days || +h > 23 || +mi > 59 || +s > 59) return null;
  return new Date(`${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${mi}:${pad(s)}${tz}`);
}

const docSo = (text: string) =>
  text === "" ? null : Number(text.includes(".") ? text : text.replace(",", "."));

function kiemTraGiaTri(v: GiaTriDat): string | null {
  const span = (v.endedAt.getTime() - v.startedAt.getTime()) / 1000;
  if (span <= 0) return "Giờ kết thúc phải sau giờ bắt đầu";
  if (span > 24 * 3600) return "Một phiên không quá 24 giờ";
  if (v.distanceMeters < 0) return "Quãng đường không được âm";
  if (v.durationSeconds <= 0 || v.durationSeconds > span) {
    return "Thời gian lái phải lớn hơn 0 và không vượt quá khoảng bắt đầu - kết thúc";
  }
  if (v.nightSeconds !== null && (v.nightSeconds < 0 || v.nightSeconds > v.durationSeconds)) {
    return "Thời gian ban đêm không hợp lệ";
  }
  return null;
}

function tuBang(table: string[][]): DongNguonDat[] {
  const headers = (table[0] ?? []).map((h) => h.trim().toLowerCase());
  const missing = ["bat_dau", "ket_thuc", "quang_duong_km"].filter((c) => !headers.includes(c));
  if (!headers.includes("ma_ghi_danh") && !headers.includes("email_hoc_vien")) {
    missing.push("ma_ghi_danh hoặc email_hoc_vien");
  }
  if (missing.length) throw new Error(`Thiếu cột: ${missing.join(", ")}`);

  const rows = table
    .map((cells, i) => ({
      line: i + 1,
      data: Object.fromEntries(
        headers.flatMap((h, c) => (h ? [[h, (cells[c] ?? "").trim()]] : [])),
      ),
    }))
    .slice(1)
    .filter((row) => Object.values(row.data).some(Boolean));

  if (rows.length > SO_DONG_TOI_DA) {
    throw new Error(`Mỗi file tối đa ${SO_DONG_TOI_DA} dòng`);
  }
  return rows;
}

function chuanHoaDong({ line, data }: DongNguonDat): DongDat | LoiDong {
  const get = (key: string) => data[key] ?? "";
  const fail = (message: string): LoiDong => ({ line, message });

  const enrollmentId = get("ma_ghi_danh") ? Number(get("ma_ghi_danh")) : null;
  if (enrollmentId !== null && !(Number.isInteger(enrollmentId) && enrollmentId > 0)) {
    return fail("Mã ghi danh không hợp lệ");
  }
  const email = get("email_hoc_vien").toLowerCase() || null;
  if (enrollmentId === null && !email) return fail("Thiếu mã ghi danh hoặc email học viên");

  const startedAt = docThoiGian(get("bat_dau"));
  const endedAt = docThoiGian(get("ket_thuc"));
  if (!startedAt || !endedAt) {
    return fail("Thời gian phải dạng YYYY-MM-DD HH:mm hoặc dd/MM/yyyy HH:mm");
  }

  const km = docSo(get("quang_duong_km"));
  const minutes = docSo(get("thoi_gian_phut"));
  const night = docSo(get("ban_dem_phut"));
  if (km === null || Number.isNaN(km)) return fail("Quãng đường (km) không hợp lệ");
  if (Number.isNaN(minutes) || Number.isNaN(night)) return fail("Số phút không hợp lệ");

  const values: GiaTriDat = {
    startedAt,
    endedAt,
    distanceMeters: Math.round(km * 1000),
    durationSeconds:
      minutes === null
        ? Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)
        : Math.round(minutes * 60),
    nightSeconds: night === null ? null : Math.round(night * 60),
  };

  const problem = kiemTraGiaTri(values);
  if (problem) return fail(problem);

  return {
    line,
    externalRef: get("ma_ban_ghi") || null,
    enrollmentId,
    email,
    plate: get("bien_so").toUpperCase() || null,
    deviceCode: get("ma_thiet_bi") || null,
    ...values,
    payload: data,
  };
}

function tinhDedupKey(
  scope: string,
  externalRef: string | null,
  enrollmentId: number,
  v: GiaTriDat,
): string {
  if (externalRef) return `${scope}:ref:${externalRef}`;
  const content = [
    enrollmentId,
    v.startedAt.toISOString(),
    v.endedAt.toISOString(),
    v.distanceMeters,
  ];
  return `${scope}:hash:${createHash("sha256").update(JSON.stringify(content)).digest("hex")}`;
}

function taoFingerprint(
  enrollmentId: number,
  startedIso: string,
  endedIso: string,
  distanceMeters: number,
  durationSeconds: number,
  nightSeconds: number | null,
): string {
  return JSON.stringify([
    enrollmentId,
    new Date(startedIso).getTime(),
    new Date(endedIso).getTime(),
    distanceMeters,
    durationSeconds,
    nightSeconds ?? null,
  ]);
}

function docBangTuFile(fileName: string, buffer: Buffer): DongNguonDat[] {
  const ext = fileName.toLowerCase().split(".").pop();
  if (ext === "csv") return tuBang(parseCsv(buffer.toString("utf8")));
  if (ext === "xlsx") return tuBang(parseXlsx(buffer));
  throw new Error("Chỉ nhận file .csv hoặc .xlsx");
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
    return NextResponse.json({ message: "Chưa chọn file" }, { status: 400 });
  }
  if (uploaded.size > MAX_FILE_BYTES) {
    return NextResponse.json({ message: "File quá lớn (tối đa 5 MB)." }, { status: 413 });
  }

  const url = new URL(req.url);
  const rawStep = (url.searchParams.get("step") ?? String(form.get("step") ?? "commit")).toLowerCase();
  const step: "preview" | "commit" = rawStep === "preview" ? "preview" : "commit";

  const hasProviderParam = form.has("providerId") || url.searchParams.has("providerId");
  const rawProvider = String(form.get("providerId") ?? url.searchParams.get("providerId") ?? "").trim();

  let providerId: number | null = null;
  if (hasProviderParam) {
    const parsedId = Number(rawProvider);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return NextResponse.json({ message: "Nguồn DAT không có hoặc đã ngừng" }, { status: 400 });
    }
    const { data: provider } = await adminDb
      .from("nha_cung_cap_dat")
      .select("id, isActive")
      .eq("id", parsedId)
      .maybeSingle();
    if (!provider?.isActive) {
      return NextResponse.json({ message: "Nguồn DAT không có hoặc đã ngừng" }, { status: 400 });
    }
    providerId = provider.id;
  } else {
    const { data: firstActive } = await adminDb
      .from("nha_cung_cap_dat")
      .select("id")
      .eq("isActive", true)
      .order("id", { ascending: true })
      .limit(1)
      .maybeSingle();
    providerId = firstActive?.id ?? null;
  }

  let source: DongNguonDat[];
  try {
    const buffer = Buffer.from(await uploaded.arrayBuffer());
    source = docBangTuFile(uploaded.name, buffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không đọc được file DAT";
    return NextResponse.json({ message }, { status: 400 });
  }

  const errors: LoiDong[] = [];
  const normalizedRows: DongDat[] = [];
  for (const r of source) {
    const n = chuanHoaDong(r);
    if ("message" in n) errors.push(n);
    else normalizedRows.push(n);
  }

  const uniqueNums = (vals: (number | null)[]) => [
    ...new Set(vals.filter((x): x is number => x !== null)),
  ];
  const uniqueStrs = (vals: (string | null)[]) => [
    ...new Set(vals.filter((x): x is string => x !== null && x.length > 0)),
  ];

  const wantedEnrollmentIds = uniqueNums(normalizedRows.map((r) => r.enrollmentId));
  const wantedEmails = uniqueStrs(normalizedRows.map((r) => r.email));
  const wantedPlates = uniqueStrs(normalizedRows.map((r) => r.plate));
  const wantedDeviceCodes = uniqueStrs(normalizedRows.map((r) => r.deviceCode));

  type EnrollmentLookup = { id: number; email: string; name: string };
  const enrollmentMap = new Map<number, EnrollmentLookup>();

  if (wantedEnrollmentIds.length > 0) {
    const { data: byIds } = await adminDb
      .from("ghi_danh")
      .select("id, student_profiles:ho_so_hoc_vien!inner(users:nguoi_dung!inner(email, name))")
      .in("id", wantedEnrollmentIds);
    for (const row of (byIds ?? []) as unknown as {
      id: number;
      student_profiles: { users: { email: string; name: string } };
    }[]) {
      enrollmentMap.set(row.id, {
        id: row.id,
        email: row.student_profiles.users.email.toLowerCase(),
        name: row.student_profiles.users.name,
      });
    }
  }

  if (wantedEmails.length > 0) {
    const { data: byEmails } = await adminDb
      .from("ghi_danh")
      .select("id, student_profiles:ho_so_hoc_vien!inner(users:nguoi_dung!inner(email, name))")
      .in("student_profiles.users.email", wantedEmails);
    for (const row of (byEmails ?? []) as unknown as {
      id: number;
      student_profiles: { users: { email: string; name: string } };
    }[]) {
      enrollmentMap.set(row.id, {
        id: row.id,
        email: row.student_profiles.users.email.toLowerCase(),
        name: row.student_profiles.users.name,
      });
    }
  }

  const allEnrollments = [...enrollmentMap.values()];

  const { data: vehiclesData } = wantedPlates.length
    ? await adminDb.from("xe_tap_lai").select("id, plate").in("plate", wantedPlates)
    : { data: [] as { id: number; plate: string }[] };
  const vehicles = vehiclesData ?? [];

  const { data: devicesData } =
    wantedDeviceCodes.length && providerId !== null
      ? await adminDb
          .from("thiet_bi_dat")
          .select("id, code")
          .eq("providerId", providerId)
          .in("code", wantedDeviceCodes)
      : { data: [] as { id: number; code: string }[] };
  const devices = devicesData ?? [];

  const scope = String(providerId ?? 0);
  const candidates: DaDoiChieu[] = [];

  for (const row of normalizedRows) {
    const found = allEnrollments.filter((e) =>
      row.enrollmentId !== null ? e.id === row.enrollmentId : e.email === row.email,
    );
    const enrollment = found.length === 1 ? found[0] : undefined;
    const vehicle = row.plate ? vehicles.find((v) => v.plate.toUpperCase() === row.plate) : undefined;
    const device = row.deviceCode ? devices.find((d) => d.code === row.deviceCode) : undefined;

    const message = !enrollment
      ? found.length > 1
        ? "Học viên có nhiều ghi danh, cần cột ma_ghi_danh"
        : "Không tìm thấy ghi danh hoặc học viên"
      : row.email && enrollment.email !== row.email
        ? "Email không khớp mã ghi danh"
        : row.plate && !vehicle
          ? "Không có xe biển số này"
          : row.deviceCode && !device
            ? "Thiết bị không thuộc nguồn đã chọn"
            : null;

    if (message || !enrollment) {
      errors.push({ line: row.line, message: message! });
      continue;
    }

    candidates.push({
      ...row,
      enrollmentId: enrollment.id,
      studentName: enrollment.name,
      // Không suy ra xe từ thiết bị: thiết bị có thể đã chuyển xe sau phiên này
      vehicleId: vehicle?.id ?? null,
      deviceId: device?.id ?? null,
      dedupKey: tinhDedupKey(scope, row.externalRef, enrollment.id, row),
      fingerprint: taoFingerprint(
        enrollment.id,
        row.startedAt.toISOString(),
        row.endedAt.toISOString(),
        row.distanceMeters,
        row.durationSeconds,
        row.nightSeconds,
      ),
      duplicate: null,
    });
  }

  // Kiểm tra dedupKey: trùng nội dung thì bỏ qua (không ghi đè); trùng dedupKey nhưng khác nội dung thì đưa vào mảng errors
  const dedupKeys = uniqueStrs(candidates.map((c) => c.dedupKey));
  const existingFingerprints = new Map<string, string>();

  if (dedupKeys.length > 0) {
    const { data: existingRaws } = await adminDb
      .from("du_lieu_dat_tho")
      .select(
        "dedupKey, payload, dat_sessions:phien_chay_dat(enrollmentId, startedAt, endedAt, distanceMeters, durationSeconds, nightSeconds)",
      )
      .in("dedupKey", dedupKeys);

    for (const raw of (existingRaws ?? []) as unknown as {
      dedupKey: string;
      payload: Record<string, string> | null;
      dat_sessions:
        | {
            enrollmentId: number;
            startedAt: string;
            endedAt: string;
            distanceMeters: number;
            durationSeconds: number;
            nightSeconds: number | null;
          }
        | {
            enrollmentId: number;
            startedAt: string;
            endedAt: string;
            distanceMeters: number;
            durationSeconds: number;
            nightSeconds: number | null;
          }[]
        | null;
    }[]) {
      const sess = Array.isArray(raw.dat_sessions) ? raw.dat_sessions[0] : raw.dat_sessions;
      if (sess) {
        existingFingerprints.set(
          raw.dedupKey,
          taoFingerprint(
            sess.enrollmentId,
            sess.startedAt.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(sess.startedAt)
              ? sess.startedAt
              : `${sess.startedAt}Z`,
            sess.endedAt.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(sess.endedAt)
              ? sess.endedAt
              : `${sess.endedAt}Z`,
            sess.distanceMeters,
            sess.durationSeconds,
            sess.nightSeconds,
          ),
        );
      } else {
        existingFingerprints.set(raw.dedupKey, JSON.stringify(raw.payload ?? {}));
      }
    }
  }

  const matched: DaDoiChieu[] = [];
  const seenInFile = new Map<string, string>();

  for (const item of candidates) {
    if (existingFingerprints.has(item.dedupKey)) {
      const dbFp = existingFingerprints.get(item.dedupKey)!;
      if (dbFp !== item.fingerprint && dbFp !== JSON.stringify(item.payload)) {
        errors.push({
          line: item.line,
          message: "Trùng mã bản ghi (dedupKey) nhưng nội dung khác dữ liệu gốc đã lưu",
        });
        continue;
      }
      item.duplicate = "DATABASE";
      matched.push(item);
      continue;
    }

    if (seenInFile.has(item.dedupKey)) {
      const fileFp = seenInFile.get(item.dedupKey)!;
      if (fileFp !== item.fingerprint) {
        errors.push({
          line: item.line,
          message: "Trùng mã bản ghi (dedupKey) trong file nhưng nội dung khác dòng trước",
        });
        continue;
      }
      item.duplicate = "FILE";
      matched.push(item);
      continue;
    }

    seenInFile.set(item.dedupKey, item.fingerprint);
    matched.push(item);
  }

  errors.sort((a, b) => a.line - b.line);

  if (step === "preview") {
    return NextResponse.json({
      totalRows: source.length,
      readyRows: matched.filter((m) => !m.duplicate).length,
      duplicateRows: matched.filter((m) => m.duplicate).length,
      errors,
      rows: matched.map((m) => ({
        line: m.line,
        externalRef: m.externalRef,
        enrollmentId: m.enrollmentId,
        studentName: m.studentName,
        vehicleId: m.vehicleId,
        deviceId: m.deviceId,
        startedAt: m.startedAt.toISOString(),
        endedAt: m.endedAt.toISOString(),
        distanceMeters: m.distanceMeters,
        durationSeconds: m.durationSeconds,
        nightSeconds: m.nightSeconds,
        duplicate: m.duplicate,
      })),
    });
  }

  const fresh = matched.filter((m) => !m.duplicate);
  const fileName = uploaded.name.slice(0, 200);

  const { data: job, error: jobCreateErr } = await adminDb
    .from("phien_nhap_dat")
    .insert({
      source: "FILE",
      providerId,
      fileName,
      totalRows: source.length,
      createdById: actor.id,
      status: "PENDING",
    })
    .select("id")
    .single();

  if (jobCreateErr || !job) {
    return NextResponse.json(
      { message: jobCreateErr?.message ?? "Không tạo được phiên nhập DAT." },
      { status: 500 },
    );
  }

  let insertedRaws: { id: number; dedupKey: string }[] = [];
  if (fresh.length > 0) {
    const { data: rawsData, error: rawErr } = await adminDb
      .from("du_lieu_dat_tho")
      .upsert(
        fresh.map((m) => ({
          importJobId: job.id,
          externalRef: m.externalRef,
          dedupKey: m.dedupKey,
          payload: m.payload,
        })),
        { onConflict: "dedupKey", ignoreDuplicates: true },
      )
      .select("id, dedupKey");

    if (rawErr) {
      await adminDb
        .from("phien_nhap_dat")
        .update({
          status: "FAILED",
          errorRows: errors.length + fresh.length,
          errors: [...errors, { line: 0, message: rawErr.message }],
          finishedAt: new Date().toISOString(),
        })
        .eq("id", job.id);
      return NextResponse.json({ message: "Lỗi ghi bản ghi gốc DAT." }, { status: 500 });
    }
    insertedRaws = rawsData ?? [];
  }

  const rawIdByKey = new Map(insertedRaws.map((r) => [r.dedupKey, r.id]));
  const sessionsToInsert = fresh
    .filter((m) => rawIdByKey.has(m.dedupKey))
    .map((m) => ({
      rawRecordId: rawIdByKey.get(m.dedupKey)!,
      source: "FILE" as const,
      enrollmentId: m.enrollmentId,
      vehicleId: m.vehicleId,
      deviceId: m.deviceId,
      startedAt: m.startedAt.toISOString(),
      endedAt: m.endedAt.toISOString(),
      distanceMeters: m.distanceMeters,
      durationSeconds: m.durationSeconds,
      nightSeconds: m.nightSeconds,
      verification: "UNVERIFIED" as const,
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
      return NextResponse.json({ message: "Lỗi ghi phiên DAT từ bản ghi gốc." }, { status: 500 });
    }
  }

  const importedRows = sessionsToInsert.length;
  const duplicateRows = matched.length - importedRows;
  const errorRows = errors.length;
  const status = !errorRows ? "COMPLETED" : importedRows > 0 ? "PARTIAL" : "FAILED";

  const { data: savedJob, error: updateErr } = await adminDb
    .from("phien_nhap_dat")
    .update({
      status,
      importedRows,
      duplicateRows,
      errorRows,
      errors: errors.length ? errors : null,
      finishedAt: new Date().toISOString(),
    })
    .eq("id", job.id)
    .select("id, source, providerId, fileName, totalRows, importedRows, duplicateRows, errorRows, errors, status, createdById, createdAt, updatedAt, finishedAt")
    .single();

  if (updateErr || !savedJob) {
    return NextResponse.json({ message: "Không cập nhật được kết quả job DAT." }, { status: 500 });
  }

  await adminDb.from("nhat_ky_thao_tac").insert({
    actorId: actor.id,
    action: "IMPORT_DAT_FILE",
    entity: "DatImportJob",
    entityId: String(job.id),
    ip: actor.ip,
    after: {
      providerId,
      fileName: savedJob.fileName,
      source: "FILE",
      status,
      importedRows,
      duplicateRows,
      errorRows,
    },
  });

  // Cột timestamp không múi giờ (UTC): trả ISO có Z như API cũ
  const iso = (v: string | null) => (v ? new Date(`${v}Z`).toISOString() : v);
  return NextResponse.json(
    { ...savedJob, createdAt: iso(savedJob.createdAt), updatedAt: iso(savedJob.updatedAt), finishedAt: iso(savedJob.finishedAt) },
    { status: 201 },
  );
}
