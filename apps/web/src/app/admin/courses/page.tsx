import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { parseTeacherSpecialty } from "@/lib/teacher-specialty";
import {
  type CourseIntakeOption,
  type CourseItem,
  type CourseStatus,
  type CourseStudentItem,
  type CourseTeacherOption,
  type RetakeCandidateItem,
  QuanLyKhoaHocClient,
} from "./courses-client";

export default async function Page() {
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();

  // Tối ưu hiệu năng: tải khóa học, đợt tuyển sinh, giáo viên, ghi_danh gọn nhẹ + danh sách học viên chờ/đang ghép thi lại
  const [coursesRes, intakesRes, teachersRes, enrollmentsRes, assignsRes, coursesMetaRes, examRegsRes] = await Promise.all([
    sb
      .from("lop_hoc")
      .select("id, code, name, licenseClassCode, transmission, maxSlots, intakeId, regOpenDate, regCloseDate, startDate, endDate, status, teacherId")
      .order("startDate", { ascending: false })
      .order("code", { ascending: true }),
    sb
      .from("dot_khai_giang")
      .select("id, licenseClassCode, startDate, capacity, status")
      .order("startDate", { ascending: false })
      .order("id", { ascending: true }),
    sb
      .from("ho_so_giao_vien")
      .select("id, note, nguoi_dung(name, email, isActive)")
      .order("id", { ascending: true }),
    sb
      .from("ghi_danh")
      .select(
        "id, classId, status, registrationId, retakeClassId, retakeKind, retakeReason, ho_so_hoc_vien(nguoi_dung(name, email)), ho_so_dang_ky(courseId)" as never,
      )
      .neq("status", "DROPPED"),
    sb.from("phan_cong_giao_vien").select("enrollmentId, teacherId").is("endedAt", null),
    sb.from("khoa_hoc").select("id, licenseClassCode, transmission"),
    sb
      .from("dang_ky_du_thi")
      .select("enrollmentId, result, theoryResult, saHinhResult, status, ky_thi!inner(kind, examDate)"),
  ]);

  const activeTeacherByEnroll = new Map<number, number>();
  for (const a of assignsRes.data ?? []) {
    activeTeacherByEnroll.set(Number(a.enrollmentId), Number(a.teacherId));
  }

  type TeacherDbRow = {
    id: number;
    note: string | null;
    nguoi_dung:
      | { name: string | null; email: string | null; isActive: boolean | null }
      | { name: string | null; email: string | null; isActive: boolean | null }[]
      | null;
  };
  const teachers: CourseTeacherOption[] = ((teachersRes.data ?? []) as unknown as TeacherDbRow[])
    .map((t) => {
      const usr = Array.isArray(t.nguoi_dung) ? t.nguoi_dung[0] : t.nguoi_dung;
      const spec = parseTeacherSpecialty(t.note);
      return {
        id: Number(t.id),
        name: String(usr?.name ?? `GV #${t.id}`),
        email: String(usr?.email ?? ""),
        isActive: usr?.isActive !== false,
        note: t.note ?? null,
        licenseClassCode: spec.licenseClassCode,
        transmission: spec.transmission,
      };
    })
    .filter((t) => t.isActive);
  const teacherNameById = new Map<number, string>(teachers.map((t) => [t.id, t.name]));

  const intakes: CourseIntakeOption[] = (intakesRes.data ?? []).map((i) => ({
    id: Number(i.id),
    licenseClassCode: (i.licenseClassCode === "C1" ? "C1" : "B") as "B" | "C1",
    startDate: String(i.startDate ?? "").slice(0, 10),
    capacity: Number(i.capacity ?? 20),
    status: String(i.status ?? "OPEN"),
  }));

  type CourseRow = {
    id: number;
    code: string;
    name: string;
    licenseClassCode: string | null;
    transmission: string | null;
    maxSlots: number | null;
    intakeId?: number | null;
    regOpenDate: string | null;
    regCloseDate: string | null;
    startDate: string | null;
    endDate: string | null;
    status: string | null;
    teacherId?: number | null;
  };
  const courses: CourseItem[] = ((coursesRes.data ?? []) as unknown as CourseRow[]).map((c) => {
    const start = String(c.startDate ?? "2026-12-16").slice(0, 10);
    const end = String(c.endDate ?? start).slice(0, 10);
    const regOpen = String(c.regOpenDate ?? `${start.slice(0, 7)}-01`).slice(0, 10);
    const regClose = String(c.regCloseDate ?? `${start.slice(0, 7)}-15`).slice(0, 10);
    const tId = c.teacherId ? Number(c.teacherId) : null;
    return {
      id: c.id,
      code: c.code,
      name: c.name,
      licenseClassCode: (c.licenseClassCode === "C1" ? "C1" : "B") as "B" | "C1",
      transmission: (c.transmission === "AUTO" ? "AUTO" : "MANUAL") as "AUTO" | "MANUAL",
      maxSlots: Number(c.maxSlots ?? 9),
      intakeId: c.intakeId ? Number(c.intakeId) : null,
      regOpenDate: regOpen,
      regCloseDate: regClose,
      startDate: start,
      endDate: end,
      status: (c.status ?? "OPEN") as CourseStatus,
      teacherId: tId,
      teacherName: tId ? (teacherNameById.get(tId) ?? null) : null,
    };
  });

  const courseCodeById = new Map<number, string>(courses.map((c) => [c.id, c.code]));
  const metaByCourseId = new Map<number, { licenseClassCode: string; transmission: string }>();
  for (const cm of (coursesMetaRes.data ?? []) as { id: number; licenseClassCode: string; transmission: string }[]) {
    metaByCourseId.set(Number(cm.id), cm);
  }

  // Xác định kết quả trượt gần nhất để hiển thị phần trượt (Lý thuyết / Sa hình)
  type RegRow = {
    enrollmentId: number;
    result: string | null;
    theoryResult: string | null;
    saHinhResult: string | null;
    status: string;
    ky_thi: { kind: string; examDate: string | null } | { kind: string; examDate: string | null }[] | null;
  };
  const failedPartsByEnroll = new Map<number, { kind: "GRADUATION" | "LICENSING"; examDate: string; parts: string | null }>();
  for (const r of (examRegsRes.data ?? []) as unknown as RegRow[]) {
    if (r.status !== "APPROVED" || r.result !== "RETAKE") continue;
    const ky = Array.isArray(r.ky_thi) ? r.ky_thi[0] : r.ky_thi;
    if (!ky) continue;
    const d = String(ky.examDate ?? "").slice(0, 10);
    const prev = failedPartsByEnroll.get(Number(r.enrollmentId));
    if (!prev || d >= prev.examDate) {
      const partsArr: string[] = [];
      if (ky.kind === "GRADUATION") {
        if (r.theoryResult === "RETAKE") partsArr.push("Lý thuyết");
        if (r.saHinhResult === "RETAKE") partsArr.push("Sa hình");
      }
      failedPartsByEnroll.set(Number(r.enrollmentId), {
        kind: ky.kind as "GRADUATION" | "LICENSING",
        examDate: d,
        parts: partsArr.length ? partsArr.join(" & ") : null,
      });
    }
  }

  type EnrollmentRow = {
    id: number;
    classId: number | null;
    status: CourseStudentItem["status"];
    retakeClassId?: number | null;
    retakeKind?: "GRADUATION" | "LICENSING" | null;
    retakeReason?: "FAILED" | "INELIGIBLE" | null;
    ho_so_hoc_vien:
      | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }
      | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }[]
      | null;
    ho_so_dang_ky: { courseId: number | null } | { courseId: number | null }[] | null;
  };

  const rawEnrollments = (enrollmentsRes.data ?? []) as unknown as EnrollmentRow[];

  const students: CourseStudentItem[] = rawEnrollments.map((e) => {
    const tid = activeTeacherByEnroll.get(Number(e.id)) ?? null;
    return {
      enrollmentId: e.id,
      registrationId: 0,
      registrationCode: "",
      studentName: "",
      studentEmail: "",
      studentPhone: "",
      licenseClassCode: "B",
      transmission: "MANUAL",
      classId: e.classId ?? null,
      status: e.status,
      paidAmount: 0,
      teacherId: tid,
      teacherName: tid ? (teacherNameById.get(tid) ?? null) : null,
      eligibility: {
        allMet: false,
        theoryDone: 0,
        theoryTotal: 20,
        theoryOk: false,
        datKm: 0,
        datMinKm: 810,
        datKmOk: false,
        nightHours: 0,
        nightOk: false,
        saHinhHours: 0,
        saHinhOk: false,
        tuitionOk: false,
      },
    };
  });

  const retakeCandidates: RetakeCandidateItem[] = rawEnrollments
    .filter((e) => e.status !== "LICENSED" && Boolean(e.retakeKind))
    .map((e) => {
      const hv = Array.isArray(e.ho_so_hoc_vien) ? e.ho_so_hoc_vien[0] : e.ho_so_hoc_vien;
      const usr = hv ? (Array.isArray(hv.nguoi_dung) ? hv.nguoi_dung[0] : hv.nguoi_dung) : null;
      const reg = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
      const meta = reg?.courseId ? metaByCourseId.get(Number(reg.courseId)) : null;
      const failInfo = failedPartsByEnroll.get(Number(e.id));
      return {
        enrollmentId: Number(e.id),
        studentName: String(usr?.name ?? `HV #${e.id}`),
        studentEmail: String(usr?.email ?? ""),
        originalClassId: e.classId ?? null,
        originalClassCode: e.classId ? (courseCodeById.get(Number(e.classId)) ?? "") : "",
        licenseClassCode: (meta?.licenseClassCode === "C1" ? "C1" : "B") as "B" | "C1",
        transmission: (meta?.transmission === "AUTO" ? "AUTO" : "MANUAL") as "AUTO" | "MANUAL",
        retakeKind: e.retakeKind as "GRADUATION" | "LICENSING",
        retakeReason: (e.retakeReason === "INELIGIBLE" ? "INELIGIBLE" : "FAILED") as "FAILED" | "INELIGIBLE",
        retakePartsLabel: failInfo?.parts ?? null,
        retakeClassId: e.retakeClassId ?? null,
        retakeClassCode: e.retakeClassId ? (courseCodeById.get(Number(e.retakeClassId)) ?? "") : null,
      };
    })
    .sort((a, b) => Number(Boolean(a.retakeClassId)) - Number(Boolean(b.retakeClassId)) || a.studentName.localeCompare(b.studentName, "vi"));

  return (
    <QuanLyKhoaHocClient
      courses={courses}
      intakes={intakes}
      students={students}
      teachers={teachers}
      retakeCandidates={retakeCandidates}
    />
  );
}
