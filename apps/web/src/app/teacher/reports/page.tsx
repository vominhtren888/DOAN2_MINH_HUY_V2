import { BarChart3, FileSpreadsheet } from "lucide-react";
import { ThanhTienDo } from "@/components/portal/charts-lazy";
import type { DatEnrollment } from "@/lib/dat";
import type { Schedule } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { NutTaiFile } from "@/components/portal/tai-file";

// Khớp summary() của GET /api/teacher/students
type Student = {
  id: number;
  student: { user: { name: string } };
  theory: { done: number; total: number };
  exams: { count: number; passed: number };
};

const percent = (done: number, total: number) => (total ? Math.round((done * 100) / total) : 0);

// Mọi API đều lọc theo học viên đang được phân công cho giáo viên này
export default async function TrangBaoCaoGiaoVien() {
  taiTruoc("teacher/students", "dat/progress", "teacher/practice/schedules");
  await yeuCauDangNhap("TEACHER");
  const [students, dat, schedules] = await Promise.all([
    layDuLieuXacThuc<Student[]>("teacher/students"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<Schedule[]>("teacher/practice/schedules"),
  ]);
  const datOf = new Map(dat.map((d) => [d.id, d.dat]));
  const sessions = new Map<number, number>();
  for (const s of schedules)
    if (s.session?.attendance === "PRESENT") sessions.set(s.enrollment.id, (sessions.get(s.enrollment.id) ?? 0) + 1);
  const rows = students.map((s) => {
    const d = datOf.get(s.id);
    return {
      id: s.id,
      name: s.student.user.name,
      theory: percent(s.theory.done, s.theory.total),
      theoryText: `${s.theory.done}/${s.theory.total} bài`,
      exams: `${s.exams.passed}/${s.exams.count} bài đạt`,
      practice: sessions.get(s.id) ?? 0,
      datKm: d?.counted.kmPercent ?? 0,
      datHours: d?.counted.hoursPercent ?? 0,
      done: d?.counted.done ?? false,
    };
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Báo cáo học viên phụ trách</h1>
          <p className="mt-1 text-sm text-slate-500">
            Lý thuyết (BR04), DAT đã xác minh và số buổi thực hành có mặt đã ghi nhận (BR15).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <NutTaiFile
            href="/api/export/excel?kind=students"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <FileSpreadsheet className="size-4" aria-hidden="true" />
            Xuất Excel học viên
          </NutTaiFile>
          <NutTaiFile
            href="/api/export/excel?kind=dat"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100"
          >
            <FileSpreadsheet className="size-4" aria-hidden="true" />
            Xuất Excel tiến độ DAT
          </NutTaiFile>
        </div>
      </div>

      {rows.length ? (
        <>
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm" aria-label="Biểu đồ tiến độ">
            <h2 className="mb-3 text-base font-bold text-slate-900">Biểu đồ tiến độ (%)</h2>
            <ThanhTienDo
              data={rows.map(({ name, theory, datKm, datHours }) => ({ name, theory, datKm, datHours }))}
              series={[
                { key: "theory", label: "Lý thuyết", color: "var(--color-sign)" },
                { key: "datKm", label: "DAT km", color: "var(--color-go)" },
                { key: "datHours", label: "DAT giờ", color: "var(--color-marking)" },
              ]}
            />
          </section>
          <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr className="border-b border-slate-200">
                    {["Học viên", "Lý thuyết", "Thi thử", "Buổi thực hành", "DAT km", "DAT giờ", "DAT"].map((h) => (
                      <th key={h} scope="col" className="px-4 py-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <th scope="row" className="px-4 py-3 text-left font-semibold text-slate-900">{r.name}</th>
                      <td className="px-4 py-3 text-slate-700">{r.theory}% ({r.theoryText})</td>
                      <td className="px-4 py-3 text-slate-700">{r.exams}</td>
                      <td className="px-4 py-3 text-slate-700">{r.practice}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">{r.datKm}%</td>
                      <td className="px-4 py-3 font-medium text-slate-800">{r.datHours}%</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                            r.done
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                              : "bg-amber-50 text-amber-700 ring-amber-200"
                          }`}
                        >
                          {r.done ? "Đủ mốc" : "Chưa đủ"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <BarChart3 className="size-9 text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">Bạn chưa phụ trách học viên nào.</p>
        </div>
      )}
    </div>
  );
}
