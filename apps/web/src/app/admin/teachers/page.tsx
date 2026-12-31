import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import {
  QuanLyGiaoVienClient,
  type TeacherAdminRow,
  type TeacherCourseDetail,
  type TeacherCourseStudent,
} from "./teachers-client";

export default async function TrangQuanLyGiaoVien() {
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();

  const [teachersRes, assignsRes, coursesRes, enrollmentsRes] = await Promise.all([
    sb.from("ho_so_giao_vien").select("id, userId, note, nguoi_dung(id, name, email, isActive)").order("id"),
    sb.from("phan_cong_giao_vien").select("teacherId, enrollmentId").is("endedAt", null),
    sb
      .from("lop_hoc")
      .select("id, code, name, licenseClassCode, transmission, startDate, endDate, status, maxSlots, teacherId")
      .order("startDate", { ascending: false })
      .order("code", { ascending: true }),
    sb
      .from("ghi_danh")
      .select(
        "id, status, classId, ho_so_hoc_vien(nguoi_dung(name, email)), ho_so_dang_ky(fullName, phone)",
      )
      .neq("status", "DROPPED")
      .order("id", { ascending: true }),
  ]);

  const countByTeacher = new Map<number, number>();
  const assignedTeacherByEnrollment = new Map<number, number>();
  for (const a of assignsRes.data ?? []) {
    countByTeacher.set(a.teacherId, (countByTeacher.get(a.teacherId) ?? 0) + 1);
    assignedTeacherByEnrollment.set(a.enrollmentId, a.teacherId);
  }

  type RawEnroll = {
    id: number;
    status: string;
    classId: number | null;
    ho_so_hoc_vien:
      | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }
      | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }[]
      | null;
    ho_so_dang_ky:
      | { fullName: string | null; phone: string | null }
      | { fullName: string | null; phone: string | null }[]
      | null;
  };
  const studentsByClass = new Map<number, TeacherCourseStudent[]>();
  for (const e of (enrollmentsRes.data ?? []) as unknown as RawEnroll[]) {
    if (!e.classId) continue;
    const sp = Array.isArray(e.ho_so_hoc_vien) ? e.ho_so_hoc_vien[0] : e.ho_so_hoc_vien;
    const u = sp ? (Array.isArray(sp.nguoi_dung) ? sp.nguoi_dung[0] : sp.nguoi_dung) : null;
    const reg = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
    const list = studentsByClass.get(e.classId) ?? [];
    list.push({
      enrollmentId: Number(e.id),
      name: String(u?.name ?? reg?.fullName ?? `HV #${e.id}`),
      email: String(u?.email ?? ""),
      phone: String(reg?.phone ?? ""),
      status: String(e.status ?? "STUDYING"),
    });
    studentsByClass.set(e.classId, list);
  }

  const coursesByTeacher = new Map<number, TeacherCourseDetail[]>();
  for (const c of coursesRes.data ?? []) {
    if (!c.teacherId) continue;
    const students = studentsByClass.get(c.id) ?? [];
    const list = coursesByTeacher.get(c.teacherId) ?? [];
    list.push({
      id: Number(c.id),
      code: String(c.code),
      name: String(c.name),
      licenseClassCode: String(c.licenseClassCode ?? "B"),
      transmission: String(c.transmission ?? "MANUAL"),
      startDate: String(c.startDate ?? "").slice(0, 10),
      endDate: c.endDate ? String(c.endDate).slice(0, 10) : null,
      status: String(c.status ?? "OPEN"),
      maxSlots: Number(c.maxSlots ?? 10),
      students,
    });
    coursesByTeacher.set(c.teacherId, list);
  }

  const rows: TeacherAdminRow[] = (teachersRes.data ?? []).map((t) => {
    const u = Array.isArray(t.nguoi_dung) ? t.nguoi_dung[0] : t.nguoi_dung;
    const teacherCourses = coursesByTeacher.get(t.id) ?? [];
    return {
      id: t.id,
      userId: t.userId,
      name: u?.name ?? "Giáo viên",
      email: u?.email ?? "",
      note: t.note ?? null,
      isActive: u?.isActive ?? true,
      activeStudents: countByTeacher.get(t.id) ?? 0,
      courses: teacherCourses,
    };
  });

  return (
    <>
      <h1 className="text-2xl font-extrabold">Quản lý Giáo viên</h1>
      <p className="mt-1 text-sm text-slate-600">
        Thêm, sửa, xóa giáo viên đào tạo, xem các khóa đang phụ trách và danh sách học viên trong từng khóa.
      </p>
      <QuanLyGiaoVienClient rows={rows} />
    </>
  );
}
