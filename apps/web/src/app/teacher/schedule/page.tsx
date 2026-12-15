import { BangLichRanh } from "@/components/portal/teacher-groupa";
import { DanhSachLyThuyet, TheLichHoc } from "@/components/portal/practice";
import type { Availability } from "@/lib/groupa";
import { type BuoiLyThuyet, lyThuyetSapToi, type Schedule, sapToi } from "@/lib/practice";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { NutXacNhan } from "../practice-actions";

export default async function TrangLichGiaoVien() {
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
    <>
      <h1 className="text-2xl font-extrabold">Lịch dạy thực hành</h1>
      {rows.length ? (
        <ul className="mt-4 space-y-3">
          {rows.map((s) => (
            <TheLichHoc key={s.id} schedule={s} who="student">
              {s.status === "SCHEDULED" ? <NutXacNhan id={s.id} /> : null}
            </TheLichHoc>
          ))}
        </ul>
      ) : (
        <p className="mt-4">Chưa có lịch sắp tới.</p>
      )}
      <section className="mt-10" aria-labelledby="ly-thuyet">
        <h2 id="ly-thuyet" className="text-xl font-bold">Lịch dạy lý thuyết</h2>
        <DanhSachLyThuyet rows={lyThuyetSapToi(theory)} />
      </section>
      <section className="mt-10" aria-labelledby="ranh">
        <h2 id="ranh" className="text-xl font-bold">Đăng ký lịch rảnh, báo bận</h2>
        <p>Admin thấy lịch này khi xếp buổi thực hành và sẽ được cảnh báo nếu trùng giờ bận hoặc nghỉ phép.</p>
        <BangLichRanh rows={avail} />
      </section>
    </>
  );
}
