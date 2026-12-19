import { FormGuiThongBao } from "@/components/portal/notification-actions";
import { DanhSachHopThu, DanhSachDaGui } from "@/components/portal/notifications";
import type { Inbox, DongDaGui, Targets } from "@/lib/cms";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";

export default async function TrangThongBaoGiaoVien() {
  taiTruoc("notifications/me", "notifications/targets", "notifications/sent");
  await yeuCauDangNhap("TEACHER");
  const [inbox, targets, sent] = await Promise.all([
    layDuLieuXacThuc<Inbox>("notifications/me"),
    layDuLieuXacThuc<Targets>("notifications/targets"),
    layDuLieuXacThuc<DongDaGui[]>("notifications/sent"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Thông báo</h1>
      <DanhSachHopThu inbox={inbox} />
      <details className="mt-8 max-w-xl rounded-md border border-asphalt/20 p-4">
        <summary className="cursor-pointer font-semibold">Gửi thông báo cho học viên của tôi</summary>
        <div className="mt-4"><FormGuiThongBao targets={targets} admin={false} /></div>
      </details>
      <h2 className="mt-8 text-xl font-bold">Đã gửi</h2>
      <DanhSachDaGui rows={sent} />
    </>
  );
}
