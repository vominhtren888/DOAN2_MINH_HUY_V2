import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";
import { buildXlsx } from "@/app/api/dat/_spreadsheet";

export async function GET(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;

  const classIdParam = new URL(req.url).searchParams.get("classId")?.trim() ?? "";
  const numericClassId = /^\d+$/.test(classIdParam) ? Number(classIdParam) : null;

  let enrollQuery = auth.adminDb
    .from("ghi_danh")
    .select(
      "id, classId, lop_hoc!enrollments_classId_fkey(code, name), ho_so_hoc_vien(nguoi_dung(name, email)), ho_so_dang_ky(fullName)",
    )
    .neq("status", "DROPPED")
    .order("id", { ascending: true });

  if (numericClassId !== null) {
    enrollQuery = enrollQuery.eq("classId", numericClassId);
  } else if (classIdParam === "NONE") {
    enrollQuery = enrollQuery.is("classId", null);
  }

  const [courseRes, teachersRes, enrollmentsRes, assignsRes] = await Promise.all([
    numericClassId !== null
      ? auth.adminDb.from("lop_hoc").select("id, code, name, teacherId").eq("id", numericClassId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    auth.adminDb
      .from("ho_so_giao_vien")
      .select("id, nguoi_dung!inner(id, name, email, isActive)")
      .order("id", { ascending: true }),
    enrollQuery,
    auth.adminDb
      .from("phan_cong_giao_vien")
      .select("enrollmentId, teacherId")
      .is("endedAt", null),
  ]);

  type TeacherRow = {
    id: number;
    nguoi_dung:
      | { name: string | null; email: string | null; isActive: boolean | null }
      | { name: string | null; email: string | null; isActive: boolean | null }[]
      | null;
  };
  const activeTeachers = ((teachersRes.data ?? []) as unknown as TeacherRow[])
    .map((t) => {
      const u = Array.isArray(t.nguoi_dung) ? t.nguoi_dung[0] : t.nguoi_dung;
      return {
        id: Number(t.id),
        name: String(u?.name ?? `GV #${t.id}`),
        email: String(u?.email ?? ""),
        isActive: Boolean(u?.isActive),
      };
    })
    .filter((t) => t.isActive);

  const teacherById = new Map(activeTeachers.map((t) => [t.id, t]));
  const currentTeacherByEnrollment = new Map<number, number>();
  type AssignRow = { enrollmentId: number; teacherId: number };
  for (const a of (assignsRes.data ?? []) as unknown as AssignRow[]) {
    currentTeacherByEnrollment.set(Number(a.enrollmentId), Number(a.teacherId));
  }

  const courseCode = courseRes.data?.code ? String(courseRes.data.code) : "";
  const leadTeacher =
    courseRes.data?.teacherId ? (teacherById.get(Number(courseRes.data.teacherId)) ?? null) : null;
  type EnrollTemplateRow = {
    id: number;
    ho_so_hoc_vien:
      | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }
      | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }[]
      | null;
    ho_so_dang_ky: { fullName: string | null } | { fullName: string | null }[] | null;
    lop_hoc: { code: string | null } | { code: string | null }[] | null;
  };
  const studentRows: string[][] = ((enrollmentsRes.data ?? []) as unknown as EnrollTemplateRow[]).map((e) => {
    const sp = Array.isArray(e.ho_so_hoc_vien) ? e.ho_so_hoc_vien[0] : e.ho_so_hoc_vien;
    const u = sp ? (Array.isArray(sp.nguoi_dung) ? sp.nguoi_dung[0] : sp.nguoi_dung) : null;
    const reg = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
    const cls = Array.isArray(e.lop_hoc) ? e.lop_hoc[0] : e.lop_hoc;
    const currentTid = currentTeacherByEnrollment.get(Number(e.id));
    const currentTeacher = currentTid ? teacherById.get(currentTid) : null;

    return [
      String(e.id),
      String(u?.name ?? reg?.fullName ?? `HV #${e.id}`),
      String(u?.email ?? ""),
      String(cls?.code ?? courseCode ?? ""),
      currentTeacher?.email ?? leadTeacher?.email ?? "",
      "",
    ];
  });

  if (studentRows.length === 0) {
    studentRows.push([
      "1",
      "Nguyễn Văn A",
      "hocvien01@gmail.com",
      courseCode || "K236-B-MANUAL",
      activeTeachers[0]?.email ?? "gv@laixeminhhuy.vn",
      "",
    ]);
  }

  const teacherRows: string[][] = activeTeachers.map((t) => [String(t.id), t.name, t.email]);

  const buffer = buildXlsx([
    {
      name: "Phan_cong_giao_vien",
      rows: [
        [
          "Mã GD",
          "Họ tên học viên",
          "Email học viên",
          "Mã khóa",
          "Email hoặc Tên giáo viên phụ trách",
          "Lý do / Ghi chú",
        ],
        ...studentRows,
      ],
      headerRowIndex: 0,
      autoWidth: true,
    },
    {
      name: "Danh_sach_giao_vien",
      rows: [
        ["Mã GV", "Họ tên giáo viên", "Email giáo viên"],
        ...(teacherRows.length ? teacherRows : [["", "Chưa có giáo viên hoạt động", ""]]),
      ],
      headerRowIndex: 0,
      autoWidth: true,
    },
    {
      name: "Huong_dan",
      titleRows: ["HƯỚNG DẪN PHÂN CÔNG GIÁO VIÊN BẰNG FILE EXCEL"],
      rows: [
        ["Cột", "Bắt buộc", "Định dạng & Ghi chú"],
        ["Mã GD", "Có", "Mã ghi danh của học viên (đã điền sẵn theo khóa)."],
        ["Họ tên học viên", "Tham khảo", "Tên học viên để Quản trị viên đối chiếu."],
        ["Email học viên", "Tham khảo", "Dùng để đối chiếu nếu không nhập Mã GD."],
        ["Mã khóa", "Tham khảo", "Mã khóa học tương ứng của học viên."],
        [
          "Email hoặc Tên giáo viên phụ trách",
          "Có",
          "Điền Email, Họ tên hoặc Mã GV đang hoạt động (lấy từ sheet Danh_sach_giao_vien). Dòng để trống cột này sẽ được bỏ qua.",
        ],
        [
          "Lý do / Ghi chú",
          "Không",
          "Ghi chú phân công hoặc lý do đổi giáo viên (tối đa 500 ký tự).",
        ],
      ],
      autoWidth: true,
    },
  ]);

  const safeCode = (courseCode || (classIdParam === "NONE" ? "chua-xep-khoa" : "tat-ca"))
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .toLowerCase();

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="mau-phan-cong-giao-vien-${safeCode}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
