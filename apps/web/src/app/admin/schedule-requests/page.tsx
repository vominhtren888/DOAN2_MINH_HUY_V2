import Link from "next/link";
import { KhuVucDuyetDangKyLichDay, LichSuDuyetDangKyLichDay } from "@/components/portal/admin-schedule-requests";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import type { TeachingScheduleRequest } from "@/lib/teaching-schedule-requests";

export default async function TrangDuyetDangKyLichDay() {
  taiTruoc("admin/schedule-requests");
  await yeuCauDangNhap("ADMIN");
  const requests = await layDuLieuXacThuc<TeachingScheduleRequest[]>("admin/schedule-requests");

  const pendingCount = requests.filter((r) => r.status === "PENDING").length;
  const approvedCount = requests.filter((r) => r.status === "APPROVED").length;
  const rejectedCount = requests.filter((r) => r.status === "REJECTED").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Duyệt đăng ký lịch dạy</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kiểm tra phòng học trống, xe tập lái rảnh và xung đột lịch trước khi phê duyệt yêu cầu từ giáo viên.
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

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-bold uppercase text-amber-800">Chờ duyệt</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-900">{pendingCount}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-bold uppercase text-emerald-800">Đã duyệt</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">{approvedCount}</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <p className="text-xs font-bold uppercase text-red-800">Không duyệt</p>
          <p className="mt-1 text-2xl font-extrabold text-red-900">{rejectedCount}</p>
        </div>
      </div>

      <KhuVucDuyetDangKyLichDay requests={requests} title="Danh sách yêu cầu đăng ký lịch dạy" />
      <LichSuDuyetDangKyLichDay requests={requests} />
    </div>
  );
}
