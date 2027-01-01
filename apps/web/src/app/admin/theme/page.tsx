import { getSiteInfo } from "@/lib/api";
import { getUpcomingHolidays, resolveActiveHoliday } from "@/lib/holiday-theme";
import { yeuCauDangNhap } from "@/lib/session";
import { ThemeManager } from "./theme-manager";

export const metadata = { title: "Giao diện ngày lễ" };

export default async function TrangGiaoDienNgayLe() {
  await yeuCauDangNhap("ADMIN");
  const info = await getSiteInfo();
  const initial = resolveActiveHoliday(info);
  const upcoming = getUpcomingHolidays(initial.todayYmd, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">Giao diện ngày lễ</h1>
        <p className="mt-1 text-sm text-slate-600">
          Hệ thống tự động đổi phong cách theo lịch âm–dương Việt Nam, hoặc Admin chủ động chọn bất kỳ dịp lễ nào cho toàn bộ website và cổng nội bộ.
        </p>
      </div>
      <ThemeManager initial={initial} upcoming={upcoming} />
    </div>
  );
}
