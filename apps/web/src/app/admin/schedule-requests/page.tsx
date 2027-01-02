import Link from "next/link";
import { AdminScheduleHub } from "@/components/portal/admin-leave-and-reschedule";
import type { AdminAvailability } from "@/lib/groupa";
import type { RescheduleRequest } from "@/lib/reschedule-requests";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import type { TeachingScheduleRequest } from "@/lib/teaching-schedule-requests";

export default async function TrangDuyetDangKyLichDay({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  taiTruoc("admin/schedule-requests", "admin/teacher-availabilities", "admin/reschedule-requests");
  await yeuCauDangNhap("ADMIN");
  const [sp, requests, leaveRequests, rescheduleRes] = await Promise.all([
    searchParams,
    layDuLieuXacThuc<TeachingScheduleRequest[]>("admin/schedule-requests"),
    layDuLieuXacThuc<AdminAvailability[]>("admin/teacher-availabilities").catch(() => [] as AdminAvailability[]),
    layDuLieuXacThuc<RescheduleRequest[]>("admin/reschedule-requests")
      .then((data) => ({ ok: true as const, data }))
      .catch(() => ({ ok: false as const, data: [] as RescheduleRequest[] })),
  ]);
  const rescheduleRequests = rescheduleRes.data;
  const initialTab =
    sp.tab === "register" || sp.tab === "leave" || sp.tab === "reschedule" ? sp.tab : undefined;

  const leaveOnly = leaveRequests.filter((a) => a.type === "LEAVE");
  const migrationMissing = !rescheduleRes.ok || leaveOnly.some((a) => a.status === undefined);

  const pendingSchedule = requests.filter((r) => r.status === "PENDING").length;
  const pendingLeave = leaveOnly.filter((a) => (a.status ?? "PENDING") === "PENDING").length;
  const pendingReschedule = rescheduleRequests.filter((r) => r.status === "PENDING").length;
  const approvedSchedule = requests.filter((r) => r.status === "APPROVED").length;
  const approvedLeave = leaveOnly.filter((a) => a.status === "APPROVED").length;
  const approvedReschedule = rescheduleRequests.filter((r) => r.status === "APPROVED").length;
  const approvedTotal = approvedSchedule + approvedLeave + approvedReschedule;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Duyệt lịch &amp; Nghỉ phép</h1>
          <p className="mt-1 text-sm text-slate-500">
            Duyệt đăng ký lịch dạy, đơn xin nghỉ phép (khóa xếp lịch khi duyệt) và yêu cầu hủy / dời lịch từ giáo viên.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link
            href="/admin/schedules"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Bảng xếp lịch giảng dạy
          </Link>
          <Link
            href="/admin/extra-practice-requests"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Duyệt tập thêm sa hình
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-bold uppercase text-amber-800">Chờ duyệt lịch dạy</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-900">{pendingSchedule}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
          <p className="text-xs font-bold uppercase text-rose-800">Chờ duyệt nghỉ phép</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-900">{pendingLeave}</p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
          <p className="text-xs font-bold uppercase text-indigo-800">Chờ duyệt dời lịch</p>
          <p className="mt-1 text-2xl font-extrabold text-indigo-900">{pendingReschedule}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-bold uppercase text-emerald-800">Tổng đơn đã duyệt</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">{approvedTotal}</p>
          <p className="mt-0.5 text-[11px] font-medium text-emerald-800/80">
            {approvedSchedule} lịch dạy · {approvedLeave} nghỉ phép · {approvedReschedule} dời lịch
          </p>
        </div>
      </div>

      <AdminScheduleHub
        scheduleRequests={requests}
        leaveRequests={leaveRequests}
        rescheduleRequests={rescheduleRequests}
        migrationMissing={migrationMissing}
        initialTab={initialTab}
      />
    </div>
  );
}
