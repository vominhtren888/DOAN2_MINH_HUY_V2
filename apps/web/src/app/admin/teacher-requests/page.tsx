import { dateTime } from "@/lib/exam";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { requestStatusName, requestTypeName, type TeacherRequest } from "@/lib/teacher";
import { FormDuyet } from "./review-form";

export default async function YeuCauGiaoVienQuanTri() {
  taiTruoc("admin/teacher-requests");
  await yeuCauDangNhap("ADMIN");
  const rows = await layDuLieuXacThuc<TeacherRequest[]>("admin/teacher-requests");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Yêu cầu của giáo viên</h1>
      <p className="mt-1 max-w-xl">Duyệt chỉ ghi nhận quyết định. Đổi phân công làm ở trang Phân công; hiệu chỉnh dữ liệu làm theo quy trình có nhật ký.</p>
      {rows.length ? (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-md border border-asphalt/20 bg-white p-4">
              <p className="font-semibold">{requestTypeName[r.type]}: {r.enrollment.student.user.name} (hạng {r.enrollment.registration.course.licenseClassCode})</p>
              <p className="text-sm">Giáo viên {r.requestedBy.name}, {dateTime(r.createdAt)}</p>
              <p className="mt-1 whitespace-pre-line">{r.content}</p>
              {r.status === "PENDING" ? (
                <FormDuyet id={r.id} />
              ) : (
                <p className={`mt-2 font-semibold ${r.status === "APPROVED" ? "text-go" : "text-stop"}`}>
                  {requestStatusName[r.status]} bởi {r.reviewedBy?.name ?? "Admin"}{r.reviewNote ? `: ${r.reviewNote}` : ""}
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4">Chưa có yêu cầu nào.</p>
      )}
    </>
  );
}
