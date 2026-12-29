import type { Availability } from "@/lib/groupa";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import {
  ngayVietNam,
  type TeacherScheduleOptions,
  type TeachingScheduleRequest,
} from "@/lib/teaching-schedule-requests";
import { KhuVucDangKyLichDay } from "../schedule/schedule-registration";

export default async function TrangDangKyLichDayGiaoVien() {
  taiTruoc("teacher/schedule-requests/options", "teacher/schedule-requests");
  await yeuCauDangNhap("TEACHER");

  const [options, requests, availabilities] = await Promise.all([
    layDuLieuXacThuc<TeacherScheduleOptions>("teacher/schedule-requests/options"),
    layDuLieuXacThuc<TeachingScheduleRequest[]>("teacher/schedule-requests"),
    layDuLieuXacThuc<Availability[]>(`teacher/availabilities?from=${encodeURIComponent(new Date().toISOString())}`),
  ]);

  const todayYmd = ngayVietNam(new Date());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Đăng ký lịch dạy</h1>
        <p className="mt-1 text-sm text-slate-500">
          Gửi yêu cầu đăng ký lịch dạy tới Admin và báo bận / xin nghỉ trước khi Admin xếp thời khóa biểu vào Chủ nhật hàng tuần.
        </p>
      </div>

      <KhuVucDangKyLichDay
        options={options}
        requests={requests}
        availabilities={availabilities}
        defaultDateYmd={todayYmd}
      />
    </div>
  );
}
