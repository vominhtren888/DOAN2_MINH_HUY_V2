import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { parseTeacherSpecialty } from "@/lib/teacher-specialty";
import {
  type CourseOption,
  type EnrollmentAssignRow,
  PhanCongClient,
  type TeacherOption,
} from "./assignments-client";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const [, sp, sb] = await Promise.all([yeuCauDangNhap("ADMIN"), searchParams, supabaseServer()]);

  const [coursesRes, teachersRes, enrollmentsRes, assignsRes] = await Promise.all([
    sb
      .from("lop_hoc")
      .select("id, code, name, licenseClassCode, transmission, status, maxSlots, teacherId, intakeId, startDate")
      .order("startDate", { ascending: false })
      .order("code", { ascending: true }),
    sb
      .from("ho_so_giao_vien")
      .select("id, note, nguoi_dung!inner(name, email, isActive)")
      .order("id", { ascending: true }),
    sb
      .from("ghi_danh")
      .select(
        "id, status, classId, lop_hoc!enrollments_classId_fkey(code, name), ho_so_hoc_vien(nguoi_dung(name, email)), ho_so_dang_ky(fullName, phone)",
      )
      .neq("status", "DROPPED")
      .order("id", { ascending: true }),
    sb
      .from("phan_cong_giao_vien")
      .select(
        "id, enrollmentId, startedAt, endedAt, reason, ho_so_giao_vien(id, nguoi_dung(name)), assignedBy:nguoi_dung!teacher_assignments_assignedById_fkey(name)",
      )
      .order("startedAt", { ascending: false }),
  ]);

  if (assignsRes.error) {
    console.error("admin/assignments lỗi tải phan_cong_giao_vien:", assignsRes.error.message);
  }

  const courses: CourseOption[] = (coursesRes.data ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    licenseClassCode: c.licenseClassCode,
    transmission: c.transmission ?? "MANUAL",
    status: c.status ?? "OPEN",
    maxSlots: c.maxSlots ?? 9,
    teacherId: c.teacherId ? Number(c.teacherId) : null,
    intakeId: c.intakeId ? Number(c.intakeId) : null,
    startDate: String(c.startDate ?? "").slice(0, 10),
  }));

  type RawTeacher = {
    id: number;
    note: string | null;
    nguoi_dung: { name: string; email: string; isActive: boolean } | { name: string; email: string; isActive: boolean }[] | null;
  };
  const teachers: TeacherOption[] = ((teachersRes.data ?? []) as unknown as RawTeacher[]).map((t) => {
    const u = Array.isArray(t.nguoi_dung) ? t.nguoi_dung[0] : t.nguoi_dung;
    const spec = parseTeacherSpecialty(t.note);
    return {
      id: t.id,
      name: u?.name ?? `GV #${t.id}`,
      email: u?.email ?? "",
      isActive: Boolean(u?.isActive),
      note: t.note ?? null,
      licenseClassCode: spec.licenseClassCode,
      transmission: spec.transmission,
    };
  });

  type RawAssign = {
    id: number;
    enrollmentId: number;
    startedAt: string;
    endedAt: string | null;
    reason: string | null;
    ho_so_giao_vien:
      | { id: number; nguoi_dung: { name: string } | { name: string }[] | null }
      | { id: number; nguoi_dung: { name: string } | { name: string }[] | null }[]
      | null;
    assignedBy: { name: string } | { name: string }[] | null;
  };
  const assignsByEnrollment = new Map<number, EnrollmentAssignRow["assignments"]>();
  for (const a of (assignsRes.data ?? []) as unknown as RawAssign[]) {
    const gv = Array.isArray(a.ho_so_giao_vien) ? a.ho_so_giao_vien[0] : a.ho_so_giao_vien;
    const gvUser = gv ? (Array.isArray(gv.nguoi_dung) ? gv.nguoi_dung[0] : gv.nguoi_dung) : null;
    const byUser = Array.isArray(a.assignedBy) ? a.assignedBy[0] : a.assignedBy;
    const list = assignsByEnrollment.get(a.enrollmentId) ?? [];
    list.push({
      id: a.id,
      startedAt: a.startedAt,
      endedAt: a.endedAt,
      reason: a.reason,
      teacher: { id: gv?.id ?? 0, name: gvUser?.name ?? "—" },
      assignedBy: byUser?.name ?? null,
    });
    assignsByEnrollment.set(a.enrollmentId, list);
  }

  type RawEnroll = {
    id: number;
    status: string;
    classId: number | null;
    lop_hoc: { code: string; name: string } | { code: string; name: string }[] | null;
    ho_so_hoc_vien:
      | { nguoi_dung: { name: string; email: string } | { name: string; email: string }[] | null }
      | { nguoi_dung: { name: string; email: string } | { name: string; email: string }[] | null }[]
      | null;
    ho_so_dang_ky: { fullName: string; phone: string } | { fullName: string; phone: string }[] | null;
  };
  const enrollments: EnrollmentAssignRow[] = ((enrollmentsRes.data ?? []) as unknown as RawEnroll[]).map((e) => {
    const sp = Array.isArray(e.ho_so_hoc_vien) ? e.ho_so_hoc_vien[0] : e.ho_so_hoc_vien;
    const u = sp ? (Array.isArray(sp.nguoi_dung) ? sp.nguoi_dung[0] : sp.nguoi_dung) : null;
    const reg = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
    const cls = Array.isArray(e.lop_hoc) ? e.lop_hoc[0] : e.lop_hoc;
    return {
      id: e.id,
      status: e.status,
      studentName: u?.name ?? reg?.fullName ?? `HV #${e.id}`,
      studentEmail: u?.email ?? "",
      studentPhone: reg?.phone ?? "",
      classId: e.classId ?? null,
      classCode: cls?.code ?? null,
      className: cls?.name ?? null,
      assignments: assignsByEnrollment.get(e.id) ?? [],
    };
  });

  return (
    <PhanCongClient
      courses={courses}
      teachers={teachers}
      enrollments={enrollments}
      initialClassId={sp.classId}
    />
  );
}
