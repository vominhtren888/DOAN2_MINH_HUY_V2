import { DanhSachHopThu } from "@/components/portal/notifications";
import type { Inbox } from "@/lib/cms";
import { layDuLieuXacThuc } from "@/lib/session";

export default async function TrangThongBaoHocVien() {
  const inbox = await layDuLieuXacThuc<Inbox>("notifications/me");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Thông báo</h1>
      <DanhSachHopThu inbox={inbox} role="STUDENT" />
    </>
  );
}
