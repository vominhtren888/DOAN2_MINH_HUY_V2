import { DanhSachHopThu } from "@/components/portal/notifications";
import type { Inbox } from "@/lib/cms";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";

export default async function TrangThongBaoGiaoVien() {
  taiTruoc("notifications/me");
  await yeuCauDangNhap("TEACHER");
  const inbox = await layDuLieuXacThuc<Inbox>("notifications/me");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Thông báo</h1>
      <DanhSachHopThu inbox={inbox} role="TEACHER" />
    </>
  );
}
