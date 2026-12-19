import { gearbox } from "@/lib/api";
import type { MocDat, Settings } from "@/lib/cms";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormMocDat, FormCaiDat } from "../cms-forms";

export default async function TrangCaiDat() {
  taiTruoc("admin/cms/settings", "admin/cms/dat-requirements");
  await yeuCauDangNhap("ADMIN");
  const [settings, requirements] = await Promise.all([
    layDuLieuXacThuc<Settings>("admin/cms/settings"),
    layDuLieuXacThuc<MocDat[]>("admin/cms/dat-requirements"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Thiết lập</h1>
      <section className="mt-6 max-w-xl" aria-labelledby="contact">
        <h2 id="contact" className="text-xl font-bold">Thông tin liên hệ trên website</h2>
        <p className="mt-1 text-sm">Ô để trống giữ nguyên giá trị cũ.</p>
        <div className="mt-4"><FormCaiDat settings={settings} /></div>
      </section>
      <section className="mt-10 max-w-3xl" aria-labelledby="dat">
        <h2 id="dat" className="text-xl font-bold">Mốc DAT tối thiểu</h2>
        <p className="mt-1 text-sm">
          Mốc dùng để tính tiến độ DAT (BR08). Số liệu hiện tại khớp Thông tư 17/2026/TT-BXD; mỗi lần đổi được ghi nhật ký.
        </p>
        {requirements.map((r) => (
          <div key={`${r.licenseClassCode}-${r.transmission}`} className="mt-4 rounded-md border border-asphalt/20 p-4">
            <h3 className="font-bold">Hạng {r.licenseClassCode}, {gearbox[r.transmission].toLowerCase()}</h3>
            <div className="mt-3"><FormMocDat req={r} /></div>
          </div>
        ))}
      </section>
    </>
  );
}
