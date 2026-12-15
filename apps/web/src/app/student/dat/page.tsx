import { BangTheoNhom, TheTienDoDat, DanhSachPhienDat, tenGoi } from "@/components/portal/dat";
import type { DatEnrollment, DatEnrollmentDetail } from "@/lib/dat";
import { layDuLieuXacThuc } from "@/lib/session";

export default async function TrangDatHocVien() {
  const list = await layDuLieuXacThuc<DatEnrollment[]>("dat/progress");
  const details = await Promise.all(list.map((e) => layDuLieuXacThuc<DatEnrollmentDetail>(`dat/progress/${e.id}`)));
  return (
    <>
      <h1 className="text-2xl font-extrabold">Tiến độ DAT</h1>
      <p className="mt-2">
        Tiến độ chỉ tính các phiên đã xác minh từ nguồn đồng bộ hoặc file của thiết bị DAT. Phiên nhập tay hiện riêng
        màu vàng.
      </p>
      {details.length ? (
        details.map((e) => (
          <section key={e.id} className="mt-8" aria-labelledby={`dat-${e.id}`}>
            <h2 id={`dat-${e.id}`} className="text-xl font-bold">{tenGoi(e)}</h2>
            <TheTienDoDat dat={e.dat} />
            <h3 className="mt-6 font-bold">Tổng hợp theo nguồn</h3>
            <BangTheoNhom dat={e.dat} />
            <h3 className="mt-6 font-bold">Các phiên DAT</h3>
            <DanhSachPhienDat sessions={e.datSessions} />
          </section>
        ))
      ) : (
        <p className="mt-6">Bạn chưa có khóa học nào.</p>
      )}
    </>
  );
}
