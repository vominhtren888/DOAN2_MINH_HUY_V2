import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import {
  type CourseItem,
  type CourseStatus,
  type CourseStudentItem,
  QuanLyKhoaHocClient,
} from "./courses-client";

export default async function Page() {
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();

  // Tối ưu hiệu năng: chỉ tải danh sách khóa học và bản ghi ghi_danh gọn nhẹ để đếm sĩ số (loại bỏ 50+ N+1 RPC thừa)
  const [coursesRes, enrollmentsRes] = await Promise.all([
    sb
      .from("lop_hoc")
      .select("id, code, name, licenseClassCode, transmission, maxSlots, regOpenDate, regCloseDate, startDate, endDate, status")
      .order("startDate", { ascending: false })
      .order("code", { ascending: true }),
    sb.from("ghi_danh").select("id, classId, status").neq("status", "DROPPED"),
  ]);

  type CourseRow = {
    id: number;
    code: string;
    name: string;
    licenseClassCode: string | null;
    transmission: string | null;
    maxSlots: number | null;
    regOpenDate: string | null;
    regCloseDate: string | null;
    startDate: string | null;
    endDate: string | null;
    status: string | null;
  };
  const courses: CourseItem[] = ((coursesRes.data ?? []) as CourseRow[]).map((c) => {
    const start = String(c.startDate ?? "2026-12-16").slice(0, 10);
    const end = String(c.endDate ?? start).slice(0, 10);
    const regOpen = String(c.regOpenDate ?? `${start.slice(0, 7)}-01`).slice(0, 10);
    const regClose = String(c.regCloseDate ?? `${start.slice(0, 7)}-15`).slice(0, 10);
    return {
      id: c.id,
      code: c.code,
      name: c.name,
      licenseClassCode: (c.licenseClassCode === "C1" ? "C1" : "B") as "B" | "C1",
      transmission: (c.transmission === "AUTO" ? "AUTO" : "MANUAL") as "AUTO" | "MANUAL",
      maxSlots: Number(c.maxSlots ?? 30),
      regOpenDate: regOpen,
      regCloseDate: regClose,
      startDate: start,
      endDate: end,
      status: (c.status ?? "OPEN") as CourseStatus,
    };
  });

  type EnrollmentRow = { id: number; classId: number | null; status: CourseStudentItem["status"] };
  const students: CourseStudentItem[] = ((enrollmentsRes.data ?? []) as EnrollmentRow[]).map((e) => ({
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
    teacherId: null,
    teacherName: null,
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
  }));

  return <QuanLyKhoaHocClient courses={courses} students={students} />;
}
