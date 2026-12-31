import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseNum(v: unknown, fallback = 0): number {
  if (v === undefined || v === null || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : Number.NaN;
}

/**
 * Tạo một khoảng thời gian 1 phút không chồng lấn trên `cutoffDate` (giờ Việt Nam)
 * để thỏa mãn ràng buộc GiST `dat_sessions_verified_overlap` của bảng `phien_chay_dat`.
 */
function pickFreeSlotUtc(
  cutoffDate: string,
  existing: { startedAt: string; endedAt: string }[],
): { startedAt: string; endedAt: string } {
  // Bắt đầu từ 08:00:00+07:00 = 01:00:00Z cùng ngày
  const baseMs = new Date(`${cutoffDate}T08:00:00+07:00`).getTime();
  const ranges = existing.map((r) => ({
    start: new Date(r.startedAt.endsWith("Z") ? r.startedAt : `${r.startedAt}Z`).getTime(),
    end: new Date(r.endedAt.endsWith("Z") ? r.endedAt : `${r.endedAt}Z`).getTime(),
  }));

  for (let i = 0; i < 600; i++) {
    const startMs = baseMs + i * 120_000; // mỗi bước cách nhau 2 phút
    const endMs = startMs + 60_000; // độ dài mốc đại diện 1 phút
    const overlaps = ranges.some((r) => r.start < endMs && r.end > startMs);
    if (!overlaps) {
      return {
        startedAt: new Date(startMs).toISOString().replace("Z", ""),
        endedAt: new Date(endMs).toISOString().replace("Z", ""),
      };
    }
  }
  const fallbackStart = Date.now();
  return {
    startedAt: new Date(fallbackStart).toISOString().replace("Z", ""),
    endedAt: new Date(fallbackStart + 60_000).toISOString().replace("Z", ""),
  };
}

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["TEACHER", "ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const enrollmentId = Number(body.enrollmentId);
  const totalKm = parseNum(body.totalKm, Number.NaN);
  const totalHoursPart = parseNum(body.totalHours, 0);
  const totalMinutesPart = parseNum(body.totalMinutes, 0);
  const nightHours = parseNum(body.nightHours, 0);
  const nightMinutes =
    body.nightMinutes === undefined || body.nightMinutes === null || body.nightMinutes === ""
      ? 0
      : parseNum(body.nightMinutes, Number.NaN);
  const autoCarHours =
    body.autoCarHours === undefined || body.autoCarHours === null || body.autoCarHours === ""
      ? null
      : parseNum(body.autoCarHours, Number.NaN);
  const cutoffDate = String(body.cutoffDate ?? "").trim();
  const schoolApproved = body.schoolApproved === true;
  const note = String(body.note ?? "").trim().slice(0, 500) || null;

  if (!Number.isInteger(enrollmentId) || enrollmentId <= 0) {
    return NextResponse.json({ message: "Thiếu thông tin học viên." }, { status: 400 });
  }
  if (!Number.isFinite(totalKm) || totalKm < 0 || totalKm > 10000) {
    return NextResponse.json({ message: "Tổng quãng đường (km) phải từ 0 đến 10.000." }, { status: 400 });
  }
  if (!Number.isFinite(totalHoursPart) || totalHoursPart < 0 || totalHoursPart > 500) {
    return NextResponse.json({ message: "Số giờ không hợp lệ." }, { status: 400 });
  }
  if (!Number.isFinite(totalMinutesPart) || totalMinutesPart < 0 || totalMinutesPart >= 60) {
    return NextResponse.json({ message: "Số phút phải nằm trong khoảng 0 đến 59." }, { status: 400 });
  }
  if (!Number.isFinite(nightHours) || nightHours < 0) {
    return NextResponse.json({ message: "Thời gian chạy ban đêm không hợp lệ." }, { status: 400 });
  }
  if (!Number.isFinite(nightMinutes) || nightMinutes < 0 || nightMinutes >= 60) {
    return NextResponse.json({ message: "Số phút chạy ban đêm phải nằm trong khoảng 0 đến 59." }, { status: 400 });
  }
  if (autoCarHours !== null && (!Number.isFinite(autoCarHours) || autoCarHours < 0)) {
    return NextResponse.json({ message: "Số giờ chạy xe tự động không hợp lệ." }, { status: 400 });
  }
  if (!DATE_RE.test(cutoffDate)) {
    return NextResponse.json({ message: "Ngày chốt số liệu không đúng định dạng YYYY-MM-DD." }, { status: 400 });
  }

  const addMeters = Math.round(totalKm * 1000);
  const addSeconds = Math.round(totalHoursPart * 3600 + totalMinutesPart * 60);
  const addNightSeconds = Math.round(nightHours * 3600 + nightMinutes * 60);

  if (addMeters === 0 && addSeconds === 0) {
    return NextResponse.json(
      { message: "Vui lòng nhập số km hoặc thời gian chạy thêm lớn hơn 0." },
      { status: 400 },
    );
  }
  if (addNightSeconds > addSeconds) {
    return NextResponse.json(
      { message: "Thời gian chạy ban đêm cộng thêm (tính nằm trong tổng thời gian buổi này) không được lớn hơn thời gian chạy thêm." },
      { status: 400 },
    );
  }
  if (autoCarHours !== null && Math.round(autoCarHours * 3600) > addSeconds) {
    return NextResponse.json(
      { message: "Số giờ chạy xe tự động cộng thêm không được lớn hơn thời gian chạy thêm." },
      { status: 400 },
    );
  }

  // Kiểm tra ghi danh tồn tại
  const { data: enr } = await db
    .from("ghi_danh")
    .select("id, status, ho_so_hoc_vien(userId)")
    .eq("id", enrollmentId)
    .maybeSingle();

  if (!enr) {
    return NextResponse.json({ message: "Không tìm thấy hồ sơ ghi danh của học viên." }, { status: 404 });
  }

  let teacherId: number | null = null;
  if (auth.actor.role === "TEACHER") {
    const { data: gv } = await db
      .from("ho_so_giao_vien")
      .select("id")
      .eq("userId", auth.actor.id)
      .maybeSingle();
    if (!gv) {
      return NextResponse.json({ message: "Không tìm thấy hồ sơ giáo viên." }, { status: 403 });
    }
    teacherId = gv.id;

    const { data: assign } = await db
      .from("phan_cong_giao_vien")
      .select("id")
      .eq("enrollmentId", enrollmentId)
      .eq("teacherId", teacherId)
      .is("endedAt", null)
      .maybeSingle();
    if (!assign) {
      return NextResponse.json(
        { message: "Bạn không phụ trách học viên này hoặc phân công đã kết thúc." },
        { status: 403 },
      );
    }

    const { data: activated } = await db.rpc("ghi_danh_da_kich_hoat", { enrollment_id: enrollmentId });
    if (!activated) {
      return NextResponse.json(
        { message: "Học viên chưa kích hoạt học phí nên chưa thể cập nhật DAT." },
        { status: 403 },
      );
    }
  }

  // Đọc các phiên VERIFIED hiện có để CỘNG DỒN (không ghi đè / không hủy phiên cũ)
  const { data: verifiedRows, error: readErr } = await db
    .from("phien_chay_dat")
    .select("id, source, startedAt, endedAt, distanceMeters, durationSeconds, nightSeconds")
    .eq("enrollmentId", enrollmentId)
    .eq("verification", "VERIFIED");

  if (readErr) {
    return NextResponse.json({ message: "Không tải được dữ liệu DAT hiện có." }, { status: 500 });
  }

  const rows = verifiedRows ?? [];
  const curMeters = rows.reduce((acc, r) => acc + (r.distanceMeters ?? 0), 0);
  const curSeconds = rows.reduce((acc, r) => acc + (r.durationSeconds ?? 0), 0);
  const curNightSeconds = rows.reduce((acc, r) => acc + (r.nightSeconds ?? 0), 0);

  const newTotalMeters = curMeters + addMeters;
  const newTotalSeconds = curSeconds + addSeconds;
  const newTotalNightSeconds = curNightSeconds + addNightSeconds;
  const newTotalKm = Number((newTotalMeters / 1000).toFixed(1));
  const newTotalHoursDec = Number((newTotalSeconds / 3600).toFixed(2));
  const newNightHoursDec = Number((newTotalNightSeconds / 3600).toFixed(2));

  const nowIso = new Date().toISOString().replace("Z", "");
  const payload = {
    mode: "ADD",
    cutoffDate,
    addedKm: totalKm,
    addedHours: totalHoursPart,
    addedMinutes: totalMinutesPart,
    addedNightHours: nightHours,
    addedNightMinutes: nightMinutes,
    previousKm: Number((curMeters / 1000).toFixed(1)),
    newTotalKm,
    newTotalSeconds,
    newTotalNightSeconds,
    autoCarHours,
    schoolApproved,
    note,
    enteredById: auth.actor.id,
    origin: schoolApproved
      ? `Cộng dồn DAT (+${totalKm} km, trường đã duyệt, ngày ${cutoffDate})`
      : `Cộng dồn DAT (+${totalKm} km, ngày ${cutoffDate})`,
  };

  const slot = pickFreeSlotUtc(cutoffDate, rows);

  const { data: job, error: jobErr } = await db
    .from("phien_nhap_dat")
    .insert({
      source: "MANUAL",
      status: "COMPLETED",
      totalRows: 1,
      importedRows: 1,
      createdById: auth.actor.id,
      finishedAt: nowIso,
    })
    .select("id")
    .single();

  if (jobErr || !job) {
    return NextResponse.json({ message: "Không tạo được phiên cập nhật DAT." }, { status: 500 });
  }

  const dedupKey = createHash("md5")
    .update(`ADD|${enrollmentId}|${Date.now()}|${addMeters}|${addSeconds}|${addNightSeconds}`)
    .digest("hex");

  const { data: raw, error: rawErr } = await db
    .from("du_lieu_dat_tho")
    .insert({
      importJobId: job.id,
      dedupKey,
      payload,
    })
    .select("id")
    .single();

  if (rawErr || !raw) {
    return NextResponse.json({ message: "Không lưu được dữ liệu gốc DAT." }, { status: 500 });
  }

  const { error: sessErr } = await db.from("phien_chay_dat").insert({
    rawRecordId: raw.id,
    source: "MANUAL",
    enrollmentId,
    teacherId,
    startedAt: slot.startedAt,
    endedAt: slot.endedAt,
    distanceMeters: addMeters,
    durationSeconds: addSeconds,
    nightSeconds: addNightSeconds,
    verification: "VERIFIED",
    verifiedById: auth.actor.id,
    verifiedAt: nowIso,
  });

  if (sessErr) {
    return NextResponse.json({ message: `Không lưu được phiên DAT: ${sessErr.message}` }, { status: 500 });
  }

  try {
    await db.from("nhat_ky_thao_tac").insert({
      actorId: auth.actor.id,
      action: "ADD_DAT_PROGRESS",
      entity: "DatSession",
      entityId: String(enrollmentId),
      after: payload,
      ip: auth.actor.ip,
    });
  } catch {
    // Không chặn kết quả chính
  }

  return NextResponse.json({
    ok: true,
    enrollmentId,
    addedKm: totalKm,
    totalKm: newTotalKm,
    totalSeconds: newTotalSeconds,
    nightHours: newNightHoursDec,
    autoCarHours,
    cutoffDate,
    schoolApproved,
    message: `Đã cộng dồn +${totalKm} km (tổng mới: ${newTotalKm.toLocaleString("vi-VN")} km · ${newTotalHoursDec.toLocaleString("vi-VN")} giờ · ${newNightHoursDec.toLocaleString("vi-VN")} giờ đêm) cho học viên.`,
  });
}
