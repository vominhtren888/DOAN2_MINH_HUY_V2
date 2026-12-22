import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileText,
  GraduationCap,
  HelpCircle,
  Route,
  TrendingUp,
  User,
} from "lucide-react";
import { KhungThongBao } from "@/components/portal/notifications";
import { Bar } from "@/components/student/bar";
import { BieuDoTienDoBanThan } from "@/components/student/progress-charts-lazy";
import { gearbox, date, getExamOverview } from "@/lib/api";
import type { DatEnrollment } from "@/lib/dat";
import { type AttemptRow, tienDoBoDe } from "@/lib/exam";
import type { FeeSummary } from "@/lib/payments";
import { vnd } from "@/lib/payments";
import { type BoGiayTo, tenGiayTo, type DangKyThi, mauDenHan, mucDenHan, soNgayDen, chuDenHan, day } from "@/lib/groupa";
import { slot } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { chuGio, type Overview, percent } from "@/lib/student";
import { tenTrangThai } from "@/components/student/status";

const night = { DONE: "Đã đủ", MISSING: "Chưa đủ", NO_DATA: "Chưa có dữ liệu" } as const;

export default async function BangDieuKhienHocVien() {
  taiTruoc("student/overview", "dat/progress", "student/documents", "student/exam-registrations", "payments/me", "student/exams");
  const user = await yeuCauDangNhap("STUDENT");
  const [courses, dat, docs, exams, fees, examOverview, mockExams] = await Promise.all([
    layDuLieuXacThuc<Overview[]>("student/overview"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<BoGiayTo[]>("student/documents"),
    layDuLieuXacThuc<DangKyThi[]>("student/exam-registrations"),
    layDuLieuXacThuc<FeeSummary[]>("payments/me").catch(() => [] as FeeSummary[]),
    getExamOverview(),
    layDuLieuXacThuc<{ attempts: AttemptRow[] }>("student/exams").catch(() => ({ attempts: [] as AttemptRow[] })),
  ]);
  const todo = docs.flatMap((s) => s.documents).filter((d) => d.status === "MISSING");
  const warns = exams.flatMap((e) => {
    const days = soNgayDen(e.session.tuitionDueDate);
    const level = mucDenHan(days);
    return e.status === "PENDING" && e.eligibility && !e.eligibility.tuition.ok && e.eligibility.tuition.debt > 0 && level ? [{ e, days, level }] : [];
  });
  const datOf = new Map(dat.map((d) => [d.id, d.dat]));
  const primaryCourse = courses[0];
  const primaryDat = primaryCourse ? datOf.get(primaryCourse.id) : undefined;
  const primaryFee = fees[0];
  const primaryMock = primaryCourse
    ? tienDoBoDe(examOverview, mockExams.attempts, primaryCourse.registration.course.licenseClassCode)
    : { done: 0, passed: 0, total: 0 };
  const totalTheoryPct = percent(primaryMock.done, primaryMock.total);
  const datKmPct = primaryDat?.counted.kmPercent ?? 0;

  return (
    <div className="space-y-6">
      {/* Banner cảnh báo nợ đợt 2 nếu có */}
      {warns.map(({ e, days, level }) => (
        <Link
          key={e.id}
          href="/student/exam-schedule"
          role="alert"
          className={`flex items-center gap-3 rounded-xl border-l-4 p-4 text-sm font-semibold shadow-sm ${mauDenHan[level as keyof typeof mauDenHan]}`}
        >
          <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
          <span>
            Hạn đóng 50% học phí đợt 2 (trước {day(e.session.tuitionDueDate)}): {chuDenHan(days)}. Bạn còn nợ{" "}
            {e.eligibility!.tuition.debt.toLocaleString("vi-VN")}đ.
          </span>
        </Link>
      ))}

      {/* Banner tổng quan học viên */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Xin chào, {user.name}</h1>
              {primaryCourse ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-3 py-0.5 text-xs font-bold text-sky-700 ring-1 ring-sky-200">
                  <GraduationCap className="size-3.5" aria-hidden="true" />
                  Hạng {primaryCourse.registration.course.licenseClassCode} ·{" "}
                  {gearbox[primaryCourse.registration.course.transmission].toLowerCase()}
                </span>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <User className="size-4 text-slate-400" aria-hidden="true" />
                Giáo viên: <strong className="text-slate-800">{primaryCourse?.teacher ?? "Chưa phân công"}</strong>
              </span>
              {primaryCourse?.class ? (
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="size-4 text-slate-400" aria-hidden="true" />
                  Lớp: <strong className="text-slate-800">{primaryCourse.class.name}</strong> (KG {date(primaryCourse.class.startDate)})
                </span>
              ) : null}
            </div>
          </div>

          {primaryCourse ? (
            <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-80">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span>Lý thuyết</span>
                  <span className="text-sky-700">{totalTheoryPct}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-sky-600" style={{ width: `${totalTheoryPct}%` }} />
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span>DAT (km)</span>
                  <span className="text-emerald-700">{datKmPct}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-emerald-600" style={{ width: `${datKmPct}%` }} />
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Hàng KPI Cards (4 cột) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/student/exams"
          className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:border-sky-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tiến độ lý thuyết</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {primaryMock.done}/{primaryMock.total}
                <span className="ml-1 text-sm font-semibold text-slate-400">đề</span>
              </p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100">
              <BookOpen className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-xs font-semibold text-sky-700">
            {totalTheoryPct}% hoàn thành{primaryMock.passed > 0 ? ` · đạt ${primaryMock.passed} đề` : ""}
          </p>
        </Link>

        <Link
          href="/student/dat"
          className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tiến độ DAT</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {primaryDat ? `${primaryDat.counted.km}` : "0"}
                <span className="text-sm font-semibold text-slate-400">
                  {primaryDat?.requirement ? ` / ${primaryDat.requirement.minKm} km` : " km"}
                </span>
              </p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
              <Route className="size-5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-600" style={{ width: `${datKmPct}%` }} />
          </div>
        </Link>

        <Link
          href="/student/schedule"
          className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:border-teal-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Lịch tập sắp tới</p>
              <p className="mt-2 text-sm font-bold text-slate-900">
                {primaryCourse?.nextSchedule
                  ? slot(primaryCourse.nextSchedule.startsAt, primaryCourse.nextSchedule.endsAt)
                  : "Chưa có lịch"}
              </p>
            </div>
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
              <CalendarClock className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {primaryCourse ? `${primaryCourse.practice.sessions} buổi đã tập · ${chuGio(primaryCourse.practice.minutes)}` : "Xem lịch học"}
          </p>
        </Link>

        <Link
          href="/student/payments"
          className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:border-amber-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Học phí</p>
              <p className={`mt-2 text-xl font-extrabold ${primaryFee?.debt ? "text-amber-600" : "text-emerald-700"}`}>
                {primaryFee ? (primaryFee.debt > 0 ? `Còn ${vnd(primaryFee.debt)}` : "Đã đóng đủ") : "-"}
              </p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
              <CreditCard className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-xs font-semibold text-sky-700">Xem đợt đóng &amp; hóa đơn →</p>
        </Link>
      </div>

      {/* Biểu đồ trực quan Lý thuyết & DAT */}
      {primaryCourse ? (
        <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Biểu đồ tiến độ Lý thuyết &amp; DAT</h2>
              <p className="text-xs text-slate-500">
                Theo dõi trực quan số đề thi thử đã hoàn thành và số km đường trường đã xác minh.
              </p>
            </div>
            <Link
              href="/student/progress"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
            >
              <TrendingUp className="size-3.5" aria-hidden="true" />
              Xem trang Tiến độ bản thân
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <BieuDoTienDoBanThan
            compact
            data={{
              courseLabel: `Hạng ${primaryCourse.registration.course.licenseClassCode}, ${gearbox[primaryCourse.registration.course.transmission].toLowerCase()}`,
              theory: primaryMock,
              dat: primaryDat
                ? {
                    km: primaryDat.counted.km,
                    minKm: primaryDat.requirement?.minKm ?? 0,
                    kmPercent: primaryDat.counted.kmPercent ?? 0,
                    hours: primaryDat.counted.hours,
                    minHours: primaryDat.requirement?.minHours ?? 0,
                    hoursPercent: primaryDat.counted.hoursPercent ?? 0,
                    night: primaryDat.counted.night,
                    done: primaryDat.counted.done,
                  }
                : null,
            }}
          />
        </section>
      ) : null}

      {/* Bố cục lưới 2 cột (8 / 4) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Lộ trình học & thi */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Lộ trình học &amp; thi</h2>
            <ol className="mt-4 grid gap-3 sm:grid-cols-5">
              {(() => {
                const feePct =
                  primaryFee && primaryFee.total > 0
                    ? Math.min(100, Math.round((primaryFee.paid / primaryFee.total) * 100))
                    : 0;
                const feeDone = !!primaryFee && primaryFee.total > 0 && primaryFee.debt === 0;
                const feePartial = !!primaryFee && primaryFee.paid > 0 && primaryFee.debt > 0;
                const paidInstallments = primaryFee?.items?.filter((it) => it.paid).length ?? 0;
                const feeSub = feePartial
                  ? paidInstallments > 0
                    ? `Đợt ${paidInstallments} (${feePct}%)`
                    : `Đã đóng ${feePct}%`
                  : undefined;

                const steps: {
                  label: string;
                  done: boolean;
                  partial?: boolean;
                  subLabel?: string;
                  href: string;
                }[] = [
                  { label: "Hồ sơ", done: todo.length === 0, href: "/student/profile" },
                  { label: "Học phí", done: feeDone, partial: feePartial, subLabel: feeSub, href: "/student/payments" },
                  {
                    label: "Lý thuyết",
                    done: primaryMock.total > 0 && primaryMock.done >= primaryMock.total,
                    partial: primaryMock.done > 0 && primaryMock.done < primaryMock.total,
                    subLabel:
                      primaryMock.done > 0 && primaryMock.done < primaryMock.total
                        ? `${primaryMock.done}/${primaryMock.total} đề`
                        : undefined,
                    href: "/student/exams",
                  },
                  { label: "DAT", done: !!primaryDat?.counted.done, href: "/student/dat" },
                  { label: "Sát hạch", done: exams.some((e) => e.status === "APPROVED"), href: "/student/exam-schedule" },
                ];

                return steps.map((step, i) => (
                  <li key={step.label}>
                    <Link
                      href={step.href}
                      className={`flex h-full flex-col items-center justify-center rounded-xl border p-3 text-center transition-colors ${
                        step.done
                          ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                          : step.partial
                            ? "border-amber-300 bg-amber-50/70 text-amber-900 hover:border-amber-400"
                            : "border-slate-200 bg-slate-50/50 text-slate-600 hover:border-sky-300"
                      }`}
                    >
                      <span
                        className={`inline-flex size-7 items-center justify-center rounded-full text-xs font-bold ${
                          step.done
                            ? "bg-emerald-600 text-white"
                            : step.partial
                              ? "bg-amber-500 text-white"
                              : "bg-white text-slate-500 ring-1 ring-slate-200"
                        }`}
                      >
                        {step.done ? <CheckCircle2 className="size-4" aria-hidden="true" /> : i + 1}
                      </span>
                      <span className="mt-1.5 text-xs font-semibold">{step.label}</span>
                      {step.subLabel ? (
                        <span className="mt-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {step.subLabel}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ));
              })()}
            </ol>
          </section>

          {/* Hồ sơ cá nhân */}
          <section
            className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
            aria-labelledby="ho-so-tt"
          >
            <h2 id="ho-so-tt" className="text-base font-bold text-slate-900">Hồ sơ cá nhân</h2>
            {todo.length ? (
              <p className="mt-2 text-sm text-amber-800">
                Còn thiếu: {[...new Set(todo.map((d) => tenGiayTo[d.type]))].join(", ")}.{" "}
                <Link href="/student/profile" className="font-semibold text-sky-700 underline">Cập nhật</Link>
              </p>
            ) : (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Đã nộp đủ giấy tờ.
              </p>
            )}
            {exams.length ? (
              <p className="mt-1 text-sm text-slate-600">
                Kỳ thi gần nhất:{" "}
                <Link href="/student/exam-schedule" className="font-semibold text-sky-700 underline">
                  xem lịch và điều kiện dự thi
                </Link>
              </p>
            ) : null}
          </section>

          {/* Chi tiết khóa học & lịch tập */}
          {courses.length ? null : (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              Tài khoản này chưa được ghi danh vào khóa học nào.
            </p>
          )}
          <div className="space-y-4">
            {courses.map((c) => {
              const d = datOf.get(c.id);
              const { course } = c.registration;
              const mock = tienDoBoDe(examOverview, mockExams.attempts, course.licenseClassCode);
              return (
                <section
                  key={c.id}
                  aria-labelledby={`c-${c.id}`}
                  className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <h2 id={`c-${c.id}`} className="text-base font-bold text-slate-900">
                      Hạng {course.licenseClassCode}, {gearbox[course.transmission].toLowerCase()}
                    </h2>
                    <span className="rounded-full bg-sky-50 px-3 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
                      {tenTrangThai[c.status] ?? c.status}
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Lịch tập gần nhất</p>
                    {c.nextSchedule ? (
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {slot(c.nextSchedule.startsAt, c.nextSchedule.endsAt)}
                        {c.nextSchedule.vehicle ? `, xe ${c.nextSchedule.vehicle.plate}` : ""}
                        {c.nextSchedule.status === "SCHEDULED" ? " (chờ giáo viên xác nhận)" : ""}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-slate-500">Chưa có lịch sắp tới.</p>
                    )}
                  </div>

                  <div className="mt-4 space-y-3">
                    <Bar
                      label="Lý thuyết"
                      value={percent(mock.done, mock.total)}
                      text={`${mock.done}/${mock.total} đề thi thử`}
                    />
                    <p className="text-sm text-slate-600">
                      <span className="font-semibold text-slate-800">Thực hành: </span>
                      {c.practice.sessions} buổi có mặt, {chuGio(c.practice.minutes)}
                    </p>
                  </div>

                  {d ? (
                    <div className="mt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        DAT (chỉ tính phiên đã xác minh)
                      </p>
                      <ul className="mt-2 grid grid-cols-3 gap-2 text-center">
                        <li className="rounded-lg bg-slate-50 p-2.5">
                          <span className="block text-lg font-extrabold text-slate-900">{d.counted.km}</span>
                          <span className="text-xs text-slate-500">km{d.requirement ? ` / ${d.requirement.minKm}` : ""}</span>
                        </li>
                        <li className="rounded-lg bg-slate-50 p-2.5">
                          <span className="block text-lg font-extrabold text-slate-900">{d.counted.hours}</span>
                          <span className="text-xs text-slate-500">giờ{d.requirement ? ` / ${d.requirement.minHours}` : ""}</span>
                        </li>
                        <li className="rounded-lg bg-slate-50 p-2.5">
                          <span className="block text-sm font-extrabold text-slate-900">
                            {d.counted.night ? night[d.counted.night] : "Không yêu cầu"}
                          </span>
                          <span className="text-xs text-slate-500">chạy ban đêm</span>
                        </li>
                      </ul>
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        </div>

        {/* Cột phải */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Học nhanh</h2>
            <div className="mt-3 space-y-2">
              <Link
                href="/student/practice-questions"
                className="flex items-center justify-between rounded-lg bg-[#0279b8] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="size-4" aria-hidden="true" />
                  Ôn 600 câu lý thuyết
                </span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/student/exams"
                className="flex items-center justify-between rounded-lg bg-amber-400 px-4 py-3 text-sm font-semibold text-navy shadow-sm hover:bg-amber-300"
              >
                <span className="flex items-center gap-2">
                  <Award className="size-4" aria-hidden="true" />
                  Thi thử
                </span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/student/progress"
                className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <span className="flex items-center gap-2">
                  <TrendingUp className="size-4 text-emerald-600" aria-hidden="true" />
                  Tiến độ bản thân
                </span>
                <ArrowRight className="size-4 text-emerald-600" aria-hidden="true" />
              </Link>
              <Link
                href="/student/theory"
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="size-4 text-sky-600" aria-hidden="true" />
                  Tra cứu câu hỏi
                </span>
                <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
              </Link>
              <Link
                href="/student/payments"
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <FileText className="size-4 text-emerald-600" aria-hidden="true" />
                  Xem học phí &amp; hóa đơn PDF
                </span>
                <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
              </Link>
            </div>
          </section>

          <KhungThongBao />
        </div>
      </div>
    </div>
  );
}
