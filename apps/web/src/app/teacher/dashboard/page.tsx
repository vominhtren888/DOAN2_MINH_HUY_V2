import Link from "next/link";
import { KhungThongBao } from "@/components/portal/notifications";
import { TheLichHoc } from "@/components/portal/practice";
import type { DatEnrollment } from "@/lib/dat";
import { type Schedule, sapToi } from "@/lib/practice";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { alertsOf, requestStatusName, STALL_DAYS, type StudentRow, type TeacherRequest } from "@/lib/teacher";
import { NutXacNhan } from "../practice-actions";

export default async function BangDieuKhienGiaoVien() {
  const user = await yeuCauDangNhap("TEACHER");
  const [students, schedules, dat, requests] = await Promise.all([
    layDuLieuXacThuc<StudentRow[]>("teacher/students"),
    layDuLieuXacThuc<Schedule[]>("teacher/practice/schedules"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<TeacherRequest[]>("teacher/requests").catch(() => [] as TeacherRequest[]),
  ]);
  const answered = requests.filter((r) => r.status !== "PENDING").slice(0, 3);
  const datOf = new Map(dat.map((d) => [d.id, d.dat]));
  const next = schedules.filter(sapToi).toReversed();
  const pending = next.filter((s) => s.status === "SCHEDULED").length;
  const warned = students.flatMap((s) => {
    const alerts = alertsOf(s, schedules, datOf.get(s.id));
    return alerts.length ? [{ s, alerts }] : [];
  });
  return (
    <>
      <h1 className="text-2xl font-extrabold">Xin chào, {user.name}</h1>
      <ul className="mt-4 grid grid-cols-3 gap-2 text-center">
        <li className="rounded-md bg-mist p-3"><span className="block text-2xl font-extrabold">{students.length}</span>học viên phụ trách</li>
        <li className="rounded-md bg-mist p-3"><span className="block text-2xl font-extrabold">{next.length}</span>lịch sắp tới</li>
        <li className="rounded-md bg-mist p-3"><span className="block text-2xl font-extrabold">{warned.length}</span>cần chú ý</li>
      </ul>

      <KhungThongBao title="Thông báo và nhắc lịch mới nhất">
        {answered.length ? (
          <ul className="mt-2 space-y-2">
            {answered.map((r) => (
              <li key={r.id} className="rounded-md border-l-4 border-sign bg-mist p-2">
                <p className="font-semibold">Phản hồi yêu cầu: {requestStatusName[r.status]}</p>
                <p>{r.enrollment.student.user.name}{r.reviewNote ? `: ${r.reviewNote}` : ""}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </KhungThongBao>

      <section className="mt-8" aria-labelledby="warn">
        <h2 id="warn" className="text-xl font-bold">Học viên cần chú ý</h2>
        {warned.length ? (
          <ul className="mt-2 space-y-2">
            {warned.map(({ s, alerts }) => (
              <li key={s.id} className="rounded-md border-l-4 border-marking bg-mist p-3">
                <Link href={`/teacher/students/${s.id}`} className="font-semibold text-sign underline">{s.student.user.name}</Link>
                <ul className="mt-1 list-disc pl-5">{alerts.map((a) => <li key={a}>{a}</li>)}</ul>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">Chưa có học viên nào chậm tiến độ.</p>
        )}
        <p className="mt-2 text-sm">Mốc cảnh báo {STALL_DAYS} ngày là tạm tính, trung tâm chưa chốt (CHỜ XÁC NHẬN).</p>
      </section>

      <section className="mt-8" aria-labelledby="next">
        <h2 id="next" className="text-xl font-bold">Lịch thực hành sắp tới</h2>
        {pending ? <p className="mt-1 font-semibold text-stop">{pending} lịch đang chờ bạn xác nhận.</p> : null}
        {next.length ? (
          <ul className="mt-2 space-y-3">
            {next.slice(0, 5).map((s) => (
              <TheLichHoc key={s.id} schedule={s} who="student">
                {s.status === "SCHEDULED" ? <NutXacNhan id={s.id} /> : null}
              </TheLichHoc>
            ))}
          </ul>
        ) : (
          <p className="mt-2">Chưa có lịch sắp tới.</p>
        )}
        {next.length > 5 ? <p className="mt-2"><Link href="/teacher/schedule" className="text-sign underline">Xem tất cả {next.length} lịch</Link></p> : null}
      </section>
    </>
  );
}
