import { BangTheoNhom, TheTienDoDat, DanhSachPhienDat, tenGoi } from "@/components/portal/dat";
import type { DatEnrollment, DatEnrollmentDetail } from "@/lib/dat";
import { layDuLieuXacThuc } from "@/lib/session";

export default async function TrangDatHocVien() {
  const list = await layDuLieuXacThuc<DatEnrollment[]>("dat/progress");
  const details = await Promise.all(list.map((e) => layDuLieuXacThuc<DatEnrollmentDetail>(`dat/progress/${e.id}`)));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tiến độ DAT</h1>
        <p className="mt-1 text-sm text-slate-500">
          Tiến độ tính mọi phiên đã xác minh (gồm dữ liệu đồng bộ/file và phiên nhập tay đã xác minh). Phiên nhập tay được
          đánh dấu rõ màu vàng.
        </p>
      </div>
      {details.length ? (
        details.map((e) => (
          <section
            key={e.id}
            className="space-y-6 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
            aria-labelledby={`dat-${e.id}`}
          >
            <h2 id={`dat-${e.id}`} className="border-b border-slate-100 pb-3 text-lg font-bold text-slate-900">
              {tenGoi(e)}
            </h2>
            <TheTienDoDat dat={e.dat} />
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">Tổng hợp theo nguồn</h3>
              <BangTheoNhom dat={e.dat} />
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">Các phiên DAT</h3>
              <DanhSachPhienDat sessions={e.datSessions} />
            </div>
          </section>
        ))
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Bạn chưa có khóa học nào.
        </p>
      )}
    </div>
  );
}
