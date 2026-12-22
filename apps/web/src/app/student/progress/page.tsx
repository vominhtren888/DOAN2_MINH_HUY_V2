import Link from "next/link";
import { AlertCircle, Award, CheckCircle2, Route } from "lucide-react";
import { Bar } from "@/components/student/bar";
import { BieuDoTienDoBanThan, type StudentProgressChartData } from "@/components/student/progress-charts-lazy";
import { gearbox, getExamOverview } from "@/lib/api";
import type { DatEnrollment } from "@/lib/dat";
import { type AttemptRow, dateTime, scoreText, tienDoBoDe, verdict } from "@/lib/exam";
import { layDuLieuXacThuc, taiTruoc } from "@/lib/session";
import { chuGio, type Overview, percent } from "@/lib/student";

export default async function TienDoHocVien() {
  taiTruoc("student/overview", "dat/progress", "student/exams");
  const [courses, dat, exams, overview] = await Promise.all([
    layDuLieuXacThuc<Overview[]>("student/overview"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<{ attempts: AttemptRow[] }>("student/exams"),
    getExamOverview(),
  ]);
  const datFullOf = new Map(dat.map((d) => [d.id, d.dat]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tiến độ bản thân</h1>
          <p className="mt-1 text-sm text-slate-500">
            Biểu đồ trực quan theo dõi tiến độ bộ đề thi thử lý thuyết, quãng đường/thời gian DAT và xu hướng điểm thi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/student/exams"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
          >
            <Award className="size-4" aria-hidden="true" />
            Thi thử
          </Link>
          <Link
            href="/student/dat"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Route className="size-4 text-emerald-600" aria-hidden="true" />
            Tiến độ DAT
          </Link>
        </div>
      </div>

      {courses.map((c) => {
        const classCode = c.registration.course.licenseClassCode;
        const courseLabel = `Hạng ${classCode}, ${gearbox[c.registration.course.transmission].toLowerCase()}`;
        const datItem = datFullOf.get(c.id);
        const d = datItem?.counted;
        const mock = tienDoBoDe(overview, exams.attempts, classCode);
        const theoryPct = percent(mock.done, mock.total);
        const theoryTarget = mock.total > 0 ? Math.ceil(mock.total * 0.9) : 0;
        const theoryMissing = Math.max(0, theoryTarget - mock.done);
        const theoryOk = mock.total > 0 && theoryPct >= 90;

        const datKm = d?.km ?? 0;
        const datMinKm = datItem?.requirement?.minKm ?? 0;
        const datKmPct = d?.kmPercent ?? 0;
        const datHours = d?.hours ?? 0;
        const datMinHours = datItem?.requirement?.minHours ?? 0;
        const datHoursPct = d?.hoursPercent ?? 0;
        const datOk = Boolean(d?.done);
        const datMissingParts: string[] = [];
        if (!datItem) {
          datMissingParts.push("Chưa có dữ liệu DAT");
        } else if (!datOk) {
          if (datMinKm > datKm) datMissingParts.push(`thiếu ${Number((datMinKm - datKm).toFixed(1))} km`);
          if (datMinHours > datHours) datMissingParts.push(`thiếu ${Number((datMinHours - datHours).toFixed(1))} giờ`);
          if (d?.night === "MISSING") datMissingParts.push("chưa đủ chạy ban đêm");
          if (!datMissingParts.length) datMissingParts.push("chưa đủ mốc DAT");
        }

        const duKhaNang = theoryOk && datOk;
        const missingSummary = [
          !theoryOk ? "Lý thuyết (≥ 90%)" : "",
          !datOk ? "chạy DAT (100%)" : "",
        ].filter(Boolean);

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
                done: datItem.counted.done,
              }
            : null,
          recentAttempts,
        };

        return (
          <section
            key={c.id}
            className="space-y-5 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
            aria-label={`Hạng ${classCode}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">{courseLabel}</h2>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                Thực hành: {c.practice.sessions} buổi · {chuGio(c.practice.minutes)}
              </span>
            </div>

            {/* Bảng đánh giá khả năng dự thi */}
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-4">
              <div
                className={`flex items-start gap-3 rounded-lg border p-3.5 ${
                  duKhaNang
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                {duKhaNang ? (
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden="true" />
                )}
                <div>
                  <h3 className="text-sm font-extrabold">
                    {duKhaNang ? "Đã đủ khả năng dự thi" : "Chưa đủ khả năng dự thi"}
                  </h3>
                  <p className="mt-0.5 text-xs opacity-90">
                    {duKhaNang
                      ? "Bạn đã đạt 100% chạy DAT và từ 90% lý thuyết trở lên."
                      : `Còn thiếu điều kiện: ${missingSummary.join(" và ")}.`}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th scope="col" className="px-3 py-2">Tiêu chí</th>
                      <th scope="col" className="px-3 py-2">Điều kiện đủ</th>
                      <th scope="col" className="px-3 py-2">Hiện tại</th>
                      <th scope="col" className="px-3 py-2">Đánh giá</th>
                      <th scope="col" className="px-3 py-2">Cần bổ sung</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-100 align-top">
                      <td className="px-3 py-3 font-semibold text-slate-900">Lý thuyết (bộ đề thi thử)</td>
                      <td className="px-3 py-3 text-slate-700">
                        ≥ 90%
                        {mock.total > 0 ? (
                          <span className="block text-xs text-slate-500">≥ {theoryTarget}/{mock.total} đề</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-900">
                        {theoryPct}%
                        <span className="block text-xs font-normal text-slate-500">
                          {mock.done}/{mock.total} đề
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            theoryOk
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {theoryOk ? "Đạt" : "Chưa đạt"}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        {theoryOk ? (
                          <span className="font-medium text-emerald-700">Đã đạt yêu cầu</span>
                        ) : mock.total > 0 ? (
                          <>
                            Làm thêm <strong>{theoryMissing}</strong> đề{" "}
                            <Link href="/student/exams" className="ml-1 font-semibold text-[#0279b8] underline">
                              Thi thử →
                            </Link>
                          </>
                        ) : (
                          <span>Chưa có bộ đề cho hạng này</span>
                        )}
                      </td>
                    </tr>
                    <tr className="align-top">
                      <td className="px-3 py-3 font-semibold text-slate-900">Chạy DAT đường trường</td>
                      <td className="px-3 py-3 text-slate-700">
                        100%
                        {datMinKm > 0 || datMinHours > 0 ? (
                          <span className="block text-xs text-slate-500">
                            {datMinKm} km · {datMinHours} giờ
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-900">
                        {datItem ? (
                          <>
                            {datKmPct}% km
                            <span className="block text-xs font-normal text-slate-500">
                              {datKm}/{datMinKm} km · {datHoursPct}% giờ ({datHours}/{datMinHours} giờ)
                            </span>
                          </>
                        ) : (
                          <span className="font-normal text-slate-500">Chưa có dữ liệu</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            datOk
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {datOk ? "Đạt" : "Chưa đạt"}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        {datOk ? (
                          <span className="font-medium text-emerald-700">Đã đủ mốc DAT</span>
                        ) : (
                          <>
                            {datMissingParts.join(", ")}{" "}
                            <Link href="/student/dat" className="ml-1 font-semibold text-[#0279b8] underline">
                              Xem DAT →
                            </Link>
                          </>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <BieuDoTienDoBanThan data={chartData} />

            <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Chi tiết số liệu</h3>
              <Bar label="Lý thuyết (thi thử)" value={percent(mock.done, mock.total)} text={`${mock.done}/${mock.total} đề`} />
              <p className="text-sm text-slate-700">
                <span className="font-semibold">Thực hành: </span>
                {c.practice.sessions} buổi có mặt, {chuGio(c.practice.minutes)}
              </p>
              {d ? (
                <>
                  <Bar label="DAT: quãng đường" value={d.kmPercent ?? 0} text={d.kmPercent === null ? `${d.km} km` : `${d.km} km (${d.kmPercent}%)`} />
                  <Bar label="DAT: thời gian" value={d.hoursPercent ?? 0} text={d.hoursPercent === null ? `${d.hours} giờ` : `${d.hours} giờ (${d.hoursPercent}%)`} />
                </>
              ) : null}
            </div>
          </section>
        );
      })}

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Kết quả thi thử</h2>
        {exams.attempts.length ? (
          <ul className="mt-3 space-y-2">
            {exams.attempts.map((a) => (
              <li key={a.id} className="rounded-lg border border-slate-200/80 bg-slate-50/50 px-4 py-3">
                <p className="font-semibold text-slate-900">
                  Hạng {a.examConfig.licenseClassCode}
                  {a.paper ? ` · Đề số ${a.paper.number}` : " · Đề ngẫu nhiên"}, {dateTime(a.startedAt)}
                </p>
                <p className="text-sm text-slate-600">{scoreText(a)}, {verdict(a)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-500">Bạn chưa thi thử lần nào.</p>
        )}
      </section>
    </div>
  );
}
