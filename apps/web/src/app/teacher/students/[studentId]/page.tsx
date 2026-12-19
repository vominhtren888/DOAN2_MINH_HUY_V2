import Link from "next/link";
import { notFound } from "next/navigation";
import { BangDieuKien } from "@/components/portal/eligibility";
import { FormSanSang } from "@/components/portal/teacher-groupa";
import { type DangKyThi, tenLoaiKyThi, day } from "@/lib/groupa";
import { TheTienDoDat, DanhSachPhienDat } from "@/components/portal/dat";
import { TheLichHoc, ChiTietBuoiHoc } from "@/components/portal/practice";
import { Bar } from "@/components/portal/progress-bar";
import { tenTrangThai } from "@/components/portal/status";
import { date, gearbox } from "@/lib/api";
import type { DatEnrollmentDetail } from "@/lib/dat";
import { dateTime, scoreText, verdict } from "@/lib/exam";
import { type Schedule, sapToi } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { percent, type StudentDetail } from "@/lib/teacher";

// studentId trong URL là id ghi danh (enrollment): giáo viên được phân công theo từng khóa
export default async function HocVienCuaGiaoVien({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  if (!/^\d+$/.test(studentId)) notFound();
  taiTruoc(`teacher/students/${studentId}`, "teacher/practice/schedules", `dat/progress/${studentId}`, "teacher/exam-registrations");
  await yeuCauDangNhap("TEACHER");
  // API trả 403 cho ID không thuộc học viên của giáo viên này
  const [s, schedules, dat, regs] = await Promise.all([
    layDuLieuXacThuc<StudentDetail>(`teacher/students/${studentId}`),
    layDuLieuXacThuc<Schedule[]>("teacher/practice/schedules"),
    layDuLieuXacThuc<DatEnrollmentDetail>(`dat/progress/${studentId}`),
    layDuLieuXacThuc<DangKyThi[]>("teacher/exam-registrations"),
  ]);
  const exams = regs.filter((r) => String(r.enrollmentId) === studentId);
  const mine = schedules.filter((x) => x.enrollment.id === s.id);
  const done = mine.filter((x) => x.session);
  const coming = mine.filter((x) => !x.session && sapToi(x)).toReversed();
  const { course } = s.registration;
  return (
    <>
      <p><Link href="/teacher/students" className="text-sign underline">Về danh sách học viên</Link></p>
      <h1 className="mt-3 text-2xl font-extrabold">{s.student.user.name}</h1>
      <dl className="mt-2 space-y-1">
        <div><dt className="inline font-semibold">Khóa: </dt><dd className="inline">Hạng {course.licenseClassCode}, {gearbox[course.transmission].toLowerCase()}, {tenTrangThai[s.status] ?? s.status}</dd></div>
        <div><dt className="inline font-semibold">Lớp: </dt><dd className="inline">{s.class ? s.class.name : "Chưa xếp lớp"}</dd></div>
        {s.assignedSince ? <div><dt className="inline font-semibold">Phụ trách từ: </dt><dd className="inline">{date(s.assignedSince)}</dd></div> : null}
        <div><dt className="inline font-semibold">Email: </dt><dd className="inline break-all">{s.student.user.email}</dd></div>
      </dl>
      <p className="mt-4">
        <Link href={`/teacher/requests?enrollmentId=${s.id}`} className="inline-block rounded-md border-2 border-sign px-4 py-3 font-semibold text-sign">Gửi yêu cầu điều chỉnh cho Admin</Link>
      </p>

      <section className="mt-8" aria-labelledby="ly-thuyet">
        <h2 id="ly-thuyet" className="text-xl font-bold">Lý thuyết</h2>
        <div className="mt-2 space-y-3">
          <Bar label="Tổng" value={percent(s.theory.done, s.theory.total)} text={`${s.theory.done}/${s.theory.total} bài`} />
          {s.modules.map((m) => <Bar key={m.id} label={m.title} value={percent(m.done, m.total)} text={`${m.done}/${m.total}`} />)}
        </div>
      </section>

      <section className="mt-8" aria-labelledby="thi-thu">
        <h2 id="thi-thu" className="text-xl font-bold">Thi thử</h2>
        {s.attempts.length ? (
          <ul className="mt-2 space-y-2">
            {s.attempts.map((a) => (
              <li key={a.id} className="rounded-md border border-asphalt/20 bg-white px-4 py-3">
                <p className="font-semibold">{dateTime(a.submittedAt ?? a.startedAt)}</p>
                <p>{scoreText(a)}, {verdict(a)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">Học viên chưa nộp bài thi thử nào.</p>
        )}
      </section>

      <section className="mt-8" aria-labelledby="thuc-hanh">
        <h2 id="thuc-hanh" className="text-xl font-bold">Thực hành</h2>
        <h3 className="mt-2 font-semibold">Sắp tới</h3>
        {coming.length ? <ul className="mt-1 space-y-3">{coming.map((x) => <TheLichHoc key={x.id} schedule={x} who="student" />)}</ul> : <p className="mt-1">Chưa có lịch sắp tới.</p>}
        <h3 className="mt-4 font-semibold">Đã ghi nhận</h3>
        {done.length ? (
          <ul className="mt-1 space-y-3">
            {done.map((x) => (
              <TheLichHoc key={x.id} schedule={x} who="student">
                {x.session ? <ChiTietBuoiHoc session={x.session} /> : null}
              </TheLichHoc>
            ))}
          </ul>
        ) : (
          <p className="mt-1">Chưa có buổi nào được ghi nhận.</p>
        )}
      </section>

      <section className="mt-8" aria-labelledby="du-thi">
        <h2 id="du-thi" className="text-xl font-bold">Xác nhận đủ tay lái dự thi</h2>
        {exams.length ? (
          exams.map((r) => (
            <div key={r.id} className="mt-3 rounded-lg border border-asphalt/20 bg-white p-4">
              <p className="font-semibold">{tenLoaiKyThi[r.session.kind]}, ngày thi {day(r.session.examDate)}</p>
              <BangDieuKien e={r.eligibility} />
              <FormSanSang reg={r} />
            </div>
          ))
        ) : (
          <p className="mt-2">Học viên chưa được Admin xếp vào kỳ thi nào.</p>
        )}
      </section>

      <section className="mt-8" aria-labelledby="dat">
        <h2 id="dat" className="text-xl font-bold">DAT</h2>
        <TheTienDoDat dat={dat.dat} />
        <h3 className="mt-4 font-semibold">Các phiên DAT</h3>
        <DanhSachPhienDat sessions={dat.datSessions} />
      </section>
    </>
  );
}
