import type { DatProvider } from "@/lib/dat";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormTaoNguon, HanhDongDong } from "../dat-forms";

export default async function TrangNguonDat() {
  taiTruoc("admin/dat/providers");
  await yeuCauDangNhap("ADMIN");
  const providers = await layDuLieuXacThuc<DatProvider[]>("admin/dat/providers");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Nguồn dữ liệu DAT</h1>
      <p className="mt-2">Nhà cung cấp DAT của trung tâm chưa xác định. Hiện chỉ nhập bằng file CSV/Excel hoặc nhập tay.</p>
      <FormTaoNguon />
      {providers.length ? (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Tên", "Thiết bị", "Ghi chú", "Trạng thái", "Thao tác"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {providers.map((p) => (
                <tr key={p.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2 font-semibold">{p.name}</td>
                  <td className="p-2">{p._count.devices}</td>
                  <td className="p-2">{p.note}</td>
                  <td className="p-2">{p.isActive ? "Đang dùng" : "Ngừng sử dụng"}</td>
                  <td className="p-2"><HanhDongDong path={`admin/dat/providers/${p.id}`} isActive={p.isActive} name={p.name} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-8">Chưa có nguồn nào.</p>
      )}
    </>
  );
}
