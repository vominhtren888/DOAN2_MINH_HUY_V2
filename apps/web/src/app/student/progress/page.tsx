import Link from "next/link";
import { AlertTriangle, Award, Car, CheckCircle2, Route } from "lucide-react";
import { BangTheoNhom, TheTienDoDat } from "@/components/portal/dat";
import { BangDieuKien } from "@/components/portal/eligibility";
import { BieuDoTienDoBanThan, type StudentProgressChartData } from "@/components/student/progress-charts-lazy";
import { gearbox, getExamOverview } from "@/lib/api";
import type { DatEnrollment, DatEnrollmentDetail } from "@/lib/dat";
import { type AttemptRow, tienDoBoDe } from "@/lib/exam";
import type { DieuKienDuThi } from "@/lib/groupa";
import { layDuLieuXacThuc, taiTruoc } from "@/lib/session";
import type { Overview } from "@/lib/student";

type StudentEligibilityRow = {
  enrollmentId: number;
  status: string;
  licenseClassCode: string;
  transmission: "MANUAL" | "AUTO";
  eligibility: DieuKienDuThi;
};

export default async function TienDoHocVien() {
  taiTruoc("student/overview", "dat/progress", "student/exams", "student/eligibility");
  const [courses, dat, exams, overview, eligRows] = await Promise.all([
    layDuLieuXacThuc<Overview[]>("student/overview"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<{ attempts: AttemptRow[] }>("student/exams"),
    getExamOverview(),
    layDuLieuXacThuc<StudentEligibilityRow[]>("student/eligibility").catch(() => [] as StudentEligibilityRow[]),
  ]);
  const datDetails = await Promise.all(
    dat.map((e) => layDuLieuXacThuc<DatEnrollmentDetail>(`dat/progress/${e.id}`).catch(() => null)),
  );
  const datFullOf = new Map(
    dat.map((d, idx) => [d.id, datDetails[idx]?.dat ?? d.dat]),
  );
  const eligOf = new Map(eligRows.map((x) => [x.enrollmentId, x.eligibility]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tiến độ bản thân &amp; Chi tiết chạy DAT</h1>
          <p className="mt-1 text-sm text-slate-600">
            Biểu đồ trực quan 4 hạng mục bắt buộc: <strong>Lý thuyết (20/20 bộ đề làm ĐẠT)</strong>, <strong>Chạy DAT (100% km)</strong>, <strong>2 giờ Sa hình</strong> và <strong>2 giờ Chạy đêm</strong>, kèm chi tiết phiên DAT theo nguồn xác minh.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/student/exams"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
          >
            <Award className="size-4" aria-hidden="true" />
            Thi thử 20 đề
          </Link>
          <a
            href="#dat"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Route className="size-4 text-emerald-600" aria-hidden="true" />
            Chi tiết chạy DAT
          </a>
          <Link
            href="/student/extra-practice"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Car className="size-4 text-sky-600" aria-hidden="true" />
            Đăng ký giờ sa hình
          </Link>
        </div>
      </div>

      {courses.length ? (
        courses.map((c, courseIdx) => {
          const classCode = c.registration.course.licenseClassCode;
          const courseLabel = `Hạng ${classCode}, ${gearbox[c.registration.course.transmission].toLowerCase()}`;
          const datItem = datFullOf.get(c.id);
          const elig = eligOf.get(c.id) ?? null;
          const mock = tienDoBoDe(overview, exams.attempts, classCode);

          const recentAttempts = exams.attempts
            .filter((a) => a.submittedAt && a.examConfig.licenseClassCode === classCode)
            .slice(0, 10)
            .reverse()
            .map((a, idx) => ({
              label: a.paper ? `Đề ${a.paper.number}` : `Lần ${idx + 1}`,
              score: a.correctCount ?? 0,
              total: a.examConfig.questionCount,
              passScore: a.examConfig.passScore,
              passed: Boolean(a.passed),
            }));

          const saHinhHours = elig?.saHinh?.hours ?? 0;
          const saHinhMin = elig?.saHinh?.minHours ?? 2;
          const nightHours = elig?.dat?.nightHours ?? datItem?.counted.nightHours ?? 0;
          const nightMin = elig?.dat?.minNightHours ?? datItem?.counted.minNightHours ?? 2;

          const chartData: StudentProgressChartData = {
            courseLabel,
            theory: mock,
            dat: datItem
              ? {
                  km: datItem.counted.km,
                  minKm: datItem.requirement?.minKm ?? 0,
                  kmPercent: datItem.counted.kmPercent ?? 0,
                  hours: datItem.counted.hours,
                  minHours: datItem.requirement?.minHours ?? 0,
                  hoursPercent: datItem.counted.hoursPercent ?? 0,
                  night: datItem.counted.night,
                  nightHours,
                  minNightHours: nightMin,
                  done: datItem.counted.done,
                }
              : null,
            saHinh: {
              hours: saHinhHours,
              minHours: saHinhMin,
              percent: elig?.saHinh?.percent ?? Math.min(100, Math.round((saHinhHours / saHinhMin) * 100)),
              ok: elig?.saHinh?.ok ?? saHinhHours >= saHinhMin,
            },
            night: {
              hours: nightHours,
              minHours: nightMin,
              percent: Math.min(100, Math.round((nightHours / nightMin) * 100)),
              ok: elig?.dat?.nightOk ?? nightHours >= nightMin,
            },
            recentAttempts,
          };

          return (
            <section
              key={c.id}
              className="space-y-6 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
              aria-label={`Hạng ${classCode}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">{courseLabel}</h2>
              </div>

              {/* Kết luận nổi bật ngay trên cùng */}
              <div
                role="status"
                className={`flex items-center gap-3 rounded-xl border-2 px-5 py-4 ${
                  elig?.allMet
                    ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                    : "border-red-300 bg-red-50 text-red-900"
                }`}
              >
                {elig?.allMet ? (
                  <CheckCircle2 className="size-7 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="size-7 shrink-0 text-red-600" aria-hidden="true" />
                )}
                <div>
                  <p className="text-base font-extrabold tracking-tight uppercase">
                    {elig?.allMet ? "ĐỦ ĐIỀU KIỆN DỰ THI" : "CHƯA ĐỦ ĐIỀU KIỆN DỰ THI"}
                  </p>
                  <p className="mt-0.5 text-sm opacity-90">
                    {elig?.allMet
                      ? "Bạn đã hoàn thành 100% Lý thuyết, Chạy DAT, 2 giờ Sa hình và 2 giờ Chạy đêm. Giáo viên có thể đề xuất lịch thi để Admin duyệt."
                      : "Bạn chưa được sắp vào lịch thi. Hãy hoàn thành 100% Lý thuyết (20/20 đề đạt), Chạy DAT (100% km), 2 giờ Sa hình và 2 giờ Chạy đêm."}
                  </p>
                </div>
              </div>

              <BieuDoTienDoBanThan data={chartData} />

              <BangDieuKien e={elig} hideBanner />

              {/* Khu vực Chi tiết chạy DAT (đã gộp từ /student/dat vào UC-HV01) */}
              {datItem ? (
                <div
                  id={courseIdx === 0 ? "dat" : `dat-${c.id}`}
                  className="scroll-mt-24 space-y-5 rounded-xl border border-slate-200 bg-slate-50/40 p-5"
                  aria-labelledby={`dat-heading-${c.id}`}
                >
                  <div className="border-b border-slate-200/80 pb-3">
                    <h3 id={`dat-heading-${c.id}`} className="flex items-center gap-2 text-base font-bold text-slate-900">
                      <Route className="size-5 text-emerald-600" aria-hidden="true" />
                      Chi tiết chạy DAT — {courseLabel}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Theo dõi quãng đường DAT, thời gian chạy, điều kiện tối thiểu 2 giờ chạy ban đêm và phân nhóm phiên theo nguồn xác minh (chỉ phiên đã xác minh mới cộng vào tiến độ).
                    </p>
                  </div>
                  <TheTienDoDat dat={datItem} />
                  <div>
                    <h4 className="text-sm font-bold uppercase tracking-wide text-slate-500">Tổng hợp theo nguồn</h4>
                    <BangTheoNhom dat={datItem} />
                  </div>
                </div>
              ) : null}
            </section>
          );
        })
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Bạn chưa được ghi danh vào khóa học nào.
        </p>
      )}
    </div>
  );
}
