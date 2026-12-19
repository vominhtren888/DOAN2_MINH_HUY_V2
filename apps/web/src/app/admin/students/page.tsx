import { gearbox } from "@/lib/api";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { type DongGhiDanh, trangThaiGhiDanh, row, Table } from "../table";

// AD03: học viên toàn trung tâm theo ghi danh. API không trả CCCD, ngày sinh, SĐT.
export default async function Page() {
  taiTruoc("enrollments");
  await yeuCauDangNhap("ADMIN");
  const list = await layDuLieuXacThuc<DongGhiDanh[]>("enrollments");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Học viên</h1>
      <p className="mt-2">Hồ sơ cá nhân (CCCD, ngày sinh) xem ở mục Hồ sơ đăng ký, mỗi lần xem được ghi nhật ký.</p>
      {list.length ? (
        <Table head={["Mã ghi danh", "Họ tên", "Lớp", "Hạng", "Loại số", "Trạng thái"]}>
          {list.map((e) => (
            <tr key={e.id} className={row}>
              <td className="p-2">{e.id}</td>
              <td className="p-2 font-semibold">{e.student.user.name}</td>
              <td className="p-2">{e.class ? `${e.class.code} – ${e.class.name}` : "Chưa xếp lớp"}</td>
              <td className="p-2">{e.registration.course.licenseClassCode}</td>
              <td className="p-2">{gearbox[e.registration.course.transmission]}</td>
              <td className="p-2">{trangThaiGhiDanh[e.status] ?? e.status}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <p className="mt-8">Chưa có học viên nào.</p>
      )}
    </>
  );
}
