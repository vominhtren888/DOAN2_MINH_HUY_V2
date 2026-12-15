import { gearbox, type Transmission } from "@/lib/api";
import { layDuLieuXacThuc } from "@/lib/session";

type Enrollment = {
  id: number;
  status: string;
  student: { user: { name: string } };
  class: { code: string; name: string } | null;
  registration: { course: { licenseClassCode: string; transmission: Transmission } };
};

const tenTrangThai: Record<string, string> = {
  STUDYING: "Đang học",
  SUSPENDED: "Bảo lưu",
  COMPLETED: "Hoàn thành khóa",
  EXAMINING: "Đang thi",
  LICENSED: "Đã cấp bằng",
  DROPPED: "Đã nghỉ",
};

export async function DanhSachGhiDanh({ empty }: { empty: string }) {
  const rows = await layDuLieuXacThuc<Enrollment[]>("enrollments");
  if (!rows.length) return <p className="mt-4">{empty}</p>;
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((row) => (
        <li key={row.id} className="rounded-md border border-asphalt/20 p-4">
          <p className="font-semibold">{row.student.user.name}</p>
          <p>
            Hạng {row.registration.course.licenseClassCode}, {gearbox[row.registration.course.transmission]}
            {row.class ? `, lớp ${row.class.name}` : ""}
          </p>
          <p>{tenTrangThai[row.status] ?? row.status}</p>
        </li>
      ))}
    </ul>
  );
}
