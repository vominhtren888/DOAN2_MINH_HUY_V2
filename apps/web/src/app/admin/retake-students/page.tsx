import { missingEligibilityLabels } from "@/lib/exam-progression";
import type { DieuKienDuThi } from "@/lib/groupa";
import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import {
  DanhSachThiTruotClient,
  type RetakeCourseOption,
  type RetakeStudentRow,
} from "./retake-students-client";

export default async function TrangThiTruotDoiKhoa() {
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();

  const [classesRes, coursesMetaRes, allEnrRes, examRegsRes] = await Promise.all([
    sb
      .from("lop_hoc")
      .select("id, code, name, licenseClassCode, transmission, startDate, endDate, status")
      .order("startDate", { ascending: false })
      .order("code", { ascending: true }),
    sb.from("khoa_hoc").select("id, licenseClassCode, transmission"),
    sb
      .from("ghi_danh")
      .select(
        "id, status, classId, retakeClassId, retakeKind, retakeReason, registrationId, ho_so_hoc_vien(nguoi_dung(name, email)), ho_so_dang_ky(phone, courseId)" as never,
      )
      .not("status", "in", "(LICENSED,DROPPED)"),
    sb
      .from("dang_ky_du_thi")
      .select(
        "id, enrollmentId, status, result, theoryResult, saHinhResult, ky_thi!inner(id, kind, examDate, classId)",
      )
      .order("id", { ascending: false }),
  ]);

  type ClassRow = {
    id: number;
    code: string;
    name: string;
    licenseClassCode: string | null;
    transmission: string | null;
    startDate: string | null;
    endDate: string | null;
    status: string | null;
  };
  const allClasses = ((classesRes.data ?? []) as ClassRow[]).map((c) => ({
    id: Number(c.id),
    code: String(c.code ?? ""),
    name: String(c.name ?? ""),
    licenseClassCode: (c.licenseClassCode === "C1" ? "C1" : "B") as "B" | "C1",
    transmission: (c.transmission === "AUTO" ? "AUTO" : "MANUAL") as "AUTO" | "MANUAL",
    startDate: String(c.startDate ?? "").slice(0, 10),
    endDate: String(c.endDate ?? "").slice(0, 10),
    status: String(c.status ?? "OPEN"),
  }));
  const classById = new Map(allClasses.map((c) => [c.id, c]));

  const targetCourses: RetakeCourseOption[] = allClasses.filter((c) =>
    ["OPEN", "UPCOMING", "IN_PROGRESS"].includes(c.status),
  );

  const courseMetaById = new Map<number, { licenseClassCode: "B" | "C1"; transmission: "AUTO" | "MANUAL" }>();
  for (const cm of (coursesMetaRes.data ?? []) as { id: number; licenseClassCode: string; transmission: string }[]) {
    courseMetaById.set(Number(cm.id), {
      licenseClassCode: cm.licenseClassCode === "C1" ? "C1" : "B",
      transmission: cm.transmission === "AUTO" ? "AUTO" : "MANUAL",
    });
  }

  type RegRow = {
    id: number;
    enrollmentId: number;
    status: string;
    result: string | null;
    theoryResult: string | null;
    saHinhResult: string | null;
    ky_thi:
      | { id: number; kind: "GRADUATION" | "LICENSING"; examDate: string | null; classId: number | null }
      | { id: number; kind: "GRADUATION" | "LICENSING"; examDate: string | null; classId: number | null }[]
      | null;
  };
  const allExamRegs = (examRegsRes.data ?? []) as unknown as RegRow[];

  // Gom lịch sử thi theo từng enrollment
  const regsByEnroll = new Map<
    number,
    {
      id: number;
      kind: "GRADUATION" | "LICENSING";
      examDate: string;
      status: string;
      result: string | null;
      theoryResult: string | null;
      saHinhResult: string | null;
    }[]
  >();
  const ungradedApprovedEnrollIds: number[] = [];
  for (const r of allExamRegs) {
    const ky = Array.isArray(r.ky_thi) ? r.ky_thi[0] : r.ky_thi;
    if (!ky) continue;
    const item = {
      id: Number(r.id),
      kind: ky.kind,
      examDate: String(ky.examDate ?? "").slice(0, 10),
      status: String(r.status ?? ""),
      result: r.result,
      theoryResult: r.theoryResult,
      saHinhResult: r.saHinhResult,
    };
    const list = regsByEnroll.get(Number(r.enrollmentId)) ?? [];
    list.push(item);
    regsByEnroll.set(Number(r.enrollmentId), list);
    if (r.status === "APPROVED" && r.result === null) {
      ungradedApprovedEnrollIds.push(Number(r.enrollmentId));
    }
  }

  // Batch kiểm tra 4 điều kiện cho tất cả học viên đang có suất thi chưa chấm (chống N+1)
  const uniqueUngradedIds = [...new Set(ungradedApprovedEnrollIds)];
  let eligMap: Record<string, DieuKienDuThi> = {};
  if (uniqueUngradedIds.length > 0) {
    const { data: eligBatch } = await sb.rpc("kiem_tra_dieu_kien_danh_sach" as never, {
      p_enrollment_ids: uniqueUngradedIds,
    } as never);
    if (eligBatch && typeof eligBatch === "object") {
      eligMap = eligBatch as Record<string, DieuKienDuThi>;
    }
  }

  // Tải thêm điều kiện cho học viên đã bị dời vì INELIGIBLE để hiện rõ điều kiện còn thiếu
  type EnrRow = {
    id: number;
    status: string;
    classId: number | null;
    retakeClassId: number | null;
    retakeKind: "GRADUATION" | "LICENSING" | null;
    retakeReason: "FAILED" | "INELIGIBLE" | null;
    ho_so_hoc_vien:
      | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }
      | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }[]
      | null;
    ho_so_dang_ky: { phone: string | null; courseId: number | null } | { phone: string | null; courseId: number | null }[] | null;
  };
  const allEnrollments = (allEnrRes.data ?? []) as unknown as EnrRow[];
  const ineligibleDeferredIds = allEnrollments
    .filter((e) => e.retakeReason === "INELIGIBLE" && !eligMap[String(e.id)])
    .map((e) => Number(e.id));
  if (ineligibleDeferredIds.length > 0) {
    const { data: extraElig } = await sb.rpc("kiem_tra_dieu_kien_danh_sach" as never, {
      p_enrollment_ids: ineligibleDeferredIds,
    } as never);
    if (extraElig && typeof extraElig === "object") {
      eligMap = { ...eligMap, ...(extraElig as Record<string, DieuKienDuThi>) };
    }
  }

  const rows: RetakeStudentRow[] = [];
  for (const e of allEnrollments) {
    const enrId = Number(e.id);
    const hv = Array.isArray(e.ho_so_hoc_vien) ? e.ho_so_hoc_vien[0] : e.ho_so_hoc_vien;
    const usr = hv ? (Array.isArray(hv.nguoi_dung) ? hv.nguoi_dung[0] : hv.nguoi_dung) : null;
    const reg = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
    const meta = reg?.courseId ? courseMetaById.get(Number(reg.courseId)) : null;
    const origClass = e.classId ? classById.get(Number(e.classId)) : undefined;
    const retakeClass = e.retakeClassId ? classById.get(Number(e.retakeClassId)) : undefined;

    const regs = (regsByEnroll.get(enrId) ?? []).sort(
      (a, b) => b.examDate.localeCompare(a.examDate) || b.id - a.id,
    );

    const passedGrad = regs.some((r) => r.status === "APPROVED" && r.kind === "GRADUATION" && r.result === "PASSED");
    const passedLic = regs.some((r) => r.status === "APPROVED" && r.kind === "LICENSING" && r.result === "PASSED");
    if (passedGrad && passedLic) continue;

    // 1. Học viên đã trượt/dời khóa trước đó (retakeKind / retakeReason)
    const latestFailedGrad = regs.find((r) => r.status === "APPROVED" && r.kind === "GRADUATION" && r.result === "RETAKE");
    const latestFailedLic = regs.find((r) => r.status === "APPROVED" && r.kind === "LICENSING" && r.result === "RETAKE");
    const latestUngradedApproved = regs.find((r) => r.status === "APPROVED" && r.result === null);
    const elig = eligMap[String(enrId)] ?? null;

    let category: RetakeStudentRow["category"] | null = null;
    let failedPart: RetakeStudentRow["failedPart"] = "MISSING_4";
    let failedPartLabel = "";
    let carriedPartLabel: string | null = null;
    let examDate = "";
    let nextExamDate: string | null = null;
    let missingLabels: string[] = [];
    let pendingDeferRegId: number | null = null;

    if (e.retakeReason === "INELIGIBLE") {
      category = "INELIGIBLE";
      failedPart = "MISSING_4";
      missingLabels = elig && !elig.allMet ? missingEligibilityLabels(elig) : [];
      failedPartLabel = missingLabels.length ? missingLabels.join(" · ") : "Chưa đủ 4 điều kiện";
      examDate = latestUngradedApproved?.examDate ?? regs[0]?.examDate ?? "";
      nextExamDate = latestUngradedApproved?.examDate ?? null;
    } else if (e.retakeKind === "LICENSING" || (passedGrad && latestFailedLic)) {
      category = "LICENSING";
      const failReg = latestFailedLic;
      examDate = failReg?.examDate ?? "";
      const nextLic = regs.find((r) => r.status === "APPROVED" && r.kind === "LICENSING" && r.result === null && (!examDate || r.examDate > examDate));
      nextExamDate = nextLic?.examDate ?? null;
      const tFail = failReg?.theoryResult === "RETAKE";
      const pFail = failReg?.saHinhResult === "RETAKE";
      const tPass = failReg?.theoryResult === "PASSED";
      const pPass = failReg?.saHinhResult === "PASSED";
      if (tFail && pFail) {
        failedPart = "BOTH";
        failedPartLabel = "Cả 2 phần (Lý thuyết & Thực hành)";
      } else if (tFail) {
        failedPart = "THEORY";
        failedPartLabel = "Lý thuyết";
        carriedPartLabel = pPass ? "Thực hành" : null;
      } else if (pFail) {
        failedPart = "PRACTICE";
        failedPartLabel = "Thực hành";
        carriedPartLabel = tPass ? "Lý thuyết" : null;
      } else {
        failedPart = "BOTH";
        failedPartLabel = "Cả 2 phần (chưa tách phần)";
      }
    } else if (e.retakeKind === "GRADUATION" || (!passedGrad && latestFailedGrad)) {
      category = "GRADUATION";
      const failReg = latestFailedGrad;
      examDate = failReg?.examDate ?? "";
      const nextGrad = regs.find((r) => r.status === "APPROVED" && r.kind === "GRADUATION" && r.result === null && (!examDate || r.examDate > examDate));
      nextExamDate = nextGrad?.examDate ?? null;
      const tFail = failReg?.theoryResult === "RETAKE";
      const pFail = failReg?.saHinhResult === "RETAKE";
      const tPass = failReg?.theoryResult === "PASSED";
      const pPass = failReg?.saHinhResult === "PASSED";
      if (tFail && pFail) {
        failedPart = "BOTH";
        failedPartLabel = "Cả 2 phần (Lý thuyết & Thực hành)";
      } else if (tFail) {
        failedPart = "THEORY";
        failedPartLabel = "Lý thuyết";
        carriedPartLabel = pPass ? "Thực hành (Sa hình)" : null;
      } else if (pFail) {
        failedPart = "PRACTICE";
        failedPartLabel = "Thực hành (Sa hình)";
        carriedPartLabel = tPass ? "Lý thuyết" : null;
      } else {
        failedPart = "BOTH";
        failedPartLabel = "Cả 2 phần (chưa tách phần)";
      }
    } else if (latestUngradedApproved && elig && !elig.allMet) {
      // Nhóm 1 phát hiện trực tiếp từ kỳ thi chưa chấm nhưng thiếu 1 trong 4 ĐK
      category = "INELIGIBLE";
      failedPart = "MISSING_4";
      missingLabels = missingEligibilityLabels(elig);
      failedPartLabel = missingLabels.join(" · ");
      examDate = latestUngradedApproved.examDate;
      pendingDeferRegId = latestUngradedApproved.id;
    }

    if (!category) continue;

    rows.push({
      enrollmentId: enrId,
      studentName: String(usr?.name ?? `HV #${enrId}`),
      email: String(usr?.email ?? ""),
      phone: String(reg?.phone ?? ""),
      originalClassId: e.classId ? Number(e.classId) : null,
      originalClassCode: origClass?.code ?? "",
      licenseClassCode: meta?.licenseClassCode ?? origClass?.licenseClassCode ?? "B",
      transmission: meta?.transmission ?? origClass?.transmission ?? "MANUAL",
      category,
      failedPart,
      failedPartLabel,
      carriedPartLabel,
      missingLabels,
      examDate,
      nextExamDate,
      retakeClassId: e.retakeClassId ? Number(e.retakeClassId) : null,
      retakeClassCode: retakeClass?.code ?? null,
      pendingDeferRegId,
    });
  }

  rows.sort(
    (a, b) =>
      Number(Boolean(a.retakeClassId)) - Number(Boolean(b.retakeClassId)) ||
      a.studentName.localeCompare(b.studentName, "vi"),
  );

  return <DanhSachThiTruotClient rows={rows} targetCourses={targetCourses} />;
}
