import Link from "next/link";
import { ArrowRight, FileSpreadsheet, Users } from "lucide-react";
import { tenTrangThai } from "@/components/portal/status";
import { gearbox } from "@/lib/api";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { percent, type StudentRow } from "@/lib/teacher";
import { NutTaiFile } from "@/components/portal/tai-file";

const statusBadge = (status: string) => {
  if (status === "GRADUATED") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (status === "DROPPED") return "bg-red-50 text-red-700 ring-red-200";
  if (status === "RESERVED") return "bg-amber-50 text-amber-700 ring-amber-200";
  return "bg-sky-50 text-sky-700 ring-sky-200";
};

export default async function DanhSachHocVienGiaoVien() {
  taiTruoc("teacher/students");
  await yeuCauDangNhap("TEACHER");
  const rows = await layDuLieuXacThuc<StudentRow[]>("teacher/students");
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Học viên của tôi</h1>
          <p className="mt-1 text-sm text-slate-500">
            Danh sách {rows.length} học viên đang được phân công cho bạn (đã kích hoạt Đợt 1).
          </p>
        </div>
        <NutTaiFile
          href="/api/export/excel?kind=students"
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
        >
          <FileSpreadsheet className="size-4" aria-hidden="true" />
          Xuất Excel
        </NutTaiFile>
      </div>

      {rows.length ? (
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr className="border-b border-slate-200">
                  <th scope="col" className="px-4 py-3">Học viên</th>
                  <th scope="col" className="px-4 py-3">Hạng / Lớp</th>
                  <th scope="col" className="px-4 py-3">Lý thuyết</th>
                  <th scope="col" className="px-4 py-3">Thi thử</th>
                  <th scope="col" className="px-4 py-3">Trạng thái</th>
                  <th scope="col" className="px-4 py-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const pct = percent(r.theory.done, r.theory.total);
                  return (
                    <tr key={r.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/teacher/students/${r.id}`}
                          className="font-semibold text-slate-900 hover:text-sky-700 hover:underline"
                        >
                          {r.student.user.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          Hạng {r.registration.course.licenseClassCode}
                        </span>
                        <span className="ml-1.5 text-xs text-slate-500">
                          {gearbox[r.registration.course.transmission].toLowerCase()}
                          {r.class ? ` · ${r.class.name}` : ""}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-sky-500" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs font-medium text-slate-600">
                            {r.theory.done}/{r.theory.total} ({pct}%)
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {r.exams.count} lần, đạt <span className="font-semibold text-emerald-700">{r.exams.passed}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${statusBadge(r.status)}`}>
                          {tenTrangThai[r.status] ?? r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/teacher/students/${r.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
                        >
                          Xem <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Users className="size-9 text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">Chưa có học viên nào được phân công cho bạn.</p>
          <p className="text-xs text-slate-500">Khi Admin phân công học viên, danh sách sẽ hiển thị tại đây.</p>
        </div>
      )}
    </div>
  );
}
