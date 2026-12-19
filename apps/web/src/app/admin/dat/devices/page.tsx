import type { DatDevice, DatProvider } from "@/lib/dat";
import type { Vehicle } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormTaoThietBi, XeCuaThietBi, HanhDongDong } from "../dat-forms";

export default async function TrangThietBiDat() {
  taiTruoc("admin/dat/devices", "admin/dat/providers", "vehicles");
  await yeuCauDangNhap("ADMIN");
  const [devices, providers, vehicles] = await Promise.all([
    layDuLieuXacThuc<DatDevice[]>("admin/dat/devices"),
    layDuLieuXacThuc<DatProvider[]>("admin/dat/providers"),
    layDuLieuXacThuc<Vehicle[]>("vehicles"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Thiết bị DAT</h1>
      <p className="mt-2">Gắn thiết bị với xe theo thực tế. Đổi xe ở đây không đổi xe của các phiên đã nhập.</p>
      <FormTaoThietBi providers={providers} vehicles={vehicles} />
      {devices.length ? (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Mã thiết bị", "Nguồn", "Xe", "Trạng thái", "Thao tác"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => (
                <tr key={d.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2 font-semibold">{d.code}</td>
                  <td className="p-2">{d.provider.name}</td>
                  <td className="p-2"><XeCuaThietBi device={d} vehicles={vehicles} /></td>
                  <td className="p-2">{d.isActive ? "Đang dùng" : "Ngừng sử dụng"}</td>
                  <td className="p-2"><HanhDongDong path={`admin/dat/devices/${d.id}`} isActive={d.isActive} name={`thiết bị ${d.code}`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-8">Chưa có thiết bị nào.</p>
      )}
    </>
  );
}
