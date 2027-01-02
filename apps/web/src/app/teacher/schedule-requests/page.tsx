import type { Availability } from "@/lib/groupa";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import {
  goiYKhungGioTiepTheo,
  ngayVietNam,
  type TeacherScheduleOptions,
  type TeachingScheduleRequest,
} from "@/lib/teaching-schedule-requests";
import { KhuVucDangKyLichDay } from "../schedule/schedule-registration";

export default async function TrangDangKyLichDayGiaoVien({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  taiTruoc("teacher/schedule-requests/options", "teacher/schedule-requests");
  await yeuCauDangNhap("TEACHER");
  const now = new Date();
  const [sp, options, requests, availabilities] = await Promise.all([
    searchParams,
    layDuLieuXacThuc<TeacherScheduleOptions>("teacher/schedule-requests/options"),
    layDuLieuXacThuc<TeachingScheduleRequest[]>("teacher/schedule-requests"),
    layDuLieuXacThuc<Availability[]>(`teacher/availabilities?from=${encodeURIComponent(now.toISOString())}`),
  ]);

  const todayYmd = ngayVietNam(now);
  const defaultSlot = goiYKhungGioTiepTheo(now);
  const initialTab = sp.tab === "leave" ? "busy" : sp.tab === "register" ? "register" : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Đăng ký lịch dạy</h1>
        <p className="mt-1 text-sm text-slate-500">
          Gửi yêu cầu đăng ký lịch dạy tới Admin và nộp đơn xin nghỉ phép trước Chủ nhật hàng tuần (tối đa 3 buổi/tuần).
        </p>
      </div>

      <KhuVucDangKyLichDay
        options={options}
        requests={requests}
        availabilities={availabilities}
        defaultDateYmd={todayYmd}
        defaultSlot={defaultSlot}
        initialTab={initialTab}
      />
    </div>
  );
}
