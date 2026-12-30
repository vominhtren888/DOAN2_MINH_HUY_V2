import Link from "next/link";
import { CalendarClock, MapPin } from "lucide-react";
import { day, type DangKyThi, tenLoaiKyThi } from "@/lib/groupa";
import { type BuoiLyThuyet, type Schedule } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { ngayVietNam } from "@/lib/teaching-schedule-requests";
import { ThoiKhoaBieuHocVien } from "./student-weekly-timetable";

export default async function TrangLichHocVien({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  taiTruoc("student/practice", "student/theory-schedules", "student/exam-registrations");
  await yeuCauDangNhap("STUDENT");
  const [sp, practice, theory, allExams] = await Promise.all([
    searchParams,
    layDuLieuXacThuc<Schedule[]>("student/practice"),
    layDuLieuXacThuc<BuoiLyThuyet[]>("student/theory-schedules"),
    layDuLieuXacThuc<DangKyThi[]>("student/exam-registrations").catch(() => [] as DangKyThi[]),
  ]);

  const approvedExams = allExams
    .filter((e) => e.status === "APPROVED")
    .sort((a, b) => a.session.examDate.localeCompare(b.session.examDate));

  const focusDateYmd = sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : null;
  const initialTodayYmd = ngayVietNam(new Date());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Thời khóa biểu / Lịch học</h1>
          <p className="mt-1 text-sm text-slate-600">
            Đồng bộ trực tiếp từ lịch do <strong>Quản trị viên</strong> xếp (bao gồm lịch Lý thuyết, Thực hành / Sa hình, giờ sa hình thêm đã duyệt, Chạy DAT và Lịch thi của khóa).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/student/progress#dat"
            className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Xem tiến độ DAT
          </Link>
          <Link
            href="/student/exam-schedule"
            className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Xem lịch thi
          </Link>
          <Link
            href="/student/extra-practice"
            className="inline-flex min-h-10 items-center rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
          >
            + Đăng ký thêm giờ sa hình
          </Link>
        </div>
      </div>

      {approvedExams.length > 0 ? (
        <section className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-sm" aria-labelledby="lich-thi-khoa-hv">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="size-4 text-indigo-700" aria-hidden="true" />
              <h2 id="lich-thi-khoa-hv" className="text-sm font-extrabold text-indigo-950">
                Lịch thi của khóa học ({approvedExams.length})
              </h2>
            </div>
            <Link href="/student/exam-schedule" className="text-xs font-bold text-indigo-700 hover:underline">
              Mở thời khóa biểu lịch thi →
            </Link>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {approvedExams.map((ex) => (
              <Link
                key={ex.id}
                href={`/student/exam-schedule?week=${ex.session.examDate.slice(0, 10)}`}
                className="block rounded-lg border border-indigo-200/80 bg-white p-3 text-xs shadow-sm transition hover:border-indigo-400"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-bold text-indigo-800">
                    {tenLoaiKyThi[ex.session.kind]} · Hạng {ex.session.licenseClassCode}
                  </span>
                  <span className="font-extrabold text-slate-900">{day(ex.session.examDate)}</span>
                </div>
                {ex.session.course?.code ? (
                  <p className="mt-1.5 font-semibold text-slate-700">Khóa {ex.session.course.code}</p>
                ) : null}
                {ex.session.location ? (
                  <p className="mt-1 flex items-center gap-1 text-slate-600">
                    <MapPin className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{ex.session.location}</span>
                  </p>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <ThoiKhoaBieuHocVien
        practiceSchedules={practice}
        theorySchedules={theory}
        initialTodayYmd={initialTodayYmd}
        focusDateYmd={focusDateYmd}
      />
    </div>
  );
}
