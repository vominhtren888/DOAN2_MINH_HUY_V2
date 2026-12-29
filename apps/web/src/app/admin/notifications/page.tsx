import { ThongBaoKeToan } from "@/components/portal/accountant-notices";
import { DanhSachHopThu } from "@/components/portal/notifications";
import type { Inbox } from "@/lib/cms";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";

// Hộp thư đến & thông báo giao dịch mới của Quản trị viên
export default async function TrangThongBaoQuanTri() {
  await yeuCauDangNhap("ADMIN");
  const inbox = await layDuLieuXacThuc<Inbox>("notifications/me");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Thông báo</h1>
        <p className="mt-1 text-sm text-slate-600">
          Theo dõi thông báo hệ thống, đơn chờ duyệt và giao dịch PayOS mới nhất.
        </p>
      </div>
      <ThongBaoKeToan />
      <DanhSachHopThu inbox={inbox} role="ADMIN" />
    </div>
  );
}
