import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarClock,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  GraduationCap,
  Moon,
  Route,
  ShieldAlert,
  TrendingUp,
  User,
  XCircle,
} from "lucide-react";
import { Bar } from "@/components/student/bar";
import { BieuDoTienDoBanThan } from "@/components/student/progress-charts-lazy";
import { gearbox, date, getExamOverview } from "@/lib/api";
import type { DatEnrollment } from "@/lib/dat";
import { type AttemptRow, tienDoBoDe } from "@/lib/exam";
import type { FeeSummary } from "@/lib/payments";
import { vnd } from "@/lib/payments";
import {
  type DangKyThi,
  type DieuKienDuThi,
  mauDenHan,
  mucDenHan,
  soNgayDen,
  chuDenHan,
  day,
} from "@/lib/groupa";
import { formatLicenseRankLabel, tinhTrangThaiThi } from "@/lib/exam-progression";
import { type BuoiLyThuyet, type Schedule, slot } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { type Overview, percent } from "@/lib/student";
import { tenTrangThai } from "@/components/student/status";

type StudentEligibilityRow = {
  enrollmentId: number;
  status: string;
  licenseClassCode: string;
  transmission: string;
  eligibility: DieuKienDuThi;
};

type UpcomingRow = {
  key: string;
  startsAt: string;
  endsAt: string;
  kind: "THEORY" | "PRACTICE" | "SA_HINH" | "DAT";
  title: string;
  teacher: string;
  locationOrVehicle: string;
  meetingUrl: string | null;
};

const night = { DONE: "Đạt (≥ 2 giờ)", MISSING: "Chưa đủ 2 giờ", NO_DATA: "Chưa có dữ liệu" } as const;

const KIND_META: Record<UpcomingRow["kind"], { label: string; cls: string }> = {
  THEORY: { label: "Lý thuyết (lịch cố định)", cls: "bg-sky-50 text-sky-800 ring-sky-200" },
  PRACTICE: { label: "Thực hành", cls: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  SA_HINH: { label: "Sa hình", cls: "bg-teal-50 text-teal-800 ring-teal-200" },
  DAT: { label: "Chạy DAT", cls: "bg-violet-50 text-violet-800 ring-violet-200" },
};

function classifyPractice(content: string | null): "DAT" | "SA_HINH" | "PRACTICE" {
  const text = content ?? "";
  if (/\bdat\b/i.test(text)) return "DAT";
  if (/sa\s*h[ìi]nh/i.test(text)) return "SA_HINH";
  return "PRACTICE";
}

export default async function BangDieuKhienHocVien() {
  taiTruoc(
    "student/overview",
    "dat/progress",
    "student/exam-registrations",
    "payments/me",
    "student/exams",
    "student/eligibility",
    "student/practice",
    "student/theory-schedules",
  );
  const user = await yeuCauDangNhap("STUDENT");
  const [courses, dat, exams, fees, examOverview, mockExams, eligRows, practiceSchedules, theorySchedules] =
    await Promise.all([
      layDuLieuXacThuc<Overview[]>("student/overview"),
      layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
      layDuLieuXacThuc<DangKyThi[]>("student/exam-registrations"),
      layDuLieuXacThuc<FeeSummary[]>("payments/me").catch(() => [] as FeeSummary[]),
      getExamOverview(),
      layDuLieuXacThuc<{ attempts: AttemptRow[] }>("student/exams").catch(() => ({ attempts: [] as AttemptRow[] })),
      layDuLieuXacThuc<StudentEligibilityRow[]>("student/eligibility").catch(() => [] as StudentEligibilityRow[]),
      layDuLieuXacThuc<Schedule[]>("student/practice").catch(() => [] as Schedule[]),
      layDuLieuXacThuc<BuoiLyThuyet[]>("student/theory-schedules").catch(() => [] as BuoiLyThuyet[]),
    ]);

  const eligOf = new Map(eligRows.map((x) => [x.enrollmentId, x.eligibility]));
  const warns = exams.flatMap((e) => {
    const elig = eligOf.get(e.enrollmentId) ?? e.eligibility;
    const days = soNgayDen(e.session.tuitionDueDate);
    const level = mucDenHan(days);
    return e.status === "PENDING" && elig && !elig.tuition.ok && elig.tuition.debt > 0 && level
      ? [{ e, debt: elig.tuition.debt, days, level }]
      : [];
  });
  const datOf = new Map(dat.map((d) => [d.id, d.dat]));
  const primaryCourse = courses[0];
  const primaryRetakeClass = primaryCourse?.retakeClass
    ? { id: primaryCourse.retakeClass.id, code: primaryCourse.retakeClass.code }
    : null;
  const primaryRetakeReason =
    primaryCourse?.retakeReason === "INELIGIBLE" || primaryCourse?.retakeReason === "FAILED"
      ? primaryCourse.retakeReason
      : null;
  const primaryDat = primaryCourse ? datOf.get(primaryCourse.id) : undefined;
  const primaryElig = primaryCourse ? eligOf.get(primaryCourse.id) : undefined;
  const primaryFee = fees[0];
  const primaryMock = primaryCourse
    ? tienDoBoDe(examOverview, mockExams.attempts, primaryCourse.registration.course.licenseClassCode)
    : { done: 0, passed: 0, submitted: 0, failed: 0, total: 20 };

  const totalTheoryPct = percent(primaryMock.passed, primaryMock.total);
  const datKmPct = primaryDat?.counted.kmPercent ?? primaryElig?.dat.kmPercent ?? 0;

  // 4 tiêu chí bắt buộc từ CSDL thật
  const datKm = primaryElig?.dat.km ?? primaryDat?.counted.km ?? 0;
  const datMinKm =
    primaryElig?.dat.minKm ??
    primaryDat?.requirement?.minKm ??
    (primaryCourse?.registration.course.licenseClassCode === "C1" ? 825 : 810);
  const datKmOk = primaryElig?.dat.kmOk ?? (datMinKm > 0 && datKm >= datMinKm);

  const nightHours = primaryElig?.dat.nightHours ?? primaryDat?.counted.nightHours ?? 0;
  const minNightHours = primaryElig?.dat.minNightHours ?? 2;
  const nightOk = primaryElig?.dat.nightOk ?? nightHours >= minNightHours;

  const saHinhHours = primaryElig?.saHinh?.hours ?? 0;
  const minSaHinhHours = primaryElig?.saHinh?.minHours ?? 2;
  const saHinhOk = primaryElig?.saHinh?.ok ?? saHinhHours >= minSaHinhHours;

  const theoryDone = primaryElig?.theory.done ?? primaryMock.passed;
  const theoryTotal = primaryElig?.theory.total ?? primaryMock.total;
  const theoryOk = primaryElig?.theory.ok ?? (theoryTotal > 0 && theoryDone >= theoryTotal);

  const allMet = primaryElig?.allMet ?? (datKmOk && nightOk && saHinhOk && theoryOk);
  const metCount = [datKmOk, nightOk, saHinhOk, theoryOk].filter(Boolean).length;

  const criteriaCards = [
    {
      idx: 1,
      title: "Quãng đường chạy DAT",
      value: `${datKm}/${datMinKm} km`,
      sub: `Định mức hạng ${primaryCourse?.registration.course.licenseClassCode ?? "B"} (${datMinKm} km)`,
      ok: datKmOk,
      href: "/student/progress#dat",
      icon: Route,
    },
    {
      idx: 2,
      title: "Thời gian chạy ban đêm",
      value: `${nightHours}/${minNightHours} giờ`,
      sub: "Tối thiểu 2 giờ chạy đêm DAT",
      ok: nightOk,
      href: "/student/progress#dat",
      icon: Moon,
    },
    {
      idx: 3,
      title: "Thời gian chạy sa hình",
      value: `${saHinhHours}/${minSaHinhHours} giờ`,
      sub: "Tối thiểu 2 giờ sân sa hình",
      ok: saHinhOk,
      href: "/student/extra-practice",
      icon: Car,
    },
    {
      idx: 4,
      title: "Lý thuyết (20 bộ đề)",
      value: `${theoryDone}/${theoryTotal} bộ đề đạt`,
      sub: "Đạt chuẩn, không sai câu điểm liệt",
      ok: theoryOk,
      href: "/student/exams",
      icon: BookOpen,
    },
  ];

  // Bảng tóm gọn Lịch học sắp tới (Lý thuyết cố định + Thực hành + Sa hình + Chạy DAT)
  // Hiển thị các buổi từ đầu ngày hôm nay (giờ VN) trở đi để không bỏ sót các buổi trong tuần demo
  const todayStartMs = new Date().getTime() - 12 * 3600 * 1000;
  const upcomingRows: UpcomingRow[] = [
    ...theorySchedules
      .filter((t) => t.status !== "CANCELLED" && +new Date(t.endsAt) >= todayStartMs)
      .map((t) => ({
        key: `lt-${t.id}`,
        startsAt: t.startsAt,
        endsAt: t.endsAt,
        kind: "THEORY" as const,
        title: `${t.class.code}${t.content ? ` — ${t.content}` : ""}`,
        teacher: t.teacher.user.name,
        locationOrVehicle: t.room || (t.meetingUrl ? "Phòng học trực tuyến" : "Phòng học trung tâm"),
        meetingUrl: t.meetingUrl,
      })),
    ...practiceSchedules
      .filter((s) => s.status !== "CANCELLED" && +new Date(s.endsAt) >= todayStartMs)
      .map((s) => ({
        key: `th-${s.id}`,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        kind: classifyPractice(s.content),
        title: s.content || "Thực hành lái xe",
        teacher: s.teacher.user.name,
        locationOrVehicle: s.vehicle?.plate ? `Xe ${s.vehicle.plate}` : "Chưa gán xe",
        meetingUrl: null,
      })),
  ]
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))
    .slice(0, 8);

  const primaryLicenseLabel = primaryCourse
    ? formatLicenseRankLabel(
        primaryCourse.registration.course.licenseClassCode,
        primaryCourse.registration.course.transmission,
      )
    : null;
  const examProg = tinhTrangThaiThi(
    exams
      .filter((e) => !primaryCourse || e.enrollmentId === primaryCourse.id)
      .map((e) => ({
        id: e.id,
        kind: e.session.kind,
        examDate: e.session.examDate,
        status: e.status,
        result: e.result,
        theoryResult: e.theoryResult ?? null,
        saHinhResult: e.saHinhResult ?? null,
      })),
    primaryCourse?.status,
    primaryRetakeClass,
    primaryRetakeReason,
    primaryLicenseLabel,
  );

  return (
    <div className="space-y-6">
      {examProg.stage === "LICENSED" ? (
        <Link
          href="/student/exam-schedule#ket-qua-thi"
          className="flex items-start gap-3 rounded-xl border-2 border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950 shadow-sm transition hover:border-emerald-400"
        >
          <GraduationCap className="mt-0.5 size-6 shrink-0 text-emerald-700" aria-hidden="true" />
          <div>
            <p className="font-extrabold">{examProg.badgeLabel}</p>
            <p className="mt-0.5 text-xs font-medium text-emerald-900">{examProg.detail}</p>
          </div>
        </Link>
      ) : null}

      {/* Banner cảnh báo công nợ học phí nếu có */}
      {warns.map(({ e, debt, days, level }) => (
        <Link
          key={e.id}
          href="/student/payments"
          role="alert"
          className={`flex items-center gap-3 rounded-xl border-l-4 p-4 text-sm font-semibold shadow-sm ${mauDenHan[level as keyof typeof mauDenHan]}`}
        >
          <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
          <span>
            Bạn còn nợ học phí {debt.toLocaleString("vi-VN")}đ (hạn hoàn tất trước{" "}
            {day(e.session.tuitionDueDate)}: {chuDenHan(days)}). Vui lòng hoàn tất toàn bộ học phí.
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
              {primaryCourse?.retakeClass ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="size-4 text-[#0279b8]" aria-hidden="true" />
                    Khóa mới: <strong className="text-slate-800">{primaryCourse.retakeClass.name}</strong> (KG{" "}
                    {date(primaryCourse.retakeClass.startDate)})
                  </span>
                  {primaryCourse.class ? (
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      Khóa cũ: <strong className="font-semibold text-slate-600">{primaryCourse.class.name}</strong>
                    </span>
                  ) : null}
                </>
              ) : primaryCourse?.class ? (
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="size-4 text-slate-400" aria-hidden="true" />
                  Lớp: <strong className="text-slate-800">{primaryCourse.class.name}</strong> (KG {date(primaryCourse.class.startDate)})
                </span>
              ) : null}
            </div>
          </div>

          {primaryCourse ? (
            <div className="flex flex-wrap gap-2">
              <Link
                href="/student/schedule"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Calendar className="size-4 text-[#0279b8]" aria-hidden="true" />
                Xem lịch học
              </Link>
              <Link
                href="/student/extra-practice"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0279b8] px-3.5 py-2 text-xs font-bold text-white hover:opacity-95"
              >
                <Car className="size-4" aria-hidden="true" />
                Đăng ký giờ sa hình
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      {/* KHUNG KẾT LUẬN ĐIỀU KIỆN DỰ THI NỔI BẬT NGAY ĐẦU TRANG (4 TIÊU CHÍ BẮT BUỘC) */}
      {primaryCourse ? (
        <section
          aria-labelledby="ket-luan-du-thi"
          className={`rounded-2xl border-2 p-5 shadow-sm sm:p-6 ${
            allMet
              ? "border-emerald-300 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60"
              : "border-amber-300 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/50"
          }`}
        >
          <div className="flex flex-col gap-3 border-b border-slate-200/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span
                className={`inline-flex size-11 shrink-0 items-center justify-center rounded-xl ${
                  allMet ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"
                }`}
              >
                {allMet ? (
                  <CheckCircle2 className="size-6" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="size-6" aria-hidden="true" />
                )}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="ket-luan-du-thi" className="text-lg font-extrabold tracking-tight text-slate-900">
                    {allMet ? "KẾT LUẬN: ĐỦ ĐIỀU KIỆN DỰ THI" : "KẾT LUẬN: CHƯA ĐỦ ĐIỀU KIỆN DỰ THI"}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ring-1 ${
                      allMet
                        ? "bg-emerald-100 text-emerald-800 ring-emerald-300"
                        : "bg-amber-100 text-amber-900 ring-amber-300"
                    }`}
                  >
                    {metCount}/4 tiêu chí đạt
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {allMet
                    ? "Bạn đã hoàn thành 100% cả 4 tiêu chí bắt buộc. Giáo viên và Admin có thể đề xuất & duyệt kỳ thi sát hạch cho bạn."
                    : "Bạn cần hoàn thành đầy đủ cả 4 tiêu chí bắt buộc bên dưới để được xếp lịch dự thi tốt nghiệp và sát hạch."}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link
                href="/student/progress"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Chi tiết tiến độ
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/student/exam-schedule"
                className="inline-flex items-center gap-1 rounded-lg bg-[#0b3c59] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95"
              >
                Xem lịch thi
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* 4 tiêu chí bắt buộc trực diện */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {criteriaCards.map((c) => {
              const Icon = c.icon;
              return (
                <Link
                  key={c.idx}
                  href={c.href}
                  className={`flex flex-col justify-between rounded-xl border bg-white p-4 transition-all hover:shadow-sm ${
                    c.ok ? "border-emerald-200 hover:border-emerald-300" : "border-red-200 hover:border-red-300"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <Icon className={`size-4 ${c.ok ? "text-emerald-600" : "text-amber-600"}`} aria-hidden="true" />
                        {c.idx}. {c.title}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${
                          c.ok
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-red-50 text-red-700 ring-red-200"
                        }`}
                      >
                        {c.ok ? (
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                        ) : (
                          <XCircle className="size-3" aria-hidden="true" />
                        )}
                        {c.ok ? "Đạt" : "Chưa đạt"}
                      </span>
                    </div>
                    <p className="mt-2.5 text-xl font-extrabold tracking-tight text-slate-900">{c.value}</p>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">{c.sub}</p>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* BẢNG TÓM GỌN LỊCH HỌC SẮP TỚI (LÝ THUYẾT CỐ ĐỊNH, THỰC HÀNH, SA HÌNH, DAT) */}
      <section
        aria-labelledby="lich-hoc-sap-toi"
        className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 id="lich-hoc-sap-toi" className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <CalendarClock className="size-5 text-[#0279b8]" aria-hidden="true" />
              Lịch học sắp tới ({upcomingRows.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Gồm buổi học <strong>Lý thuyết theo lịch ngày giờ cố định</strong> (phòng học / link online), Thực hành, Sa hình và Chạy DAT.
            </p>
          </div>
          <Link
            href="/student/schedule"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0279b8] hover:underline"
          >
            Xem đầy đủ lịch học
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        {upcomingRows.length ? (
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5">Ngày &amp; khung giờ</th>
                  <th scope="col" className="px-3.5 py-2.5">Loại buổi</th>
                  <th scope="col" className="px-3.5 py-2.5">Nội dung / Lớp</th>
                  <th scope="col" className="px-3.5 py-2.5">Giáo viên</th>
                  <th scope="col" className="px-3.5 py-2.5">Phòng / Link / Xe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {upcomingRows.map((row) => {
                  const meta = KIND_META[row.kind];
                  return (
                    <tr key={row.key} className="align-top hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-xs font-bold text-slate-900">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="size-3.5 text-slate-400" aria-hidden="true" />
                          {slot(row.startsAt, row.endsAt)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-xs text-slate-700">{row.title}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-xs font-medium text-slate-800">
                        {row.teacher}
                      </td>
                      <td className="px-3.5 py-2.5 text-xs text-slate-700">
                        <span className="font-semibold">{row.locationOrVehicle}</span>
                        {row.meetingUrl ? (
                          <a
                            href={row.meetingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="ml-2 inline-flex items-center gap-1 font-bold text-[#0279b8] underline"
                          >
                            Vào lớp đúng giờ
                            <ExternalLink className="size-3" aria-hidden="true" />
                          </a>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500">
            Chưa có lịch học sắp tới. Khi trung tâm xếp lịch Lý thuyết cố định hoặc lịch Thực hành / DAT, buổi học sẽ hiển thị ngay tại đây.
          </div>
        )}
      </section>

      {/* Biểu đồ trực quan 4 hạng mục */}
      {primaryCourse ? (
        <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Biểu đồ tiến độ 4 hạng mục dự thi</h2>
              <p className="text-xs text-slate-500">
                Theo dõi trực quan Lý thuyết (20 đề đạt), Chạy DAT (km), 2 giờ Sa hình và 2 giờ Chạy đêm.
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
                    minKm: primaryDat.requirement?.minKm ?? datMinKm,
                    kmPercent: primaryDat.counted.kmPercent ?? datKmPct,
                    hours: primaryDat.counted.hours,
                    minHours: primaryDat.requirement?.minHours ?? 0,
                    hoursPercent: primaryDat.counted.hoursPercent ?? 0,
                    night: primaryDat.counted.night,
                    nightHours,
                    minNightHours,
                    done: primaryDat.counted.done,
                  }
                : null,
              saHinh: {
                hours: saHinhHours,
                minHours: minSaHinhHours,
                percent: primaryElig?.saHinh?.percent ?? 0,
                ok: saHinhOk,
              },
              night: {
                hours: nightHours,
                minHours: minNightHours,
                percent: Math.min(100, Math.round((nightHours / minNightHours) * 100)),
                ok: nightOk,
              },
            }}
          />
        </section>
      ) : null}

      {/* Lộ trình, Lịch thi, Học phí và Chi tiết khóa học */}
      <div className="space-y-6">
          {/* Lộ trình học & thi */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Lộ trình học &amp; thi</h2>
            <ol className="mt-4 grid gap-3 sm:grid-cols-4">
              {(() => {
                const feePct =
                  primaryFee && primaryFee.total > 0
                    ? Math.min(100, Math.round((primaryFee.paid / primaryFee.total) * 100))
                    : 0;
                const feeDone = !!primaryFee && primaryFee.total > 0 && primaryFee.debt === 0;
                const feePartial = !!primaryFee && primaryFee.paid > 0 && primaryFee.debt > 0;
                const feeSub = feePartial ? `Đã đóng ${feePct}%` : undefined;

                const steps: {
                  label: string;
                  done: boolean;
                  partial?: boolean;
                  subLabel?: string;
                  href: string;
                }[] = [
                  { label: "Học phí", done: feeDone, partial: feePartial, subLabel: feeSub, href: "/student/payments" },
                  {
                    label: "Lý thuyết",
                    done: theoryOk,
                    partial: theoryDone > 0 && !theoryOk,
                    subLabel: theoryDone > 0 && !theoryOk ? `${theoryDone}/${theoryTotal} đề` : undefined,
                    href: "/student/exams",
                  },
                  { label: "DAT", done: datKmOk && nightOk, href: "/student/progress#dat" },
                  {
                    label: "Sát hạch",
                    done: examProg.isFinished,
                    partial: !examProg.isFinished && examProg.stage !== "NONE",
                    subLabel: examProg.isFinished
                      ? primaryLicenseLabel
                        ? `Cấp bằng ${primaryLicenseLabel}`
                        : "Được cấp bằng"
                      : examProg.stage !== "NONE"
                        ? examProg.badgeLabel
                        : undefined,
                    href: "/student/exam-schedule",
                  },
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
                        <span
                          className={`mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            step.done ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {step.subLabel}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ));
              })()}
            </ol>
          </section>

          {/* Lịch thi & Học phí nhanh */}
          <div className="grid gap-4 sm:grid-cols-2">
            <section
              className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
              aria-labelledby="lich-thi-tt"
            >
              <h2 id="lich-thi-tt" className="text-base font-bold text-slate-900">Lịch thi &amp; Điều kiện dự thi</h2>
              {exams.length ? (
                <p className="mt-2 text-sm text-slate-700">
                  Bạn đã có {exams.length} đăng ký kỳ thi.{" "}
                  <Link href="/student/exam-schedule" className="font-semibold text-sky-700 underline">
                    Xem lịch thi
                  </Link>
                </p>
              ) : (
                <p className="mt-2 text-sm text-slate-600">
                  Hoàn thành đủ 4 tiêu chí để được sắp lịch thi.{" "}
                  <Link href="/student/progress" className="font-semibold text-sky-700 underline">
                    Xem tiến độ &amp; DAT
                  </Link>
                </p>
              )}
            </section>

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

          {/* Chi tiết khóa học */}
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

                  <div className="mt-4 space-y-3">
                    <Bar
                      label="Tự ôn & Thi thử Lý thuyết (chỉ tính đề đạt)"
                      value={percent(mock.passed, mock.total)}
                      text={`${mock.passed}/${mock.total} đề đạt (${totalTheoryPct}%)`}
                    />
                    <Bar
                      label="Sa hình (tối thiểu 2 giờ)"
                      value={eligOf.get(c.id)?.saHinh?.percent ?? 0}
                      text={`${eligOf.get(c.id)?.saHinh?.hours ?? 0}/2 giờ`}
                    />
                  </div>

                  {d ? (
                    <div className="mt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        DAT (chỉ tính phiên đã xác minh)
                      </p>
                      <ul className="mt-2 grid grid-cols-3 gap-2 text-center">
                        <li className="rounded-lg bg-slate-50 p-2.5">
                          <span className="block text-lg font-extrabold text-slate-900">
                            {Number(d.counted.km.toFixed(1))}
                          </span>
                          <span className="text-xs text-slate-500">km{d.requirement ? ` / ${d.requirement.minKm}` : ""}</span>
                        </li>
                        <li className="rounded-lg bg-slate-50 p-2.5">
                          <span className="block text-lg font-extrabold text-slate-900">
                            {Number(d.counted.hours.toFixed(2))}
                          </span>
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
    </div>
  );
}
