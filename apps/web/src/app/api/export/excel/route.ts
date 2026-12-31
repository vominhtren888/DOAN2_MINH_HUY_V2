import { NextResponse } from "next/server";
import { xacThucPhienServer } from "../../dat/_auth";
import { buildXlsx, type CellScalar } from "../../dat/_spreadsheet";

const TRAINING_STATUS_VI: Record<string, string> = {
  STUDYING: "Đang học",
  GRADUATED: "Tốt nghiệp",
  RESERVED: "Bảo lưu",
  DROPPED: "Nghỉ học",
};

const TRANSMISSION_VI: Record<string, string> = {
  AUTO: "Số tự động",
  MANUAL: "Số sàn",
};

const round1 = (n: number) => Math.round(n * 10) / 10;

function extractCohort(cls: { code: string; name: string } | null | undefined): { key: string; label: string } {
  if (cls?.name) {
    const m = cls.name.match(/^(Khóa\s+\d+)/i);
    if (m) return { key: `khoa-${m[1].replace(/\D+/g, "")}`, label: m[1] };
    return { key: `class-${cls.code}`, label: cls.name };
  }
  return { key: "chua-xep-khoa", label: "Chưa xếp khóa" };
}

const vnNowLabel = () =>
  new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());

export async function GET(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN", "TEACHER"]);
  if (!auth.ok) return auth.response;
  const { actor, userDb: db } = auth;

  const url = new URL(req.url);
  const kind = (url.searchParams.get("kind") ?? "students").toLowerCase() === "dat" ? "dat" : "students";
  if (actor.role === "TEACHER" && kind === "students") {
    return NextResponse.json(
      { message: "Chỉ Quản trị viên mới có quyền xuất Excel danh sách học viên." },
      { status: 403 },
    );
  }
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = (url.searchParams.get("status") ?? "").trim().toUpperCase();
  const licenseFilter = (url.searchParams.get("license") ?? "").trim().toUpperCase();
  const khoaFilter = (url.searchParams.get("khoa") ?? "").trim();

  // Xác định phạm vi học viên theo vai trò
  let teacherEnrollmentIds: Set<number> | null = null;
  if (actor.role === "TEACHER") {
    const { data: tp } = await db
      .from("ho_so_giao_vien")
      .select("id")
      .eq("userId", actor.id)
      .maybeSingle();
    if (!tp) {
      return NextResponse.json({ message: "Không tìm thấy hồ sơ giáo viên." }, { status: 403 });
    }
    const { data: myAssigns } = await db
      .from("phan_cong_giao_vien")
      .select("enrollmentId")
      .eq("teacherId", tp.id)
      .is("endedAt", null);
    teacherEnrollmentIds = new Set((myAssigns ?? []).map((a) => a.enrollmentId));
  }

  const [{ data: enrollData, error: enrollErr }, { data: coursesData }, { data: installmentsData }, { data: datReqData }] =
    await Promise.all([
      db
        .from("ghi_danh")
        .select(
          "id, status, registrationId, classId, classes:lop_hoc!enrollments_classId_fkey(code, name), student_profiles:ho_so_hoc_vien(users:nguoi_dung(name, email)), registrations:ho_so_dang_ky(id, code, fullName, phone, email, courseId, feeSchedule, status)",
        )
        .order("id", { ascending: false }),
      db.from("khoa_hoc").select("id, licenseClassCode, transmission, tuition"),
      db.from("dot_dong_hoc_phi").select("courseId, order, amount").order("order", { ascending: true }),
      db.from("dinh_muc_dat").select("licenseClassCode, transmission, minKm, minHours, requiresNight"),
    ]);

  if (enrollErr) {
    return NextResponse.json({ message: "Không tải được danh sách học viên." }, { status: 500 });
  }

  const courseById = new Map((coursesData ?? []).map((c) => [c.id, c]));
  const planByCourse = new Map<number, number[]>();
  for (const fi of installmentsData ?? []) {
    const list = planByCourse.get(fi.courseId) ?? [];
    list.push(fi.amount);
    planByCourse.set(fi.courseId, list);
  }
  const datReqByKey = new Map((datReqData ?? []).map((r) => [`${r.licenseClassCode}:${r.transmission}`, r]));

  type EnrichedEnroll = {
    id: number;
    status: string;
    regId: number;
    code: string;
    fullName: string;
    phone: string;
    email: string;
    courseId: number;
    licenseClassCode: string;
    transmission: string;
    cohortKey: string;
    cohortLabel: string;
    feeSchedule: number[];
    regStatus: string;
  };

  const items: EnrichedEnroll[] = [];
  let selectedCohortLabel = "";
  for (const row of enrollData ?? []) {
    if (teacherEnrollmentIds && !teacherEnrollmentIds.has(row.id)) continue;
    const reg = Array.isArray(row.registrations) ? row.registrations[0] : row.registrations;
    const cls = Array.isArray(row.classes) ? row.classes[0] : row.classes;
    const sp = Array.isArray(row.student_profiles) ? row.student_profiles[0] : row.student_profiles;
    const usr = sp ? (Array.isArray(sp.users) ? sp.users[0] : sp.users) : null;
    if (!reg) continue;
    const course = courseById.get(reg.courseId);
    const cohort = extractCohort(cls);
    const feeSchedule =
      reg.feeSchedule && reg.feeSchedule.length > 0
        ? reg.feeSchedule
        : (planByCourse.get(reg.courseId) ?? (course ? [course.tuition] : []));
    const item: EnrichedEnroll = {
      id: row.id,
      status: row.status,
      regId: reg.id,
      code: reg.code,
      fullName: usr?.name ?? reg.fullName,
      phone: reg.phone ?? "",
      email: usr?.email ?? reg.email ?? "",
      courseId: reg.courseId,
      licenseClassCode: course?.licenseClassCode ?? "",
      transmission: course?.transmission ?? "",
      cohortKey: cohort.key,
      cohortLabel: cohort.label,
      feeSchedule,
      regStatus: reg.status,
    };

    if (statusFilter && item.status !== statusFilter) continue;
    if (licenseFilter && item.licenseClassCode.toUpperCase() !== licenseFilter) continue;
    if (khoaFilter && item.cohortKey !== khoaFilter) continue;
    if (khoaFilter && !selectedCohortLabel) selectedCohortLabel = item.cohortLabel;
    if (
      q &&
      ![item.code, item.fullName, item.phone, item.email, item.licenseClassCode].some((v) =>
        v.toLowerCase().includes(q),
      )
    ) {
      continue;
    }
    items.push(item);
  }

  // Lấy giáo viên phụ trách hiện tại cho từng học viên
  const enrollIds = items.map((i) => i.id);
  const teacherNameByEnroll = new Map<number, string>();
  if (enrollIds.length > 0) {
    for (let i = 0; i < enrollIds.length; i += 200) {
      const { data: assigns } = await db
        .from("phan_cong_giao_vien")
        .select("enrollmentId, teacher_profiles:ho_so_giao_vien(users:nguoi_dung(name))")
        .is("endedAt", null)
        .in("enrollmentId", enrollIds.slice(i, i + 200));
      for (const a of assigns ?? []) {
        const tp = Array.isArray(a.teacher_profiles) ? a.teacher_profiles[0] : a.teacher_profiles;
        const u = tp ? (Array.isArray(tp.users) ? tp.users[0] : tp.users) : null;
        if (u?.name) teacherNameByEnroll.set(a.enrollmentId, u.name);
      }
    }
  }

  const subtitle = `Ngày xuất: ${vnNowLabel()}  |  Người xuất: ${actor.name} (${actor.role === "ADMIN" ? "Quản trị viên" : "Giáo viên"})`;

  if (kind === "students") {
    const regIds = [...new Set(items.map((i) => i.regId))];
    const paidByReg = new Map<number, number>();
    for (let i = 0; i < regIds.length; i += 200) {
      const { data: pays } = await db
        .from("giao_dich_thanh_toan")
        .select("registrationId, amount")
        .eq("status", "PAID")
        .in("registrationId", regIds.slice(i, i + 200));
      for (const p of pays ?? []) {
        paidByReg.set(p.registrationId, (paidByReg.get(p.registrationId) ?? 0) + p.amount);
      }
    }

    const header: CellScalar[] = [
      "STT",
      "Mã học viên",
      "Họ tên",
      "Khóa",
      "SĐT",
      "Email",
      "Hạng bằng",
      "Giáo viên phụ trách",
      "Trạng thái học",
      "Tình trạng học phí",
    ];

    const bodyRows: CellScalar[][] = items.map((item, idx) => {
      const total = item.feeSchedule.reduce((a, b) => a + b, 0);
      const dot1 = item.feeSchedule[0] ?? 0;
      const paid = paidByReg.get(item.regId) ?? 0;
      let feeStatus = actor.role === "TEACHER" ? "Đã đóng Đợt 1" : "Chưa đóng";
      if (actor.role !== "TEACHER") {
        if (total > 0 && paid >= total) feeStatus = "Đã đóng đủ";
        else if (dot1 > 0 && paid >= dot1) feeStatus = "Đã đóng Đợt 1";
        else if (paid > 0) feeStatus = "Đang đóng Đợt 1";
      }

      const hangLabel = item.licenseClassCode
        ? `${item.licenseClassCode} (${TRANSMISSION_VI[item.transmission] ?? item.transmission})`
        : "";

      return [
        idx + 1,
        item.code,
        item.fullName,
        item.cohortLabel,
        item.phone,
        item.email,
        hangLabel,
        teacherNameByEnroll.get(item.id) ?? "Chưa phân công",
        TRAINING_STATUS_VI[item.status] ?? item.status,
        feeStatus,
      ];
    });

    const buffer = buildXlsx([
      {
        name: "Danh_sach_hoc_vien",
        titleRows: ["DANH SÁCH HỌC VIÊN - TRUNG TÂM ĐÀO TẠO LÁI XE MINH HUY", subtitle],
        rows: [header, ...bodyRows],
        headerRowIndex: 0,
        autoWidth: true,
      },
    ]);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="danh-sach-hoc-vien-${new Date().toISOString().slice(0, 10)}.xlsx"`,
        "cache-control": "no-store",
      },
    });
  }

  // kind === "dat": Xuất danh sách tiến độ DAT học viên
  const datStats = new Map<number, { meters: number; totalSec: number; nightSec: number }>();
  for (let i = 0; i < enrollIds.length; i += 200) {
    const { data: sessions } = await db
      .from("phien_chay_dat")
      .select("enrollmentId, source, verification, distanceMeters, durationSeconds, nightSeconds")
      .eq("verification", "VERIFIED")
      .neq("source", "MANUAL")
      .in("enrollmentId", enrollIds.slice(i, i + 200));

    for (const s of sessions ?? []) {
      const cur = datStats.get(s.enrollmentId) ?? { meters: 0, totalSec: 0, nightSec: 0 };
      cur.meters += s.distanceMeters ?? 0;
      cur.totalSec += s.durationSeconds ?? 0;
      cur.nightSec += s.nightSeconds ?? 0;
      datStats.set(s.enrollmentId, cur);
    }
  }

  const header: CellScalar[] = [
    "STT",
    "Mã học viên",
    "Họ tên",
    "Khóa",
    "Hạng bằng",
    "Giáo viên phụ trách",
    "Tổng km đã chạy / Yêu cầu",
    "Tổng giờ ban ngày",
    "Tổng giờ ban đêm",
    "Phần trăm hoàn thành (%)",
    "Trạng thái",
  ];

  const bodyRows: CellScalar[][] = items.map((item, idx) => {
    const stat = datStats.get(item.id) ?? { meters: 0, totalSec: 0, nightSec: 0 };
    const reqDat = datReqByKey.get(`${item.licenseClassCode}:${item.transmission}`);
    const kmDone = round1(stat.meters / 1000);
    const totalHours = stat.totalSec / 3600;
    const nightHours = round1(stat.nightSec / 3600);
    const dayHours = round1(Math.max(0, totalHours - stat.nightSec / 3600));
    const minKm = reqDat?.minKm ?? 0;
    const minHours = reqDat?.minHours ?? 0;

    const kmPct = minKm > 0 ? Math.min(100, Math.round((kmDone / minKm) * 100)) : 0;
    const hrPct = minHours > 0 ? Math.min(100, Math.round((totalHours / minHours) * 100)) : 0;
    const overallPct = minKm > 0 && minHours > 0 ? Math.min(kmPct, hrPct) : kmPct || hrPct;

    const passed =
      !!reqDat &&
      kmDone >= reqDat.minKm &&
      totalHours >= reqDat.minHours &&
      (!reqDat.requiresNight || stat.nightSec > 0);

    const hangLabel = item.licenseClassCode
      ? `${item.licenseClassCode} (${TRANSMISSION_VI[item.transmission] ?? item.transmission})`
      : "";

    return [
      idx + 1,
      item.code,
      item.fullName,
      item.cohortLabel,
      hangLabel,
      teacherNameByEnroll.get(item.id) ?? "Chưa phân công",
      minKm > 0 ? `${kmDone} / ${minKm} km` : `${kmDone} km`,
      dayHours,
      nightHours,
      overallPct,
      passed ? "Đạt" : "Chưa đạt",
    ];
  });

  const safeFileTag = khoaFilter ? `-${khoaFilter.replace(/[^a-zA-Z0-9_-]/g, "")}` : "";
  const titleText = selectedCohortLabel
    ? `BÁO CÁO TIẾN ĐỘ DAT HỌC VIÊN (${selectedCohortLabel.toUpperCase()}) - TRUNG TÂM ĐÀO TẠO LÁI XE MINH HUY`
    : "BÁO CÁO TIẾN ĐỘ DAT HỌC VIÊN - TRUNG TÂM ĐÀO TẠO LÁI XE MINH HUY";

  const buffer = buildXlsx([
    {
      name: "Tien_do_DAT",
      titleRows: [titleText, subtitle],
      rows: [header, ...bodyRows],
      headerRowIndex: 0,
      autoWidth: true,
    },
  ]);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="tien-do-dat${safeFileTag}-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
