import Link from "next/link";
import { CalendarClock, CalendarPlus, MapPin } from "lucide-react";
import { day, type LoaiKyThi, tenLoaiKyThi } from "@/lib/groupa";
import type { BuoiLyThuyet, Schedule } from "@/lib/practice";
import type { RescheduleRequest } from "@/lib/reschedule-requests";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { ngayVietNam } from "@/lib/teaching-schedule-requests";
import { LuoiThoiKhoaBieuTuan } from "./weekly-timetable";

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

export default async function TrangLichGiaoVien({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  taiTruoc("teacher/practice/schedules", "teacher/theory-schedules", "teacher/reschedule-requests");
  const user = await yeuCauDangNhap("TEACHER");
  const sb = await supabaseServer();

  const [{ week }, practiceSchedules, theorySchedules, rescheduleRequests, teacherProfileRes] = await Promise.all([
    searchParams,
    layDuLieuXacThuc<Schedule[]>("teacher/practice/schedules"),
    layDuLieuXacThuc<BuoiLyThuyet[]>("teacher/theory-schedules"),
    layDuLieuXacThuc<RescheduleRequest[]>("teacher/reschedule-requests").catch(() => [] as RescheduleRequest[]),
    sb.from("ho_so_giao_vien").select("id").eq("userId", user.id).maybeSingle(),
  ]);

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

  const todayYmd = ngayVietNam(new Date());
  const focusDateYmd = week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Thời khóa biểu</h1>
          <p className="mt-1 text-sm text-slate-500">
            Theo dõi lịch dạy theo tuần (Lý thuyết, Thực hành / Sa hình, Chạy DAT) và lịch thi của học viên thuộc các khóa bạn phụ trách.
          </p>
        </div>
        <Link
          href="/teacher/schedule-requests"
          className="inline-flex items-center gap-1.5 rounded-lg bg-sign px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
        >
          <CalendarPlus className="size-4" aria-hidden="true" />
          Đăng ký lịch dạy
        </Link>
      </div>

      {/* Lịch thi của các khóa học giáo viên đang phụ trách */}
      <section className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-sm" aria-labelledby="lich-thi-khoa">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="size-5 text-indigo-700" aria-hidden="true" />
            <h2 id="lich-thi-khoa" className="text-base font-extrabold text-indigo-950">
              Lịch thi của học viên thuộc các khóa bạn dạy ({courseExams.length})
            </h2>
          </div>
        </div>
        {courseExams.length > 0 ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {courseExams.map((ex) => (
              <div key={ex.id} className="rounded-lg border border-indigo-200/80 bg-white p-3.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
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
                  {ex.courseCode ? `${ex.courseCode}` : `Hạng ${ex.licenseClassCode}`}
                  {ex.courseName ? ` — ${ex.courseName}` : ""}
                </p>
                {ex.location ? (
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                    <MapPin className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{ex.location}</span>
                  </p>
                ) : null}
                {ex.note ? <p className="mt-1 text-xs text-slate-500">Ghi chú: {ex.note}</p> : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-600">
            Hiện chưa có kỳ thi nào được tạo cho các khóa học bạn đang phụ trách.
          </p>
        )}
      </section>

      <LuoiThoiKhoaBieuTuan
        practiceSchedules={practiceSchedules}
        theorySchedules={theorySchedules}
        rescheduleRequests={rescheduleRequests}
        initialTodayYmd={todayYmd}
        focusDateYmd={focusDateYmd}
      />
    </div>
  );
}
