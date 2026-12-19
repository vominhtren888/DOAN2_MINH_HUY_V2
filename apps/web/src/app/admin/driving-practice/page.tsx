import type { Transmission } from "@/lib/api";
import { type Schedule, tenTrangThaiLich, slot, type Vehicle } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { type AdminAvailability, type DatLichQuanTri, tenLichRanh, when } from "@/lib/groupa";
import { DuyetDatLich } from "./extra-bookings";
import { HuyLichHoc, FormLichHoc } from "./schedule-form";

type Assignment = {
  id: number;
  status: string;
  student: { user: { name: string } };
  registration: { course: { licenseClassCode: string; transmission: Transmission } };
  assignments: { endedAt: string | null; teacher: { user: { name: string } } }[];
};

export default async function TrangThucHanh() {
  taiTruoc("admin/practice/schedules", "admin/assignments", "vehicles", "admin/extra-bookings");
  await yeuCauDangNhap("ADMIN");
  const [schedules, enrollments, vehicles, availability, bookings] = await Promise.all([
    layDuLieuXacThuc<Schedule[]>("admin/practice/schedules"),
    layDuLieuXacThuc<Assignment[]>("admin/assignments"),
    layDuLieuXacThuc<Vehicle[]>("vehicles"),
    layDuLieuXacThuc<AdminAvailability[]>(`admin/teacher-availabilities?from=${encodeURIComponent(new Date().toISOString())}`),
    layDuLieuXacThuc<DatLichQuanTri[]>("admin/extra-bookings"),
  ]);
  const busy = availability.filter((a) => a.type !== "AVAILABLE");
  const pending = bookings.filter((b) => b.status === "PENDING");
  // Chỉ học viên đang học và đã có giáo viên phụ trách mới xếp lịch được
  const students = enrollments.flatMap((e) => {
    const teacher = e.assignments.find((a) => !a.endedAt)?.teacher.user.name;
    return e.status === "STUDYING" && teacher
      ? [{ id: e.id, name: e.student.user.name, teacher, ...e.registration.course }]
      : [];
  });
  return (
    <>
      <h1 className="text-2xl font-extrabold">Lịch thực hành</h1>
      <FormLichHoc
        students={students}
        busy={busy.map((b) => ({ ...b, teacherName: b.teacher.user.name }))}
        vehicles={vehicles.filter((v) => v.isActive).map(({ id, plate, licenseClassCode, transmission }) => ({ id, plate, licenseClassCode, transmission }))}
      />
      <section className="mt-8" aria-labelledby="ban">
        <h2 id="ban" className="text-xl font-bold">Lịch bận, nghỉ phép của giáo viên</h2>
        <p className="text-sm">Chỉ cảnh báo khi xếp lịch, Admin quyết định có xếp hay không.</p>
        {busy.length ? (
          <ul className="mt-2 space-y-1">
            {busy.map((b) => (
              <li key={b.id} className="rounded-md border-l-4 border-marking bg-marking/15 px-3 py-2">
                <strong>{b.teacher.user.name}</strong>, {tenLichRanh[b.type]}: {when(b.startsAt)} đến {when(b.endsAt)}{b.note ? ` (${b.note})` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">Chưa có giáo viên nào báo bận.</p>
        )}
      </section>

      <section className="mt-8" aria-labelledby="them">
        <h2 id="them" className="text-xl font-bold">Đơn tập sa hình thêm ({pending.length} chờ duyệt)</h2>
        {bookings.length ? (
          <ul className="mt-2 space-y-3">
            {bookings.map((b) => (
              <li key={b.id} className={`rounded-md border p-4 ${b.status === "PENDING" ? "border-sign bg-mist" : "border-asphalt/20"}`}>
                <p className="font-semibold">{b.enrollment.student.user.name}: {when(b.startsAt)}, {b.hours} giờ, {b.amount.toLocaleString("vi-VN")}đ</p>
                {b.studentNote ? <p className="text-sm">Ghi chú: {b.studentNote}</p> : null}
                <div className="mt-2"><DuyetDatLich b={b} /></div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">Chưa có đơn nào.</p>
        )}
      </section>

      {schedules.length ? (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Thời gian", "Học viên", "Giáo viên", "Xe", "Trạng thái", "Thao tác"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {schedules.map((s) => (
                <tr key={s.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2">
                    {slot(s.startsAt, s.endsAt)}
                    {s.content ? <span className="block text-sm">{s.content}</span> : null}
                  </td>
                  <td className="p-2">{s.enrollment.student.user.name}</td>
                  <td className="p-2">{s.teacher.user.name}</td>
                  <td className="p-2">{s.vehicle?.plate ?? "Chưa gán"}</td>
                  <td className="p-2">{s.session ? "Đã ghi nhận buổi học" : tenTrangThaiLich[s.status]}</td>
                  <td className="p-2">
                    {s.status !== "CANCELLED" && !s.session ? <HuyLichHoc id={s.id} /> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-8">Chưa có lịch nào.</p>
      )}
    </>
  );
}
