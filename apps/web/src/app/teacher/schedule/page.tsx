import { Calendar } from "lucide-react";
import { BangLichRanh } from "@/components/portal/teacher-groupa";
import { DanhSachLyThuyet, TheLichHoc } from "@/components/portal/practice";
import type { Availability } from "@/lib/groupa";
import { type BuoiLyThuyet, lyThuyetSapToi, type Schedule, sapToi } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { NutXacNhan } from "../practice-actions";

export default async function TrangLichGiaoVien() {
  taiTruoc("teacher/practice/schedules", "teacher/theory-schedules");
  await yeuCauDangNhap("TEACHER");
  const [all, avail, theory] = await Promise.all([
    layDuLieuXacThuc<Schedule[]>("teacher/practice/schedules"),
    // chỉ lấy lịch rảnh/bận chưa kết thúc
    layDuLieuXacThuc<Availability[]>(`teacher/availabilities?from=${encodeURIComponent(new Date().toISOString())}`),
    layDuLieuXacThuc<BuoiLyThuyet[]>("teacher/theory-schedules"),
  ]);
  // API trả mới nhất trước; lịch sắp tới đảo lại cho gần nhất lên đầu
  const rows = all.filter(sapToi).toReversed();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Lịch dạy thực hành</h1>
        <p className="mt-1 text-sm text-slate-500">
          Quản lý lịch dạy sắp tới, lịch lý thuyết và đăng ký khung giờ rảnh / báo bận.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Buổi thực hành sắp tới ({rows.length})</h2>
        {rows.length ? (
          <ul className="mt-4 space-y-3">
            {rows.map((s) => (
              <TheLichHoc key={s.id} schedule={s} who="student">
                {s.status === "SCHEDULED" ? <div className="mt-2"><NutXacNhan id={s.id} /></div> : null}
              </TheLichHoc>
            ))}
          </ul>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
            <Calendar className="size-8 text-slate-300" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-600">Chưa có lịch sắp tới.</p>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm" aria-labelledby="ly-thuyet">
        <h2 id="ly-thuyet" className="text-base font-bold text-slate-900">Lịch dạy lý thuyết</h2>
        <DanhSachLyThuyet rows={lyThuyetSapToi(theory)} />
      </section>

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm" aria-labelledby="ranh">
        <h2 id="ranh" className="text-base font-bold text-slate-900">Đăng ký lịch rảnh, báo bận</h2>
        <p className="mt-1 text-sm text-slate-500">
          Admin thấy lịch này khi xếp buổi thực hành và sẽ được cảnh báo nếu trùng giờ bận hoặc nghỉ phép.
        </p>
        <BangLichRanh rows={avail} />
      </section>
    </div>
  );
}
