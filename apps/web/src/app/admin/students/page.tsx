import dynamic from "next/dynamic";
import type { OpenCourseOption } from "@/components/portal/tao-hoc-vien-panel";
import { tinhTrangThaiThi, type ExamRegSummary, type RetakeReason } from "@/lib/exam-progression";
import { gearbox } from "@/lib/format";
import type { KetQuaThi, LoaiKyThi, TrangThaiHoSo } from "@/lib/groupa";
import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { trangThaiGhiDanh } from "../table";
import type { PendingPasswordReset, RetakeExamSessionOption, StudentListRow } from "./student-list-client";

const DanhSachHocVienTheoKhoa = dynamic(
  () => import("./student-list-client").then((m) => m.DanhSachHocVienTheoKhoa),
  {
    loading: () => (
      <div className="mt-4 h-[480px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
    ),
  },
);

function extractCohort(cls: { code: string; name: string } | null): { key: string; label: string } {
  if (cls?.name) {
    return { key: `class-${cls.code}`, label: `${cls.code} — ${cls.name}` };
  }
  return { key: "chua-xep-khoa", label: "Chưa xếp khóa" };
}

export default async function TrangQuanLyHocVien() {
  const [, sb] = await Promise.all([yeuCauDangNhap("ADMIN"), supabaseServer()]);

  const [enrRes, classesRes, coursesRes, examRegsRes, sessionsRes, resetReqRes, paidRes] = await Promise.all([
    sb
      .from("ghi_danh")
      .select(
        "id, status, classId, retakeClassId, retakeKind, retakeReason, registrationId, ho_so_hoc_vien(userId, nguoi_dung(id, name, email, isActive)), ho_so_dang_ky(id, phone, courseId), lop_hoc!enrollments_classId_fkey(id, code, name, status)" as never,
      )
      .order("id", { ascending: false }),
    sb.from("lop_hoc").select("id, code, name, licenseClassCode, transmission, maxSlots, status").order("startDate", { ascending: false }),
    sb.from("khoa_hoc").select("id, licenseClassCode, transmission"),
    sb
      .from("dang_ky_du_thi")
      .select("id, enrollmentId, status, result, theoryResult, saHinhResult, ky_thi!inner(id, kind, classId, licenseClassCode, examDate)"),
    sb
      .from("ky_thi")
      .select("id, kind, classId, licenseClassCode, examDate, location")
      .order("examDate", { ascending: true }),
    sb
      .from("yeu_cau_cap_lai_mat_khau" as never)
      .select("id, userId, note, createdAt")
      .eq("status", "PENDING")
      .order("createdAt", { ascending: false }),
    sb.from("giao_dich_thanh_toan").select("registrationId").eq("status", "PAID"),
  ]);

  const paidRegIds = new Set<number>(
    ((paidRes.data ?? []) as { registrationId: number }[]).map((p) => Number(p.registrationId)),
  );

  const pendingResetRequests: PendingPasswordReset[] = ((resetReqRes.data ?? []) as unknown as PendingPasswordReset[]);

  type StudentExamRegRow = {
    id: number;
    enrollmentId: number;
    status: string;
    result: string | null;
    theoryResult: string | null;
    saHinhResult: string | null;
    ky_thi: { id: number; kind: string; examDate: string | null } | { id: number; kind: string; examDate: string | null }[] | null;
  };
  const regsByEnroll = new Map<number, ExamRegSummary[]>();
  for (const r of (examRegsRes.data ?? []) as unknown as StudentExamRegRow[]) {
    const ky = Array.isArray(r.ky_thi) ? r.ky_thi[0] : r.ky_thi;
    if (!ky) continue;
    const item: ExamRegSummary = {
      id: r.id,
      kind: ky.kind as LoaiKyThi,
      examDate: String(ky.examDate ?? ""),
      status: r.status as TrangThaiHoSo,
      result: (r.result ?? null) as KetQuaThi | null,
      theoryResult: (r.theoryResult ?? null) as KetQuaThi | null,
      saHinhResult: (r.saHinhResult ?? null) as KetQuaThi | null,
    };
    const list = regsByEnroll.get(r.enrollmentId);
    if (list) list.push(item);
    else regsByEnroll.set(r.enrollmentId, [item]);
  }

  type SessionOptRow = {
    id: number;
    kind: string;
    classId: number | null;
    licenseClassCode: string | null;
    examDate: string | null;
    location: string | null;
  };
  const classTransmissionById = new Map<number, string>();
  const classCodeById = new Map<number, string>();
  for (const c of classesRes.data ?? []) {
    classTransmissionById.set(Number(c.id), String(c.transmission ?? "MANUAL"));
    classCodeById.set(Number(c.id), String(c.code ?? ""));
  }
  const examSessions: RetakeExamSessionOption[] = ((sessionsRes.data ?? []) as unknown as SessionOptRow[]).map((s) => ({
    id: s.id,
    kind: s.kind as LoaiKyThi,
    licenseClassCode: String(s.licenseClassCode ?? ""),
    transmission: s.classId ? (classTransmissionById.get(Number(s.classId)) ?? null) : null,
    examDate: String(s.examDate ?? "").slice(0, 10),
    location: s.location ?? null,
  }));

  const courseById = new Map((coursesRes.data ?? []).map((c) => [c.id, c]));
  const countByClass = new Map<number, number>();
  type EnrTyped = {
    id: number;
    status: string;
    classId: number | null;
    retakeClassId?: number | null;
    retakeKind?: string | null;
    retakeReason?: string | null;
    registrationId: number;
    ho_so_hoc_vien:
      | { userId: number; nguoi_dung: { id: number; name: string; email: string; isActive: boolean } | { id: number; name: string; email: string; isActive: boolean }[] | null }
      | { userId: number; nguoi_dung: { id: number; name: string; email: string; isActive: boolean } | { id: number; name: string; email: string; isActive: boolean }[] | null }[]
      | null;
    ho_so_dang_ky: { id: number; phone: string; courseId: number } | { id: number; phone: string; courseId: number }[] | null;
    lop_hoc: { id: number; code: string; name: string; status: string } | { id: number; code: string; name: string; status: string }[] | null;
  };
  const enrRows = (enrRes.data ?? []) as unknown as EnrTyped[];
  for (const e of enrRows) {
    if (e.classId && e.status !== "DROPPED") {
      countByClass.set(e.classId, (countByClass.get(e.classId) ?? 0) + 1);
    }
  }

  const courses: OpenCourseOption[] = (classesRes.data ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    licenseClassCode: c.licenseClassCode,
    transmission: (c.transmission as "AUTO" | "MANUAL") ?? "MANUAL",
    maxSlots: c.maxSlots ?? 30,
    enrolledCount: countByClass.get(c.id) ?? 0,
    status: c.status ?? "OPEN",
  }));

  const rows: StudentListRow[] = enrRows.map((e) => {
    const sp = Array.isArray(e.ho_so_hoc_vien) ? e.ho_so_hoc_vien[0] : e.ho_so_hoc_vien;
    const usr = sp ? (Array.isArray(sp.nguoi_dung) ? sp.nguoi_dung[0] : sp.nguoi_dung) : null;
    const reg = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
    const cls = Array.isArray(e.lop_hoc) ? e.lop_hoc[0] : e.lop_hoc;
    const course = reg ? courseById.get(reg.courseId) : null;
    const cohort = extractCohort(cls ? { code: cls.code, name: cls.name } : null);
    const retakeClassCode = e.retakeClassId ? (classCodeById.get(Number(e.retakeClassId)) ?? null) : null;
    const retakeReason: RetakeReason | null =
      e.retakeReason === "INELIGIBLE" || e.retakeReason === "FAILED" ? e.retakeReason : null;
    const exam = tinhTrangThaiThi(
      regsByEnroll.get(e.id) ?? [],
      e.status,
      e.retakeClassId && retakeClassCode ? { id: Number(e.retakeClassId), code: retakeClassCode } : null,
      retakeReason,
    );
    const hasPaid = paidRegIds.has(Number(e.registrationId));
    const isCompleted =
      e.status === "COMPLETED" ||
      e.status === "LICENSED" ||
      e.status === "DROPPED" ||
      cls?.status === "COMPLETED";
    const category: "STUDYING" | "COMPLETED" | "NEW_UNSTARTED" = isCompleted
      ? "COMPLETED"
      : !hasPaid || !e.classId
        ? "NEW_UNSTARTED"
        : "STUDYING";

    return {
      id: e.id,
      userId: usr?.id ?? 0,
      registrationId: e.registrationId,
      name: usr?.name ?? "Học viên",
      email: usr?.email ?? "",
      phone: reg?.phone ?? "",
      classId: e.classId ?? null,
      classCode: cls?.code ?? "",
      className: cls?.name ?? "",
      cohortKey: cohort.key,
      cohortLabel: cohort.label,
      licenseClassCode: course?.licenseClassCode ?? "",
      transmission: String(course?.transmission ?? ""),
      transmissionLabel: course ? gearbox[course.transmission as "AUTO" | "MANUAL"] : "",
      retakeClassId: e.retakeClassId ?? null,
      retakeClassCode,
      status: e.status,
      statusLabel: trangThaiGhiDanh[e.status] ?? e.status,
      hasPaid,
      category,
      isActive: usr?.isActive ?? true,
      exam,
    };
  });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-extrabold">Quản lý học viên</h1>
          <p className="mt-1 text-sm text-slate-600">
            Quản lý hồ sơ học viên theo khóa, theo dõi kết quả Thi tốt nghiệp / Thi sát hạch và xếp lịch thi lại cùng khóa sau (chỉ thi lại phần trượt, không học lại).
          </p>
        </div>
        <a
          href="/admin/retake-students"
          className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
        >
          Danh sách thi trượt &amp; dời khóa →
        </a>
      </div>
      <DanhSachHocVienTheoKhoa
        rows={rows}
        courses={courses}
        examSessions={examSessions}
        pendingResetRequests={pendingResetRequests}
      />
    </>
  );
}
