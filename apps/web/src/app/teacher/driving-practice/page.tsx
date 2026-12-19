import { CheckCircle2, ClipboardCheck } from "lucide-react";
import { TheLichHoc, ChiTietBuoiHoc } from "@/components/portal/practice";
import type { Schedule } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormKyThi } from "../practice-actions";

export default async function TrangThucHanhGiaoVien() {
  taiTruoc("teacher/practice/schedules");
  await yeuCauDangNhap("TEACHER");
  const rows = await layDuLieuXacThuc<Schedule[]>("teacher/practice/schedules");
  // Lịch đã xác nhận mà chưa ghi nhận; gần nhất lên đầu
  const todo = rows.filter((s) => s.status === "CONFIRMED" && !s.session).toReversed();
  const done = rows.filter((s) => s.session);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Ghi nhận buổi thực hành</h1>
        <p className="mt-1 text-sm text-slate-500">
          Điểm danh và nhận xét kỹ năng sau mỗi buổi tập thực hành đã được xác nhận.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <ClipboardCheck className="size-4 text-amber-600" aria-hidden="true" />
          Cần ghi nhận ({todo.length})
        </h2>
        {todo.length ? (
          <ul className="mt-4 space-y-3">
            {todo.map((s) => (
              <TheLichHoc key={s.id} schedule={s} who="student">
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-sky-700 hover:underline">
                    Điểm danh và nhận xét
                  </summary>
                  <FormKyThi id={s.id} startsAt={s.startsAt} endsAt={s.endsAt} />
                </details>
              </TheLichHoc>
            ))}
          </ul>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
            <CheckCircle2 className="size-7 text-emerald-400" aria-hidden="true" />
            <p className="text-sm text-slate-600">Không có buổi nào chờ ghi nhận. Lịch phải được xác nhận trước.</p>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
          Đã ghi nhận ({done.length})
        </h2>
        {done.length ? (
          <ul className="mt-4 space-y-3">
            {done.map((s) => (
              <TheLichHoc key={s.id} schedule={s} who="student">
                {s.session ? <ChiTietBuoiHoc session={s.session} /> : null}
              </TheLichHoc>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-slate-500">Chưa có buổi nào.</p>
        )}
      </section>
    </div>
  );
}
