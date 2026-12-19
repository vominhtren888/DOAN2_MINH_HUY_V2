import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Info,
  MessageSquarePlus,
  Plus,
  Users,
} from "lucide-react";
import { KhungThongBao } from "@/components/portal/notifications";
import { TheLichHoc } from "@/components/portal/practice";
import type { DatEnrollment } from "@/lib/dat";
import { type Schedule, sapToi } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { alertsOf, requestStatusName, type StudentRow, type TeacherRequest } from "@/lib/teacher";
import { NutXacNhan } from "../practice-actions";
import { NutTaiFile } from "@/components/portal/tai-file";

export default async function BangDieuKhienGiaoVien() {
  taiTruoc("teacher/students", "teacher/practice/schedules", "dat/progress", "teacher/requests");
  const user = await yeuCauDangNhap("TEACHER");
  const [students, schedules, dat, requests] = await Promise.all([
    layDuLieuXacThuc<StudentRow[]>("teacher/students"),
    layDuLieuXacThuc<Schedule[]>("teacher/practice/schedules"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<TeacherRequest[]>("teacher/requests").catch(() => [] as TeacherRequest[]),
  ]);
  const answered = requests.filter((r) => r.status !== "PENDING").slice(0, 3);
  const datOf = new Map(dat.map((d) => [d.id, d.dat]));
  const next = schedules.filter(sapToi).toReversed();
  const pending = next.filter((s) => s.status === "SCHEDULED").length;
  const warned = students.flatMap((s) => {
    const alerts = alertsOf(s, schedules, datOf.get(s.id));
    return alerts.length ? [{ s, alerts }] : [];
  });
  const datDoneCount = dat.filter((d) => d.dat.counted.done).length;

  return (
    <div className="space-y-6">
      {/* Header chào mừng */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Xin chào, {user.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Theo dõi nhanh học viên phụ trách, lịch thực hành và tiến độ DAT trong ngày.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/teacher/driving-practice"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95"
          >
            <Plus className="size-4" aria-hidden="true" />
            Ghi nhận buổi học
          </Link>
          <Link
            href="/teacher/dat"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="size-4 text-teal-600" aria-hidden="true" />
            Nhập DAT Excel
          </Link>
        </div>
      </div>

      {/* Hàng KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/teacher/students"
          className="group rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:border-sky-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Học viên phụ trách</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">{students.length}</p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100">
              <Users className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 group-hover:underline">
            Xem danh sách <ArrowRight className="size-3.5" aria-hidden="true" />
          </p>
        </Link>

        <Link
          href="/teacher/schedule"
          className="group rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:border-teal-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Lịch sắp tới</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">{next.length}</p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
              <CalendarClock className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500">
            {pending ? (
              <span className="font-semibold text-amber-700">{pending} lịch chờ xác nhận</span>
            ) : (
              "Tất cả lịch đã xác nhận"
            )}
          </p>
        </Link>

        <Link
          href="/teacher/dat"
          className="group rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Đạt chuẩn DAT</p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {datDoneCount}
                <span className="text-base font-semibold text-slate-400"> / {dat.length}</span>
              </p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
              <CheckCircle2 className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 group-hover:underline">
            Mở tiến độ DAT <ArrowRight className="size-3.5" aria-hidden="true" />
          </p>
        </Link>

        <a
          href="#warn"
          className="group rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:border-amber-300 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cần chú ý</p>
              <p className={`mt-2 text-3xl font-extrabold ${warned.length ? "text-amber-600" : "text-slate-900"}`}>
                {warned.length}
              </p>
            </div>
            <span className="inline-flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500">
            {warned.length ? "Học viên cần nhắc tiến độ" : "Tiến độ học viên ổn định"}
          </p>
        </a>
      </div>

      {/* Bố cục lưới 2 cột (8 / 4) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Lịch thực hành sắp tới */}
          <section
            aria-labelledby="next"
            className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <h2 id="next" className="text-base font-bold text-slate-900">Lịch thực hành sắp tới</h2>
                {pending ? (
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                    {pending} chờ xác nhận
                  </span>
                ) : null}
              </div>
              <Link
                href="/teacher/schedule"
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
              >
                Xem tất cả <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {next.length ? (
              <ul className="mt-4 space-y-3">
                {next.slice(0, 5).map((s) => (
                  <TheLichHoc key={s.id} schedule={s} who="student">
                    {s.status === "SCHEDULED" ? (
                      <div className="mt-2">
                        <NutXacNhan id={s.id} />
                      </div>
                    ) : null}
                  </TheLichHoc>
                ))}
              </ul>
            ) : (
              <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
                <CalendarClock className="size-8 text-slate-300" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-700">Chưa có lịch sắp tới.</p>
                <p className="text-xs text-slate-500">Đăng ký lịch rảnh để trung tâm phân công buổi tập mới.</p>
                <Link
                  href="/teacher/schedule"
                  className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cập nhật lịch dạy, lịch rảnh
                </Link>
              </div>
            )}
          </section>

          {/* Học viên cần chú ý */}
          <section
            aria-labelledby="warn"
            className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <h2 id="warn" className="text-base font-bold text-slate-900">Học viên cần chú ý</h2>
                {warned.length ? (
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                    {warned.length} học viên
                  </span>
                ) : null}
              </div>
              <Link
                href="/teacher/students"
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
              >
                Xem tất cả <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {warned.length ? (
              <ul className="mt-4 space-y-3">
                {warned.map(({ s, alerts }) => (
                  <li
                    key={s.id}
                    className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/teacher/students/${s.id}`}
                        className="font-semibold text-sky-700 hover:underline"
                      >
                        {s.student.user.name}
                      </Link>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        Cần nhắc
                      </span>
                    </div>
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-slate-700">
                      {alerts.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
                <CheckCircle2 className="size-8 text-emerald-400" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-700">Chưa có học viên nào chậm tiến độ.</p>
                <p className="text-xs text-slate-500">Toàn bộ học viên phụ trách đang học đúng kế hoạch.</p>
              </div>
            )}

            <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
              <Info className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>Hệ thống tự động nhắc tiến độ cho học viên đang học chưa hoàn thành đủ mốc lý thuyết hoặc DAT.</span>
            </p>
          </section>
        </div>

        {/* Cột phải */}
        <div className="space-y-6 lg:col-span-4">
          <KhungThongBao title="Thông báo và nhắc lịch mới nhất">
            {answered.length ? (
              <ul className="mt-3 space-y-2">
                {answered.map((r) => (
                  <li key={r.id} className="rounded-lg border border-sky-200 bg-white p-3 text-sm">
                    <p className="font-semibold text-slate-900">Phản hồi yêu cầu: {requestStatusName[r.status]}</p>
                    <p className="mt-0.5 text-slate-600">
                      {r.enrollment.student.user.name}
                      {r.reviewNote ? `: ${r.reviewNote}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
          </KhungThongBao>

          {/* Lối tắt nhanh */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Lối tắt nhanh</h2>
            <div className="mt-3 space-y-2">
              <NutTaiFile
                href="/api/export/excel?kind=students"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50"
              >
                <span className="flex items-center gap-2.5">
                  <FileSpreadsheet className="size-4 text-emerald-600" aria-hidden="true" />
                  Xuất Excel danh sách học viên
                </span>
                <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
              </NutTaiFile>
              <NutTaiFile
                href="/api/export/excel?kind=dat"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50/50"
              >
                <span className="flex items-center gap-2.5">
                  <ClipboardCheck className="size-4 text-sky-600" aria-hidden="true" />
                  Xuất Excel tiến độ DAT
                </span>
                <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
              </NutTaiFile>
              <Link
                href="/teacher/requests"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-amber-300 hover:bg-amber-50/50"
              >
                <span className="flex items-center gap-2.5">
                  <MessageSquarePlus className="size-4 text-amber-600" aria-hidden="true" />
                  Gửi yêu cầu Admin
                </span>
                <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
