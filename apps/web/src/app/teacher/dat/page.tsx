import { BangTienDoDat } from "@/components/portal/dat";
import type { DatEnrollment } from "@/lib/dat";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";

export default async function TrangDatGiaoVien() {
  await yeuCauDangNhap("TEACHER");
  const rows = await layDuLieuXacThuc<DatEnrollment[]>("dat/progress");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Tiến độ DAT học viên</h1>
      <p className="mt-2">
        Chỉ học viên bạn đang phụ trách. Km và giờ chỉ tính phiên đã xác minh; cột nhập tay để tham khảo, không cộng vào
        tiến độ.
      </p>
      <BangTienDoDat rows={rows} />
    </>
  );
}
