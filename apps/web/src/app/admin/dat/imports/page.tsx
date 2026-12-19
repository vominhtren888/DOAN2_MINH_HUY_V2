import { NhapDatHangLoat } from "@/components/portal/dat-bulk-import";
import { type DatImportJob, type DatProvider, importStatusName, sourceName } from "@/lib/dat";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormNhap } from "../dat-forms";

const time = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });
const COLUMNS = [
  ["ma_ban_ghi", "mã bản ghi ở nguồn (nên có, dùng để chống nhập trùng)"],
  ["ma_ghi_danh hoặc email_hoc_vien", "bắt buộc một trong hai"],
  ["bat_dau, ket_thuc", "bắt buộc, dạng 2026-12-20 08:00 hoặc 20/12/2026 08:00 (giờ Việt Nam)"],
  ["quang_duong_km", "bắt buộc"],
  ["thoi_gian_phut", "trống thì lấy kết thúc - bắt đầu"],
  ["ban_dem_phut", "trống nếu nguồn không cung cấp"],
  ["bien_so, ma_thiet_bi", "không bắt buộc"],
] as const;

export default async function TrangNhapDat() {
  taiTruoc("admin/dat/providers", "admin/dat/imports");
  await yeuCauDangNhap("ADMIN");
  const [providers, jobs] = await Promise.all([
    layDuLieuXacThuc<DatProvider[]>("admin/dat/providers"),
    layDuLieuXacThuc<DatImportJob[]>("admin/dat/imports"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Nhập dữ liệu DAT</h1>
      <NhapDatHangLoat />
      <details className="mt-4 rounded-md border border-asphalt/20 p-4">
        <summary className="cursor-pointer font-semibold">Các cột của file (mẫu tạm của trung tâm)</summary>
        <dl className="mt-3 space-y-1">
          {COLUMNS.map(([name, note]) => (
            <div key={name}>
              <dt className="inline font-mono font-semibold">{name}</dt>: <dd className="inline">{note}</dd>
            </div>
          ))}
        </dl>
      </details>
      <FormNhap providers={providers} />
      <h2 className="mt-10 text-xl font-bold">Lịch sử nhập</h2>
      {jobs.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Thời điểm", "Cách nhập", "Nguồn", "File", "Kết quả", "Nhập / trùng / lỗi", "Người nhập"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2">{time.format(new Date(j.createdAt))}</td>
                  <td className="p-2">{sourceName[j.source]}</td>
                  <td className="p-2">{j.provider?.name ?? "-"}</td>
                  <td className="p-2">{j.fileName ?? "-"}</td>
                  <td className={`p-2 ${j.status === "COMPLETED" ? "text-go" : j.status === "PENDING" ? "" : "text-stop"}`}>
                    {importStatusName[j.status]}
                    {j.errors?.length ? (
                      <details>
                        <summary className="cursor-pointer text-sm">Xem dòng lỗi</summary>
                        <ul className="mt-1 text-sm text-asphalt">
                          {j.errors.map((e) => (
                            <li key={`${e.line}-${e.message}`}>Dòng {e.line}: {e.message}</li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </td>
                  <td className="p-2">{j.importedRows} / {j.duplicateRows} / {j.errorRows}</td>
                  <td className="p-2">{j.createdBy?.name ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4">Chưa có lần nhập nào.</p>
      )}
    </>
  );
}
