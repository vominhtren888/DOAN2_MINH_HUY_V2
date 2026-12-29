import Link from "next/link";
import { type BuoiLyThuyet, type Schedule } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { ngayVietNam } from "@/lib/teaching-schedule-requests";
import { ThoiKhoaBieuHocVien } from "./student-weekly-timetable";

export default async function TrangLichHocVien({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  taiTruoc("student/practice", "student/theory-schedules");
  await yeuCauDangNhap("STUDENT");
  const [sp, practice, theory] = await Promise.all([
    searchParams,
    layDuLieuXacThuc<Schedule[]>("student/practice"),
    layDuLieuXacThuc<BuoiLyThuyet[]>("student/theory-schedules"),
  ]);

  const focusDateYmd = sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : null;
  const initialTodayYmd = ngayVietNam(new Date());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Thời khóa biểu / Lịch học</h1>
          <p className="mt-1 text-sm text-slate-600">
            Đồng bộ trực tiếp từ lịch do <strong>Quản trị viên</strong> xếp (bao gồm lịch Lý thuyết, Thực hành / Sa hình, giờ sa hình thêm đã duyệt và Chạy DAT).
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
            href="/student/exams"
            className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Thi thử 20 bộ đề
          </Link>
          <Link
            href="/student/extra-practice"
            className="inline-flex min-h-10 items-center rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
          >
            + Đăng ký thêm giờ sa hình
          </Link>
        </div>
      </div>

      <ThoiKhoaBieuHocVien
        practiceSchedules={practice}
        theorySchedules={theory}
        initialTodayYmd={initialTodayYmd}
        focusDateYmd={focusDateYmd}
      />
    </div>
  );
}
