import { DanhSachDatLich, FormDatLichThem } from "@/components/student/groupa";
import { getSiteInfo, gearbox } from "@/lib/api";
import type { Booking } from "@/lib/groupa";
import type { Overview } from "@/lib/student";
import { TheLichHoc, ChiTietBuoiHoc } from "@/components/portal/practice";
import type { Schedule } from "@/lib/practice";
import { layDuLieuXacThuc } from "@/lib/session";

export default async function TrangThucHanhHocVien() {
  const [all, bookings, overview, info] = await Promise.all([
    layDuLieuXacThuc<Schedule[]>("student/practice"),
    layDuLieuXacThuc<Booking[]>("student/extra-bookings"),
    layDuLieuXacThuc<Overview[]>("student/overview"),
    getSiteInfo(),
  ]);
  const done = all.filter((s) => s.session);
  const rate = Number(info.extra_practice_fee?.replace(/\D/g, "")) || null; // giá hiển thị từ cấu hình trung tâm, số chính thức do API chốt
  const courses = overview
    .filter((c) => c.status === "STUDYING")
    .map((c) => ({ id: c.id, label: `Hạng ${c.registration.course.licenseClassCode}, ${gearbox[c.registration.course.transmission].toLowerCase()}` }));
  return (
    <>
      <h1 className="text-2xl font-extrabold">Buổi đã tập</h1>
      {/* BR15: chỉ đếm số buổi đã ghi nhận, không tính phần trăm */}
      <p className="mt-2">Đã ghi nhận {done.length} buổi.</p>
      {done.length ? (
        <ul className="mt-4 space-y-3">
          {done.map((s) => (
            <TheLichHoc key={s.id} schedule={s} who="teacher">
              {s.session ? <ChiTietBuoiHoc session={s.session} /> : null}
            </TheLichHoc>
          ))}
        </ul>
      ) : (
        <p className="mt-4">Chưa có buổi tập nào được ghi nhận.</p>
      )}
    
      <section className="mt-10" aria-labelledby="them">
        <h2 id="them" className="text-xl font-bold">Đăng ký tập sa hình thêm</h2>
        <p>Tập thêm ngoài lịch của khóa, tính {rate ? `${rate.toLocaleString("vi-VN")}đ` : "theo giá trung tâm"}/giờ. Trung tâm duyệt rồi mới xếp lịch.</p>
        <FormDatLichThem courses={courses} rate={rate} />
        <h3 className="mt-6 font-semibold">Đơn đã gửi</h3>
        <DanhSachDatLich rows={bookings} />
      </section>
    </>
  );
}
