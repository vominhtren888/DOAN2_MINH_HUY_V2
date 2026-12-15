import { FormGuiThongBao } from "@/components/portal/notification-actions";
import { DanhSachHopThu, DanhSachDaGui } from "@/components/portal/notifications";
import type { Inbox, DongDaGui, Targets } from "@/lib/cms";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";

// Mọi vai trò khu quản trị xem hộp thư; chỉ ADMIN gửi
export default async function TrangThongBaoQuanTri() {
  const user = await yeuCauDangNhap("ADMIN", "CONSULTANT", "ACCOUNTANT");
  const admin = user.role === "ADMIN";
  const [inbox, targets, sent] = await Promise.all([
    layDuLieuXacThuc<Inbox>("notifications/me"),
    admin ? layDuLieuXacThuc<Targets>("notifications/targets") : null,
    admin ? layDuLieuXacThuc<DongDaGui[]>("notifications/sent") : null,
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Thông báo</h1>
      <DanhSachHopThu inbox={inbox} />
      {targets && sent ? (
        <>
          <details className="mt-8 max-w-xl rounded-md border border-asphalt/20 p-4">
            <summary className="cursor-pointer font-semibold">Gửi thông báo</summary>
            <div className="mt-4"><FormGuiThongBao targets={targets} admin /></div>
          </details>
          <h2 className="mt-8 text-xl font-bold">Đã gửi</h2>
          <DanhSachDaGui rows={sent} />
        </>
      ) : null}
    </>
  );
}
