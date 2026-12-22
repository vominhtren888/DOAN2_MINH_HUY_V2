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
  const { source, verification } = await searchParams;
  // Chỉ chuyển giá trị hợp lệ sang API, giá trị lạ coi như không lọc
  const query = new URLSearchParams({
    ...(source && source in sourceName ? { source } : {}),
    ...(verification && verification in verificationName ? { verification } : {}),
  });
  taiTruoc(`admin/dat/sessions?${query}`, "dat/progress", "vehicles");
  await yeuCauDangNhap("ADMIN");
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
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-sm">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-slate-50">
              <tr className="border-b-2 border-navy text-xs uppercase tracking-wide text-slate-600">
                {["Thời gian", "Học viên", "Nguồn", "Số liệu", "Xe", "Nhập bởi", "Điều chỉnh"].map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className={`border-b border-asphalt/15 align-top ${s.source === "MANUAL" ? "bg-marking/10" : "hover:bg-slate-50/70"}`}>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{slot(s.startedAt, s.endedAt)}</td>
                  <td className="min-w-[160px] px-3 py-2.5">
                    <p className="font-semibold text-slate-900">{s.enrollment.student.user.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">#{s.enrollment.id}</p>
                  </td>
                  <td className="min-w-[190px] space-y-1.5 px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <NhanNguon source={s.source} />
                      <NhanXacMinh verification={s.verification} />
                    </div>
                    {s.verifiedBy ? <p className="text-xs text-slate-600">Xác minh: {s.verifiedBy.name}</p> : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                    <p className="font-medium text-slate-900">{km(s.distanceMeters)}, {hours(s.durationSeconds)}</p>
                    <p className="text-xs text-slate-500">
                      Ban đêm: {s.nightSeconds === null ? "không có dữ liệu" : hours(s.nightSeconds)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{s.vehicle?.plate ?? "-"}</td>
                  <td className="max-w-[200px] px-3 py-2.5">
                    <p className="truncate font-medium text-slate-800" title={s.rawRecord.importJob.createdBy?.name ?? undefined}>
                      {s.rawRecord.importJob.createdBy?.name ?? "-"}
                    </p>
                    {s.rawRecord.importJob.fileName ? (
                      <p className="truncate text-xs text-slate-500" title={s.rawRecord.importJob.fileName}>
                        {s.rawRecord.importJob.fileName}
                      </p>
                    ) : null}
                  </td>
                  <td className="min-w-[130px] px-3 py-2.5">
                    {s._count.adjustments ? <p className="text-xs text-slate-500">Đã điều chỉnh {s._count.adjustments} lần</p> : null}
                    <FormHieuChinh session={s} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {sessions.length === 300 ? <p className="px-3 py-2 text-sm text-slate-600">Chỉ hiện 300 phiên mới nhất; hãy lọc để thu hẹp.</p> : null}
        </div>
      ) : (
        <p className="mt-6">Không có phiên nào.</p>
      )}
    </>
  );
}
