import { date } from "@/lib/api";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { row, Table } from "../table";
import { FormDot, FormLop, tenTrangThaiDot, type Cls, type Dot } from "./class-forms";

export default async function Page() {
  taiTruoc("admissions/classes", "admissions/intakes");
  await yeuCauDangNhap("ADMIN");
  const [classes, intakes] = await Promise.all([
    layDuLieuXacThuc<Cls[]>("admissions/classes"),
    layDuLieuXacThuc<Dot[]>("admissions/intakes"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Lớp học</h1>
      <div className="mt-4">
        <FormLop />
      </div>
      {classes.length ? (
        <Table head={["Mã lớp", "Tên lớp", "Hạng", "Ngày bắt đầu", "Số học viên", "Thao tác"]}>
          {classes.map((c) => (
            <tr key={c.id} className={row}>
              <td className="p-2 font-semibold">{c.code}</td>
              <td className="p-2">{c.name}</td>
              <td className="p-2">{c.licenseClassCode}</td>
              <td className="p-2">{date(c.startDate)}</td>
              <td className="p-2">{c._count.enrollments}</td>
              <td className="p-2"><FormLop cls={c} /></td>
            </tr>
          ))}
        </Table>
      ) : (
        <p className="mt-8">Chưa có lớp nào.</p>
      )}

      <h2 className="mt-12 text-xl font-bold">Đợt khai giảng</h2>
      <p className="mt-2">Form đăng ký chỉ hiện đợt đang nhận đăng ký và chưa qua ngày khai giảng.</p>
      <div className="mt-4">
        <FormDot />
      </div>
      {intakes.length ? (
        <Table head={["Hạng", "Ngày khai giảng", "Sĩ số", "Hồ sơ", "Trạng thái", "Thao tác"]}>
          {intakes.map((d) => (
            <tr key={d.id} className={row}>
              <td className="p-2 font-semibold">{d.licenseClassCode}</td>
              <td className="p-2">{date(d.startDate)}</td>
              <td className="p-2">{d.capacity}</td>
              <td className="p-2">{d._count.registrations}</td>
              <td className="p-2">{tenTrangThaiDot[d.status]}</td>
              <td className="p-2"><FormDot dot={d} /></td>
            </tr>
          ))}
        </Table>
      ) : (
        <p className="mt-8">Chưa có đợt khai giảng nào.</p>
      )}
    </>
  );
}
