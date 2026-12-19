import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { row, Table } from "../table";

type Teacher = { id: number; user: { id: number; name: string; email: string; isActive: boolean }; activeStudents: number };

export default async function Page() {
  taiTruoc("admin/teachers");
  await yeuCauDangNhap("ADMIN");
  const teachers = await layDuLieuXacThuc<Teacher[]>("admin/teachers");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Giáo viên</h1>
      <p className="mt-2">Tạo, khóa tài khoản giáo viên ở mục Tài khoản. Phân công học viên ở mục Phân công.</p>
      {teachers.length ? (
        <Table head={["Họ tên", "Email", "Trạng thái", "Học viên đang phụ trách"]}>
          {teachers.map((t) => (
            <tr key={t.id} className={row}>
              <td className="p-2 font-semibold">{t.user.name}</td>
              <td className="p-2">{t.user.email}</td>
              <td className="p-2">{t.user.isActive ? "Hoạt động" : "Đã khóa"}</td>
              <td className="p-2">{t.activeStudents}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <p className="mt-8">Chưa có giáo viên nào.</p>
      )}
    </>
  );
}
