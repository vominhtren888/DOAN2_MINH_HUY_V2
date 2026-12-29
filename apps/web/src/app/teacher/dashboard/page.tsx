import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Users,
} from "lucide-react";
import type { DatEnrollment } from "@/lib/dat";
import { day, type LoaiKyThi, tenLoaiKyThi } from "@/lib/groupa";
import { type Schedule, sapToi } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { alertsOf, type StudentRow } from "@/lib/teacher";

type TeacherExamRow = {
  id: number;
  kind: LoaiKyThi;
  licenseClassCode: string;
  examDate: string;
  location: string | null;
  note: string | null;
  courseCode: string | null;
  courseName: string | null;
};

export default async function BangDieuKhienGiaoVien() {
  taiTruoc("teacher/students", "teacher/practice/schedules", "dat/progress");
  const user = await yeuCauDangNhap("TEACHER");
  const sb = await supabaseServer();

  const [students, schedules, dat, teacherProfileRes] = await Promise.all([
    layDuLieuXacThuc<StudentRow[]>("teacher/students"),
    layDuLieuXacThuc<Schedule[]>("teacher/practice/schedules"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    sb.from("ho_so_giao_vien").select("id").eq("userId", user.id).maybeSingle(),
  ]);

  const datOf = new Map(dat.map((d) => [d.id, d.dat]));
  const next = schedules.filter(sapToi);
  const warnedCount = students.filter((s) => alertsOf(s, schedules, datOf.get(s.id)).length > 0).length;
  const datDoneCount = dat.filter((d) => d.dat.counted.done).length;

  let courseExams: TeacherExamRow[] = [];
  const teacherId = teacherProfileRes.data?.id;
  if (teacherId) {
    const [assignsRes, theoryClassesRes] = await Promise.all([
      sb
        .from("phan_cong_giao_vien")
        .select("ghi_danh!inner(classId)")
        .eq("teacherId", teacherId)
        .is("endedAt", null),
      sb
        .from("lich_ly_thuyet")
        .select("classId")
        .eq("teacherId", teacherId)
        .neq("status", "CANCELLED"),
    ]);

    type AssignClassRow = { ghi_danh: { classId: number | null } | { classId: number | null }[] | null };
    type TheoryClassRow = { classId: number | null };
    type CourseExamRow = {
      id: number;
      kind: string;
      licenseClassCode: string | null;
      examDate: string | null;
      location: string | null;
      note: string | null;
      lop_hoc: { code: string | null; name: string | null } | { code: string | null; name: string | null }[] | null;
    };
    const classIds = new Set<number>();
    for (const a of (assignsRes.data ?? []) as unknown as AssignClassRow[]) {
      const gd = Array.isArray(a.ghi_danh) ? a.ghi_danh[0] : a.ghi_danh;
      if (gd?.classId) classIds.add(Number(gd.classId));
    }
    for (const t of (theoryClassesRes.data ?? []) as unknown as TheoryClassRow[]) {
      if (t.classId) classIds.add(Number(t.classId));
    }

    if (classIds.size > 0) {
      const examsRes = await sb
        .from("ky_thi")
        .select("id, kind, licenseClassCode, examDate, location, note, classId, lop_hoc(code, name)")
        .in("classId" as never, [...classIds])
        .order("examDate", { ascending: true });

      courseExams = ((examsRes.data ?? []) as unknown as CourseExamRow[]).map((x) => {
        const cls = Array.isArray(x.lop_hoc) ? x.lop_hoc[0] : x.lop_hoc;
        return {
          id: Number(x.id),
          kind: x.kind as LoaiKyThi,
          licenseClassCode: String(x.licenseClassCode ?? ""),
          examDate: `${String(x.examDate ?? "").slice(0, 10)}T00:00:00.000Z`,
          location: x.location ? String(x.location) : null,
          note: x.note ? String(x.note) : null,
          courseCode: cls?.code ? String(cls.code) : null,
          courseName: cls?.name ? String(cls.name) : null,
        };
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* Header chào mừng gọn */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Xin chào, {user.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Tổng quan nhanh số liệu giảng dạy và thông báo lịch thi của học viên thuộc các khóa phụ trách.
        </p>
      </div>

      {/* 4 ô vuông cơ bản — bấm được trỏ đúng mục tương ứng */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/teacher/students"
          className="group block rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-sky-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 group-hover:text-sky-700">
                Học viên phụ trách
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">{students.length}</p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100">
              <Users className="size-5" aria-hidden="true" />
            </span>
          </div>
        </Link>

        <Link
          href="/teacher/schedule"
          className="group block rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-teal-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 group-hover:text-teal-700">
                Lịch sắp tới
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">{next.length}</p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
              <CalendarClock className="size-5" aria-hidden="true" />
            </span>
          </div>
        </Link>

        <Link
          href="/teacher/dat"
          className="group block rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 group-hover:text-emerald-700">
                Đạt chuẩn DAT
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {datDoneCount}
                <span className="text-base font-semibold text-slate-400"> / {dat.length}</span>
              </p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
              <CheckCircle2 className="size-5" aria-hidden="true" />
            </span>
          </div>
        </Link>

        <Link
          href="/teacher/students"
          className="group block rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-amber-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 group-hover:text-amber-700">
                Cần chú ý
              </p>
              <p className={`mt-2 text-3xl font-extrabold ${warnedCount ? "text-amber-600" : "text-slate-900"}`}>
                {warnedCount}
              </p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </span>
          </div>
        </Link>
      </div>

      {/* Thông báo lịch thi của các khóa phụ trách */}
      <section className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-sm" aria-labelledby="lich-thi-gv">
        <div className="flex items-center gap-2 border-b border-indigo-100 pb-3">
          <CalendarClock className="size-5 text-indigo-700" aria-hidden="true" />
          <h2 id="lich-thi-gv" className="text-base font-extrabold text-indigo-950">
            Thông báo lịch thi các khóa phụ trách ({courseExams.length})
          </h2>
        </div>

        {courseExams.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {courseExams.map((ex) => (
              <div key={ex.id} className="rounded-lg border border-indigo-200/80 bg-white p-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      ex.kind === "LICENSING"
                        ? "bg-purple-100 text-purple-800"
                        : "bg-sky-100 text-sky-800"
                    }`}
                  >
                    {tenLoaiKyThi[ex.kind]}
                  </span>
                  <span className="font-mono text-xs font-extrabold text-indigo-900">
                    {day(ex.examDate)}
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold text-slate-900">
                  {ex.courseCode ? ex.courseCode : `Hạng ${ex.licenseClassCode}`}
                  {ex.courseName ? ` — ${ex.courseName}` : ""}
                </p>
                {ex.location ? (
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-600">
                    <MapPin className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{ex.location}</span>
                  </p>
                ) : null}
                {ex.note ? <p className="mt-1 text-xs text-slate-500">Ghi chú: {ex.note}</p> : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-600">
            Hiện chưa có lịch thi nào được thông báo cho các khóa bạn đang phụ trách.
          </p>
        )}
      </section>
    </div>
  );
}
