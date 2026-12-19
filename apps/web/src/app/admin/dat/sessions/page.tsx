import { NhanNguon, NhanXacMinh } from "@/components/portal/dat";
import {
  type AdminDatSession,
  type DatEnrollment,
  type DatSource,
  type DatVerification,
  hours,
  km,
  sourceName,
  verificationName,
} from "@/lib/dat";
import { slot, type Vehicle } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormHieuChinh, FormNhapTay } from "../dat-forms";

type Search = Promise<{ source?: string; verification?: string }>;
// Cùng kiểu với `input` ở components/portal/form (file client, không import chuỗi sang server được)
const select = "mt-1 w-full rounded-md border border-asphalt/30 bg-white px-3 py-2 font-normal";

export default async function TrangPhienDat({ searchParams }: { searchParams: Search }) {
  taiTruoc("dat/progress", "vehicles");
  await yeuCauDangNhap("ADMIN");
  const { source, verification } = await searchParams;
  // Chỉ chuyển giá trị hợp lệ sang API, giá trị lạ coi như không lọc
  const query = new URLSearchParams({
    ...(source && source in sourceName ? { source } : {}),
    ...(verification && verification in verificationName ? { verification } : {}),
  });
  const [sessions, enrollments, vehicles] = await Promise.all([
    layDuLieuXacThuc<AdminDatSession[]>(`admin/dat/sessions?${query}`),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<Vehicle[]>("vehicles"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Phiên DAT</h1>
      <p className="mt-2">
        Điều chỉnh chỉ sửa số liệu đã xử lý và ghi lại lý do, người sửa; dữ liệu gốc khi nhập được giữ nguyên.
      </p>
      <FormNhapTay enrollments={enrollments.map((e) => ({ id: e.id, name: e.student.user.name }))} vehicles={vehicles} />
      <form method="get" className="mt-6 flex flex-wrap items-end gap-4">
        <label className="block font-semibold">
          Nguồn
          <select name="source" defaultValue={query.get("source") ?? ""} className={select}>
            <option value="">Tất cả</option>
            {(Object.keys(sourceName) as DatSource[]).map((s) => (
              <option key={s} value={s}>{sourceName[s]}</option>
            ))}
          </select>
        </label>
        <label className="block font-semibold">
          Trạng thái
          <select name="verification" defaultValue={query.get("verification") ?? ""} className={select}>
            <option value="">Tất cả</option>
            {(Object.keys(verificationName) as DatVerification[]).map((v) => (
              <option key={v} value={v}>{verificationName[v]}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded-md bg-sign px-4 py-2 font-semibold text-white">Lọc</button>
      </form>
      {sessions.length ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Thời gian", "Học viên", "Nguồn", "Số liệu", "Xe", "Nhập bởi", "Điều chỉnh"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className={`border-b border-asphalt/20 align-top ${s.source === "MANUAL" ? "bg-marking/10" : ""}`}>
                  <td className="p-2">{slot(s.startedAt, s.endedAt)}</td>
                  <td className="p-2">{s.enrollment.student.user.name} (#{s.enrollment.id})</td>
                  <td className="space-y-1 p-2">
                    <NhanNguon source={s.source} /> <NhanXacMinh verification={s.verification} />
                    {s.verifiedBy ? <p className="text-sm">Xác minh: {s.verifiedBy.name}</p> : null}
                  </td>
                  <td className="p-2">
                    {km(s.distanceMeters)}, {hours(s.durationSeconds)}
                    <br />
                    Ban đêm: {s.nightSeconds === null ? "không có dữ liệu" : hours(s.nightSeconds)}
                  </td>
                  <td className="p-2">{s.vehicle?.plate ?? "-"}</td>
                  <td className="p-2">
                    {s.rawRecord.importJob.createdBy?.name ?? "-"}
                    {s.rawRecord.importJob.fileName ? <p className="text-sm">{s.rawRecord.importJob.fileName}</p> : null}
                  </td>
                  <td className="p-2">
                    {s._count.adjustments ? <p className="text-sm">Đã điều chỉnh {s._count.adjustments} lần</p> : null}
                    <FormHieuChinh session={s} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {sessions.length === 300 ? <p className="mt-2 text-sm">Chỉ hiện 300 phiên mới nhất; hãy lọc để thu hẹp.</p> : null}
        </div>
      ) : (
        <p className="mt-6">Không có phiên nào.</p>
      )}
    </>
  );
}
