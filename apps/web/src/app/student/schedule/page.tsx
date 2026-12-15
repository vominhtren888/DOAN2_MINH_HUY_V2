import { DanhSachLyThuyet, TheLichHoc } from "@/components/portal/practice";
import { type BuoiLyThuyet, lyThuyetSapToi, type Schedule, sapToi } from "@/lib/practice";
import { layDuLieuXacThuc } from "@/lib/session";

export default async function TrangLichHocVien() {
  // API trả mới nhất trước; lịch sắp tới đảo lại cho gần nhất lên đầu
  const [practice, theory] = await Promise.all([
    layDuLieuXacThuc<Schedule[]>("student/practice"),
    layDuLieuXacThuc<BuoiLyThuyet[]>("student/theory-schedules"),
  ]);
  const rows = practice.filter(sapToi).toReversed();
  return (
    <>
      <h1 className="text-2xl font-extrabold">Lịch học</h1>
      <h2 className="mt-6 text-xl font-bold">Lịch lý thuyết</h2>
      <DanhSachLyThuyet rows={lyThuyetSapToi(theory)} />
      <h2 className="mt-10 text-xl font-bold">Lịch tập lái</h2>
      {rows.length ? (
        <ul className="mt-4 space-y-3">
          {rows.map((s) => (
            <TheLichHoc key={s.id} schedule={s} who="teacher" />
          ))}
        </ul>
      ) : (
        <p className="mt-4">Chưa có lịch tập sắp tới.</p>
      )}
    </>
  );
}
