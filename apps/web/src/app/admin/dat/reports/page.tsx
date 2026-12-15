import { BangTienDoDat } from "@/components/portal/dat";
import { type DatEnrollment, km } from "@/lib/dat";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";

export default async function TrangBaoCaoDat() {
  await yeuCauDangNhap("ADMIN");
  const rows = await layDuLieuXacThuc<DatEnrollment[]>("dat/progress");
  const sum = (pick: (r: DatEnrollment) => number) => rows.reduce((total, r) => total + pick(r), 0);
  const stats = [
    ["Học viên", rows.length],
    ["Đủ mốc", rows.filter((r) => r.dat.counted.done).length],
    ["Có phiên chưa xác minh", rows.filter((r) => r.dat.totals.syncedUnverified.sessions).length],
    ["Km đã xác minh", km(sum((r) => r.dat.totals.syncedVerified.distanceMeters))],
    [
      "Km nhập tay",
      km(sum((r) => r.dat.totals.manualVerified.distanceMeters + r.dat.totals.manualUnverified.distanceMeters)),
    ],
  ] as const;
  return (
    <>
      <h1 className="text-2xl font-extrabold">Báo cáo DAT</h1>
      <p className="mt-2">
        Báo cáo nội bộ của trung tâm, không phải báo cáo DAT chính thức. Mốc tối thiểu theo Thông tư 17/2026/TT-BXD.
      </p>
      <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-md border border-asphalt/20 p-3">
            <dt className="text-sm">{label}</dt>
            <dd className="text-xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <BangTienDoDat rows={rows} />
    </>
  );
}
