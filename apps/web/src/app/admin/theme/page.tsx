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
          Chế độ Tự động hiện chỉ giữ giao diện Tết Dương lịch 2027 trong 10 ngày (01/01 – 10/01/2027), từ 11/01/2027 tự về Mặc định. Admin có thể chủ động chuyển sang bất kỳ dịp lễ nào bất cứ lúc nào.
        </p>
      </div>
      <ThemeManager initial={initial} upcoming={upcoming} />
    </div>
  );
}
