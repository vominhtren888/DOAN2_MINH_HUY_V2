import { gearbox } from "@/lib/api";
import type { Vehicle } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormTaoXe, HanhDongXe } from "./vehicle-forms";

export default async function TrangXe() {
  taiTruoc("vehicles");
  await yeuCauDangNhap("ADMIN");
  const vehicles = await layDuLieuXacThuc<Vehicle[]>("vehicles");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Xe tập lái</h1>
      <FormTaoXe />
      {vehicles.length ? (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Biển số", "Hạng", "Loại số", "Ghi chú", "Trạng thái", "Thao tác"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vehicles.map((v) => (
                <tr key={v.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2 font-semibold">{v.plate}</td>
                  <td className="p-2">{v.licenseClassCode}</td>
                  <td className="p-2">{gearbox[v.transmission]}</td>
                  <td className="p-2">{v.note}</td>
                  <td className="p-2">{v.isActive ? "Đang dùng" : "Ngừng sử dụng"}</td>
                  <td className="p-2"><HanhDongXe vehicle={v} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-8">Chưa có xe nào.</p>
      )}
    </>
  );
}
