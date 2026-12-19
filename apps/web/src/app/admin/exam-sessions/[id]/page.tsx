import Link from "next/link";
import { notFound } from "next/navigation";
import { BangBaoDenHan, BangDieuKien } from "@/components/portal/eligibility";
import type { Transmission } from "@/lib/api";
import { day, type DangKyThi, type KyThi, tenLoaiKyThi, tenTrangThaiHoSo, tenKetQua } from "@/lib/groupa";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { ThemHocVien, HanhDongDangKy } from "../exam-forms";

type Detail = KyThi & { registrations: DangKyThi[] };
type Enrollment = {
  id: number;
  status: string;
  student: { user: { name: string } };
  registration: { course: { licenseClassCode: string; transmission: Transmission } };
};

export default async function ChiTietKyThi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  taiTruoc(`admin/exam-sessions/${id}`, "admin/assignments");
  await yeuCauDangNhap("ADMIN");
  const [s, enrollments] = await Promise.all([layDuLieuXacThuc<Detail>(`admin/exam-sessions/${id}`), layDuLieuXacThuc<Enrollment[]>("admin/assignments")]);
  const added = new Set(s.registrations.map((r) => r.enrollmentId));
  const options = enrollments
    .filter((e) => !added.has(e.id) && e.registration.course.licenseClassCode === s.licenseClassCode && ["STUDYING", "COMPLETED", "EXAMINING"].includes(e.status))
    .map((e) => ({ id: e.id, label: e.student.user.name }));
  return (
    <>
      <Link href="/admin/exam-sessions" className="text-sign underline">Về danh sách kỳ thi</Link>
      <h1 className="mt-2 text-2xl font-extrabold">{tenLoaiKyThi[s.kind]}, hạng {s.licenseClassCode}</h1>
      <p>Ngày thi {day(s.examDate)}{s.location ? `, ${s.location}` : ""}. Hạn đóng 50% học phí đợt 2: {day(s.tuitionDueDate)}.</p>
      <p className="text-sm">Điều kiện tự động đối chiếu mỗi lần mở trang. Lý thuyết đạt khi hoàn thành từ 70% bài học và đã có một bài thi thử đạt.</p>
      <ThemHocVien sessionId={s.id} options={options} />
      {s.registrations.length ? (
        <ul className="mt-6 space-y-4">
          {s.registrations.map((r) => (
            <li key={r.id} className="rounded-lg border border-asphalt/20 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">{r.enrollment.student.user.name}</h2>
                <p className="font-semibold">
                  {tenTrangThaiHoSo[r.status]}
                  {r.result ? <span className={r.result === "PASSED" ? " text-go" : " text-stop"}>, {tenKetQua[r.result]}</span> : null}
                </p>
              </div>
              {r.status === "PENDING" && r.eligibility ? <div className="my-2"><BangBaoDenHan dueDate={s.tuitionDueDate} debt={r.eligibility.tuition.debt} /></div> : null}
              <BangDieuKien e={r.eligibility} />
              {r.teacherComment ? <p className="mt-1 text-sm">Nhận xét giáo viên: {r.teacherComment}</p> : null}
              <div className="mt-3"><HanhDongDangKy reg={r} /></div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6">Chưa có học viên nào trong kỳ thi.</p>
      )}
    </>
  );
}
