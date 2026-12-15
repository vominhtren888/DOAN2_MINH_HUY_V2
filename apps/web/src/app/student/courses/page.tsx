import { tenTrangThai } from "@/components/student/status";
import { date, gearbox } from "@/lib/api";
import { layDuLieuXacThuc } from "@/lib/session";
import type { Overview } from "@/lib/student";

export default async function KhoaHocHocVien() {
  const rows = await layDuLieuXacThuc<Overview[]>("student/overview");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Khóa học của tôi</h1>
      {rows.length ? (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-lg border border-asphalt/20 bg-white p-4">
              <p className="text-lg font-bold">
                Hạng {r.registration.course.licenseClassCode}, {gearbox[r.registration.course.transmission].toLowerCase()}
              </p>
              <p>{tenTrangThai[r.status] ?? r.status}</p>
              <p>Lớp: {r.class ? `${r.class.name} (${r.class.code})` : "Chưa xếp lớp"}</p>
              {r.class ? <p>Khai giảng {date(r.class.startDate)}{r.class.endDate ? `, kết thúc ${date(r.class.endDate)}` : ""}</p> : null}
              <p>Giáo viên: {r.teacher ?? "Chưa phân công"}</p>
              <p>Ghi danh ngày {date(r.enrolledAt)}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4">Tài khoản này chưa được ghi danh vào khóa học nào.</p>
      )}
    </>
  );
}
