import Link from "next/link";
import { KhungThongBao } from "@/components/portal/notifications";
import { Bar } from "@/components/student/bar";
import { gearbox, date } from "@/lib/api";
import type { DatEnrollment } from "@/lib/dat";
import { type BoGiayTo, tenGiayTo, type DangKyThi, mauDenHan, mucDenHan, soNgayDen, chuDenHan, day } from "@/lib/groupa";
import { slot } from "@/lib/practice";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { chuGio, type Overview, percent } from "@/lib/student";
import { tenTrangThai } from "@/components/student/status";

const night = { DONE: "Đã đủ", MISSING: "Chưa đủ", NO_DATA: "Chưa có dữ liệu" } as const;

export default async function BangDieuKhienHocVien() {
  const user = await yeuCauDangNhap("STUDENT");
  const [courses, dat, docs, exams] = await Promise.all([
    layDuLieuXacThuc<Overview[]>("student/overview"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<BoGiayTo[]>("student/documents"),
    layDuLieuXacThuc<DangKyThi[]>("student/exam-registrations"),
  ]);
  const todo = docs.flatMap((s) => s.documents).filter((d) => d.status === "MISSING");
  const warns = exams.flatMap((e) => {
    const days = soNgayDen(e.session.tuitionDueDate);
    const level = mucDenHan(days);
    return e.status === "PENDING" && e.eligibility && !e.eligibility.tuition.ok && e.eligibility.tuition.debt > 0 && level ? [{ e, days, level }] : [];
  });
  const datOf = new Map(dat.map((d) => [d.id, d.dat]));
  return (
    <>
      <h1 className="text-2xl font-extrabold">Xin chào, {user.name}</h1>
      {warns.map(({ e, days, level }) => (
        <Link key={e.id} href="/student/exam-schedule" role="alert" className={`mt-4 block rounded-md border-l-8 p-3 font-semibold ${mauDenHan[level as keyof typeof mauDenHan]}`}>
          Hạn đóng 50% học phí đợt 2 (trước {day(e.session.tuitionDueDate)}): {chuDenHan(days)}. Bạn còn nợ {e.eligibility!.tuition.debt.toLocaleString("vi-VN")}đ.
        </Link>
      ))}
      <KhungThongBao />
      <section className="mt-4 rounded-lg border border-asphalt/20 bg-white p-4" aria-labelledby="ho-so-tt">
        <h2 id="ho-so-tt" className="text-lg font-bold">Hồ sơ cá nhân</h2>
        {todo.length ? (
          <p>Còn thiếu: {[...new Set(todo.map((d) => tenGiayTo[d.type]))].join(", ")}. <Link href="/student/profile" className="font-semibold text-sign underline">Cập nhật</Link></p>
        ) : (
          <p className="text-go">Đã nộp đủ giấy tờ.</p>
        )}
        {exams.length ? <p className="mt-1">Kỳ thi gần nhất: <Link href="/student/exam-schedule" className="font-semibold text-sign underline">xem lịch và điều kiện dự thi</Link></p> : null}
      </section>
      {courses.length ? null : <p className="mt-4">Tài khoản này chưa được ghi danh vào khóa học nào.</p>}
      <div className="mt-4 space-y-6">
        {courses.map((c) => {
          const d = datOf.get(c.id);
          const { course } = c.registration;
          return (
            <section key={c.id} aria-labelledby={`c-${c.id}`} className="rounded-lg border border-asphalt/20 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={`c-${c.id}`} className="text-xl font-bold">
                  Hạng {course.licenseClassCode}, {gearbox[course.transmission].toLowerCase()}
                </h2>
                <span className="rounded-full bg-mist px-3 py-1 text-sm font-semibold">{tenTrangThai[c.status] ?? c.status}</span>
              </div>
              <dl className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                <div><dt className="inline font-semibold">Lớp: </dt><dd className="inline">{c.class ? c.class.name : "Chưa xếp lớp"}</dd></div>
                <div><dt className="inline font-semibold">Giáo viên: </dt><dd className="inline">{c.teacher ?? "Chưa phân công"}</dd></div>
                {c.class ? <div><dt className="inline font-semibold">Khai giảng: </dt><dd className="inline">{date(c.class.startDate)}</dd></div> : null}
              </dl>

              <div className="mt-4 rounded-md border-l-4 border-marking bg-mist p-3">
                <p className="font-semibold">Lịch tập gần nhất</p>
                {c.nextSchedule ? (
                  <p>
                    {slot(c.nextSchedule.startsAt, c.nextSchedule.endsAt)}
                    {c.nextSchedule.vehicle ? `, xe ${c.nextSchedule.vehicle.plate}` : ""}
                    {c.nextSchedule.status === "SCHEDULED" ? " (chờ giáo viên xác nhận)" : ""}
                  </p>
                ) : (
                  <p>Chưa có lịch sắp tới.</p>
                )}
              </div>

              <div className="mt-4 space-y-3">
                <Bar label="Lý thuyết" value={percent(c.theory.done, c.theory.total)} text={`${c.theory.done}/${c.theory.total} bài`} />
                <p><span className="font-semibold">Thực hành: </span>{c.practice.sessions} buổi có mặt, {chuGio(c.practice.minutes)}</p>
              </div>

              {d ? (
                <div className="mt-4">
                  <p className="font-semibold">DAT (chỉ tính phiên đã xác minh)</p>
                  <ul className="mt-1 grid grid-cols-3 gap-2 text-center">
                    <li className="rounded-md bg-mist p-2"><span className="block text-lg font-extrabold">{d.counted.km}</span>km{d.requirement ? ` / ${d.requirement.minKm}` : ""}</li>
                    <li className="rounded-md bg-mist p-2"><span className="block text-lg font-extrabold">{d.counted.hours}</span>giờ{d.requirement ? ` / ${d.requirement.minHours}` : ""}</li>
                    <li className="rounded-md bg-mist p-2"><span className="block text-sm font-extrabold">{d.counted.night ? night[d.counted.night] : "Không yêu cầu"}</span>chạy ban đêm</li>
                  </ul>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>
      <p className="mt-6 flex flex-wrap gap-3">
        <Link href="/student/theory" className="rounded-md bg-sign px-4 py-3 font-semibold text-white">Tra cứu câu hỏi</Link>
        <Link href="/student/exams" className="rounded-md bg-marking px-4 py-3 font-semibold text-navy">Thi thử</Link>
      </p>
    </>
  );
}
