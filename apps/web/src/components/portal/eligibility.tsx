import { type DieuKienDuThi, mauDenHan, mucDenHan, soNgayDen, chuDenHan, day } from "@/lib/groupa";

const mark = (ok: boolean) => (ok ? <span className="font-bold text-go">Đạt</span> : <span className="font-bold text-stop">Chưa đạt</span>);

// Bảng 4 điều kiện dự thi (kèm xác nhận tay lái của giáo viên); dùng cho học viên, giáo viên, Admin
export function BangDieuKien({ e }: { e: DieuKienDuThi | null }) {
  if (!e) return <p className="text-sm">Chưa tính được điều kiện.</p>;
  const rows: [string, boolean, string][] = [
    ["Lý thuyết: từ 70% bài học và đã đạt thi thử", e.theory.ok, `${e.theory.done}/${e.theory.total} bài, ${e.theory.percent}%; thi thử ${e.theory.mockPassed ? "đạt" : "chưa đạt"}`],
    ["DAT đủ mốc (chỉ tính phiên đã xác minh)", e.dat.ok, e.dat.ok ? "Đủ mốc" : "Chưa đủ mốc"],
    ["Mô phỏng từ 5.0 điểm", e.simulation.ok, e.simulation.score === null ? "Chưa có điểm" : `${e.simulation.score} điểm`],
    ["Học phí đã đóng 100%", e.tuition.ok, e.tuition.ok ? "Đã đóng đủ" : `Còn nợ ${e.tuition.debt.toLocaleString("vi-VN")}đ`],
    ["Giáo viên xác nhận đủ tay lái", e.teacherReady, e.teacherReady ? "Đã xác nhận" : "Chưa xác nhận"],
  ];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <caption className="sr-only">Điều kiện dự thi</caption>
        <tbody>
          {rows.map(([name, ok, detail]) => (
            <tr key={name} className="border-b border-asphalt/20">
              <th scope="row" className="p-2 font-semibold">{name}</th>
              <td className="p-2">{mark(ok)}</td>
              <td className="p-2 text-sm">{detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Cảnh báo nổi bật khi sắp tới hạn (10 ngày, 3 ngày) hoặc quá hạn đóng 50% học phí đợt 2
export function BangBaoDenHan({ dueDate, debt }: { dueDate: string; debt: number }) {
  const days = soNgayDen(dueDate);
  const level = mucDenHan(days);
  if (!debt || !level) return null;
  return (
    <p role="alert" className={`rounded-md border-l-8 p-3 font-semibold ${mauDenHan[level]}`}>
      Hạn đóng 50% học phí đợt 2 là {day(dueDate)}: {chuDenHan(days)}. Còn nợ {debt.toLocaleString("vi-VN")}đ.
    </p>
  );
}
