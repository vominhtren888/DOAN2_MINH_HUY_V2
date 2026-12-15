import { ThanhTienDo } from "@/components/portal/charts";
import type { DatEnrollment } from "@/lib/dat";
import type { Schedule } from "@/lib/practice";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";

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
    <>
      <h1 className="text-2xl font-extrabold">Báo cáo học viên phụ trách</h1>
      <p className="mt-2">
        Lý thuyết: số bài học viên bấm hoàn thành / số bài được giao (BR04). DAT: chỉ tính phiên đã xác minh. Thực hành:
        số buổi có mặt đã ghi nhận (BR15).
      </p>
      {rows.length ? (
        <>
          <section className="mt-6 rounded-md border border-asphalt/20 p-4" aria-label="Biểu đồ tiến độ">
            <h2 className="font-bold">Tiến độ (%)</h2>
            <ThanhTienDo
              data={rows.map(({ name, theory, datKm, datHours }) => ({ name, theory, datKm, datHours }))}
              series={[
                { key: "theory", label: "Lý thuyết", color: "var(--color-sign)" },
                { key: "datKm", label: "DAT km", color: "var(--color-go)" },
                { key: "datHours", label: "DAT giờ", color: "var(--color-marking)" },
              ]}
            />
          </section>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-navy">
                  {["Học viên", "Lý thuyết", "Thi thử", "Buổi thực hành", "DAT km", "DAT giờ", "DAT"].map((h) => (
                    <th key={h} scope="col" className="p-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-asphalt/20">
                    <th scope="row" className="p-2 text-left font-semibold">{r.name}</th>
                    <td className="p-2">{r.theory}% ({r.theoryText})</td>
                    <td className="p-2">{r.exams}</td>
                    <td className="p-2">{r.practice}</td>
                    <td className="p-2">{r.datKm}%</td>
                    <td className="p-2">{r.datHours}%</td>
                    <td className={`p-2 font-semibold ${r.done ? "text-go" : ""}`}>{r.done ? "Đủ mốc" : "Chưa đủ"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="mt-6">Bạn chưa phụ trách học viên nào.</p>
      )}
    </>
  );
}
