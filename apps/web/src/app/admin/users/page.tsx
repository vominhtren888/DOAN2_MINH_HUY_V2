import { tenVaiTro, type User } from "@/lib/roles";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormTaoNguoiDung, HanhDongNguoiDung } from "./user-forms";
import { NhapTaiKhoanExcel } from "./import-users-excel";

export default async function TrangNguoiDung() {
  taiTruoc("users");
  const me = await yeuCauDangNhap("ADMIN");
  const users = (await layDuLieuXacThuc<(User & { isActive: boolean })[]>("users")).filter(
    (u) => u.role === "ADMIN" || u.role === "TEACHER" || u.role === "STUDENT",
  );
  return (
    <>
      <h1 className="text-2xl font-extrabold">Tài khoản</h1>
      <FormTaoNguoiDung />
      <NhapTaiKhoanExcel />
      <div className="mt-8 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b-2 border-navy">
              {["Họ tên", "Email", "Vai trò", "Trạng thái", "Thao tác"].map((h) => (
                <th key={h} scope="col" className="p-2">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-asphalt/20 align-top">
                <td className="p-2">{user.name}</td>
                <td className="p-2">{user.email}</td>
                <td className="p-2">{tenVaiTro[user.role]}</td>
                <td className="p-2">{user.isActive ? "Hoạt động" : "Đã khóa"}</td>
                <td className="p-2">
                  {user.id === me.id ? "Tài khoản của bạn" : <HanhDongNguoiDung id={user.id} name={user.name} isActive={user.isActive} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
