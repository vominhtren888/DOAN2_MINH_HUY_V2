import Link from "next/link";
import { day, type KyThi, tenLoaiKyThi } from "@/lib/groupa";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormKyThi } from "./exam-forms";

type Row = KyThi & { _count: { registrations: number } };

export default async function TrangKyThi() {
  taiTruoc("admin/exam-sessions");
  await yeuCauDangNhap("ADMIN");
  const rows = await layDuLieuXacThuc<Row[]>("admin/exam-sessions");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Kỳ thi tốt nghiệp và sát hạch</h1>
      <FormKyThi />
      {rows.length ? (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Kỳ thi", "Hạng", "Ngày thi", "Hạn đóng học phí đợt 2", "Địa điểm", "Học viên"].map((h) => <th key={h} scope="col" className="p-2">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-asphalt/20">
                  <td className="p-2"><Link href={`/admin/exam-sessions/${r.id}`} className="font-semibold text-sign underline">{tenLoaiKyThi[r.kind]}</Link></td>
                  <td className="p-2">{r.licenseClassCode}</td>
                  <td className="p-2">{day(r.examDate)}</td>
                  <td className="p-2">{day(r.tuitionDueDate)}</td>
                  <td className="p-2">{r.location ?? "-"}</td>
                  <td className="p-2">{r._count.registrations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-8">Chưa có kỳ thi nào.</p>
      )}
    </>
  );
}
