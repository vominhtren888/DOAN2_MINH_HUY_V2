import { NhapDatHangLoat } from "@/components/portal/dat-bulk-import";
import { XuatExcelDat, type DatCohortOption } from "@/components/portal/dat-export-picker";
import { TienDoDatCoTimKiem } from "@/components/portal/dat-search";
import {
  type DatEnrollment,
  type DatImportJob,
  importStatusName,
  km,
  sourceName,
} from "@/lib/dat";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";

const time = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  dateStyle: "short",
  timeStyle: "short",
});

function extractCohort(cls: { code: string; name: string } | null | undefined): { key: string; label: string } {
  if (cls?.name) {
    const m = cls.name.match(/^(Khóa\s+\d+)/i);
    if (m) return { key: `khoa-${m[1].replace(/\D+/g, "")}`, label: m[1] };
    return { key: `class-${cls.code}`, label: cls.name };
  }
  return { key: "chua-xep-khoa", label: "Chưa xếp khóa" };
}

export default async function TrangBaoCaoDat() {
  taiTruoc("dat/progress", "admin/dat/imports");
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();
  const [rows, jobs, enrsRes] = await Promise.all([
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<DatImportJob[]>("admin/dat/imports"),
    sb.from("enrollments").select("id, classes(code, name)"),
  ]);

  const cohortMap = new Map<string, DatCohortOption>();
  for (const e of enrsRes.data ?? []) {
    const cls = Array.isArray(e.classes) ? e.classes[0] : e.classes;
    const c = extractCohort(cls);
    const cur = cohortMap.get(c.key) ?? { key: c.key, label: c.label, count: 0 };
    cur.count += 1;
    cohortMap.set(c.key, cur);
  }
  const cohorts = [...cohortMap.values()].sort((a, b) => b.label.localeCompare(a.label, "vi"));

  const sum = (pick: (r: DatEnrollment) => number) => rows.reduce((total, r) => total + pick(r), 0);
  const stats = [
    ["Học viên", rows.length],
    ["Đủ mốc", rows.filter((r) => r.dat.counted.done).length],
    ["Có phiên chưa xác minh", rows.filter((r) => r.dat.totals.syncedUnverified.sessions).length],
    ["Km đã xác minh", km(sum((r) => r.dat.counted.km * 1000))],
    [
      "Km nhập tay",
      km(sum((r) => r.dat.totals.manualVerified.distanceMeters + r.dat.totals.manualUnverified.distanceMeters)),
    ],
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Báo cáo &amp; Nhập dữ liệu DAT</h1>
          <p className="mt-1 text-sm text-slate-600">
            Báo cáo nội bộ của trung tâm, không phải báo cáo DAT chính thức. Mốc tối thiểu theo Thông tư 17/2026/TT-BXD.
          </p>
        </div>
        <XuatExcelDat cohorts={cohorts} />
      </div>

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Nhập dữ liệu DAT</h2>
        <NhapDatHangLoat />
      </section>

      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
            <dt className="text-xs font-semibold text-slate-500">{label}</dt>
            <dd className="mt-1 text-xl font-extrabold text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>

      <TienDoDatCoTimKiem rows={rows} />

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Lịch sử nhập dữ liệu DAT</h2>
        {jobs.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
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
                          <summary className="cursor-pointer text-xs">Xem dòng lỗi</summary>
                          <ul className="mt-1 text-xs text-asphalt">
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
          <p className="mt-3 text-sm text-slate-500">Chưa có lần nhập nào.</p>
        )}
      </section>
    </div>
  );
}
