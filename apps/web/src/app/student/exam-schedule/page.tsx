import Link from "next/link";
import { BangDieuKien } from "@/components/portal/eligibility";
import { gearbox } from "@/lib/api";
import { type DangKyThi, type DieuKienDuThi } from "@/lib/groupa";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { ngayVietNam } from "@/lib/teaching-schedule-requests";
import { ThoiKhoaBieuLichThi } from "./student-exam-timetable";

type StudentEligibilityRow = {
  enrollmentId: number;
  status: string;
  licenseClassCode: string;
  transmission: "MANUAL" | "AUTO";
  eligibility: DieuKienDuThi;
};

export default async function TrangLichThi({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  await yeuCauDangNhap("STUDENT");
  const [sp, allRows, eligList] = await Promise.all([
    searchParams,
    layDuLieuXacThuc<DangKyThi[]>("student/exam-registrations"),
    layDuLieuXacThuc<StudentEligibilityRow[]>("student/eligibility").catch(() => [] as StudentEligibilityRow[]),
  ]);

  // Học viên chỉ xem các lịch thi chính thức đã được Admin duyệt
  const rows = allRows.filter((r) => r.status === "APPROVED");
  const focusDateYmd = sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : null;
  const initialTodayYmd = ngayVietNam(new Date());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Lịch thi và điều kiện dự thi</h1>
          <p className="mt-1 text-sm text-slate-600">
            Theo dõi lịch <strong>Thi tốt nghiệp</strong>, lịch <strong>Thi sát hạch</strong>, nhắc nhở trước ngày thi <strong>1 tuần</strong> và kết quả Đậu / Trượt do <strong>Admin xác nhận</strong> (đạt cả Lý thuyết lẫn Sa hình mới đậu Tốt nghiệp; trượt 1 trong 2 sẽ kết thúc khóa hiện tại, không được thi Sát hạch và xếp thi lại cùng khóa sau).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/student/schedule"
            className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Xem Thời khóa biểu học
          </Link>
          <Link
            href="/student/progress"
            className="inline-flex min-h-10 items-center rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
          >
            Xem tiến độ &amp; DAT
          </Link>
        </div>
      </div>

      {/* Thời khóa biểu Lịch thi 7 ngày x 2 kỳ thi (Thi tốt nghiệp & Thi sát hạch) */}
      <ThoiKhoaBieuLichThi
        exams={rows}
        initialTodayYmd={initialTodayYmd}
        focusDateYmd={focusDateYmd}
      />

      {/* Bảng kiểm tra điều kiện dự thi trực tiếp */}
      <section className="space-y-4" aria-labelledby="kiem-tra-dk">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="kiem-tra-dk" className="text-lg font-bold text-slate-900">
            Kiểm tra điều kiện dự thi hiện tại
          </h2>
          <Link href="/student/progress" className="text-sm font-semibold text-sign underline">
            Xem biểu đồ tiến độ bản thân →
          </Link>
        </div>
        {eligList.length ? (
          eligList.map((item) => (
            <div key={item.enrollmentId} className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-base font-bold text-slate-900">
                Hạng {item.licenseClassCode}, {gearbox[item.transmission].toLowerCase()}
              </h3>
              <BangDieuKien e={item.eligibility} />
            </div>
          ))
        ) : null}
      </section>
    </div>
  );
}
