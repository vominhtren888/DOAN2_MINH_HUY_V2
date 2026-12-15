import { TheLichHoc, ChiTietBuoiHoc } from "@/components/portal/practice";
import type { Schedule } from "@/lib/practice";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { FormKyThi } from "../practice-actions";

export default async function TrangThucHanhGiaoVien() {
  await yeuCauDangNhap("TEACHER");
  const rows = await layDuLieuXacThuc<Schedule[]>("teacher/practice/schedules");
  // Lịch đã xác nhận mà chưa ghi nhận; gần nhất lên đầu
  const todo = rows.filter((s) => s.status === "CONFIRMED" && !s.session).toReversed();
  const done = rows.filter((s) => s.session);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Ghi nhận buổi thực hành</h1>
      <h2 className="mt-6 text-xl font-bold">Cần ghi nhận ({todo.length})</h2>
      {todo.length ? (
        <ul className="mt-3 space-y-3">
          {todo.map((s) => (
            <TheLichHoc key={s.id} schedule={s} who="student">
              <details className="mt-3">
                <summary className="cursor-pointer font-semibold text-sign">Điểm danh và nhận xét</summary>
                <FormKyThi id={s.id} startsAt={s.startsAt} endsAt={s.endsAt} />
              </details>
            </TheLichHoc>
          ))}
        </ul>
      ) : (
        <p className="mt-3">Không có buổi nào chờ ghi nhận. Lịch phải được xác nhận trước.</p>
      )}
      <h2 className="mt-8 text-xl font-bold">Đã ghi nhận ({done.length})</h2>
      {done.length ? (
        <ul className="mt-3 space-y-3">
          {done.map((s) => (
            <TheLichHoc key={s.id} schedule={s} who="student">
              {s.session ? <ChiTietBuoiHoc session={s.session} /> : null}
            </TheLichHoc>
          ))}
        </ul>
      ) : (
        <p className="mt-3">Chưa có buổi nào.</p>
      )}
    </>
  );
}
