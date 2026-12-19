import { type BuoiLyThuyet, slot } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { row, Table } from "../table";
import { FormBuoi, NutHuyBuoi, type Lop, type GiaoVien } from "./forms";

export default async function Page() {
  taiTruoc("admin/theory-schedules", "admissions/classes", "admin/teachers");
  await yeuCauDangNhap("ADMIN");
  const [sessions, classes, teachers] = await Promise.all([
    layDuLieuXacThuc<BuoiLyThuyet[]>("admin/theory-schedules"),
    layDuLieuXacThuc<Lop[]>("admissions/classes"),
    layDuLieuXacThuc<GiaoVien[]>("admin/teachers"),
  ]);
  const active = teachers.filter((t) => t.user.isActive);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Lịch lý thuyết</h1>
      <div className="mt-4">
        <FormBuoi classes={classes} teachers={active} />
      </div>
      {sessions.length ? (
        <Table head={["Thời gian", "Lớp", "Giáo viên", "Phòng / link", "Nội dung", "Thao tác"]}>
          {sessions.map((b) => (
            <tr key={b.id} className={row}>
              <td className="p-2 font-semibold">{slot(b.startsAt, b.endsAt)}</td>
              <td className="p-2">{b.class.code}</td>
              <td className="p-2">{b.teacher.user.name}</td>
              <td className="p-2">
                {b.room}
                {b.meetingUrl ? <span className="block break-all">{b.meetingUrl}</span> : null}
              </td>
              <td className="p-2">{b.content}</td>
              <td className="p-2">
                {b.status === "CANCELLED" ? (
                  <span className="text-stop">Đã hủy</span>
                ) : (
                  <div className="space-y-2">
                    <FormBuoi session={b} classes={classes} teachers={active} />
                    <NutHuyBuoi id={b.id} />
                  </div>
                )}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <p className="mt-8">Chưa có buổi lý thuyết nào.</p>
      )}
    </>
  );
}
