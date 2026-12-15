import Link from "next/link";
import { tenTrangThai } from "@/components/portal/status";
import { gearbox } from "@/lib/api";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { percent, type StudentRow } from "@/lib/teacher";

export default async function DanhSachHocVienGiaoVien() {
  await yeuCauDangNhap("TEACHER");
  const rows = await layDuLieuXacThuc<StudentRow[]>("teacher/students");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Học viên của tôi</h1>
      {rows.length ? (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/teacher/students/${r.id}`} className="block rounded-lg border border-asphalt/20 bg-white p-4">
                <span className="block text-lg font-bold">{r.student.user.name}</span>
                <span className="block">
                  Hạng {r.registration.course.licenseClassCode}, {gearbox[r.registration.course.transmission].toLowerCase()}
                  {r.class ? `, lớp ${r.class.name}` : ""}
                </span>
                <span className="block">{tenTrangThai[r.status] ?? r.status}</span>
                <span className="mt-1 block text-sm">
                  Lý thuyết {r.theory.done}/{r.theory.total} bài ({percent(r.theory.done, r.theory.total)}%). Thi thử: {r.exams.count} lần, đạt {r.exams.passed}.
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4">Chưa có học viên nào được phân công cho bạn.</p>
      )}
    </>
  );
}
