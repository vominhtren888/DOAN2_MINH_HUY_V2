import { dateTime } from "@/lib/exam";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { requestStatusName, requestTypeName, type StudentRow, type TeacherRequest } from "@/lib/teacher";
import { FormYeuCau } from "./request-form";

export default async function YeuCauGiaoVien({ searchParams }: { searchParams: Promise<{ enrollmentId?: string }> }) {
  taiTruoc("teacher/students", "teacher/requests");
  await yeuCauDangNhap("TEACHER");
  const { enrollmentId } = await searchParams;
  const [students, mine] = await Promise.all([
    layDuLieuXacThuc<StudentRow[]>("teacher/students"),
    layDuLieuXacThuc<TeacherRequest[]>("teacher/requests"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Yêu cầu gửi Admin</h1>
      <p className="mt-1 max-w-xl">
        Dùng khi cần đổi phân công hoặc sửa dữ liệu. Admin duyệt rồi tự xử lý; bạn không sửa trực tiếp được học phí, tài khoản hay dữ liệu DAT gốc.
      </p>
      {students.length ? (
        <FormYeuCau
          students={students.map((s) => ({ id: s.id, label: `${s.student.user.name} (hạng ${s.registration.course.licenseClassCode})` }))}
          initial={students.some((s) => String(s.id) === enrollmentId) ? Number(enrollmentId) : students[0].id}
        />
      ) : (
        <p className="mt-4">Bạn chưa có học viên nào để gửi yêu cầu.</p>
      )}
      <h2 className="mt-8 text-xl font-bold">Yêu cầu đã gửi</h2>
      {mine.length ? (
        <ul className="mt-2 space-y-3">
          {mine.map((r) => (
            <li key={r.id} className="rounded-md border border-asphalt/20 bg-white p-4">
              <p className="font-semibold">{requestTypeName[r.type]}: {r.enrollment.student.user.name}</p>
              <p className="whitespace-pre-line">{r.content}</p>
              <p className={`mt-1 font-semibold ${r.status === "APPROVED" ? "text-go" : r.status === "REJECTED" ? "text-stop" : ""}`}>
                {requestStatusName[r.status]}
              </p>
              <p className="text-sm">Gửi lúc {dateTime(r.createdAt)}</p>
              {r.reviewNote ? <p className="text-sm">Ghi chú của Admin: {r.reviewNote}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2">Bạn chưa gửi yêu cầu nào.</p>
      )}
    </>
  );
}
