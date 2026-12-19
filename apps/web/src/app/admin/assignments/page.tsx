import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { dateTime } from "@/lib/exam";
import { type DongGhiDanh, row, Table } from "../table";
import { FormPhanCong } from "./assign-forms";

type Assignment = {
  id: number;
  startedAt: string;
  endedAt: string | null;
  reason: string | null;
  teacher: { id: number; user: { name: string } };
  assignedBy: { name: string } | null;
};
type Row = Omit<DongGhiDanh, "class"> & { class: { name: string } | null; assignments: Assignment[] };
type Teacher = { id: number; user: { name: string; isActive: boolean } };

export default async function Page() {
  taiTruoc("admin/assignments", "admin/teachers");
  await yeuCauDangNhap("ADMIN");
  const [list, teachers] = await Promise.all([
    layDuLieuXacThuc<Row[]>("admin/assignments"),
    layDuLieuXacThuc<Teacher[]>("admin/teachers"),
  ]);
  const active = teachers.filter((t) => t.user.isActive).map((t) => ({ id: t.id, name: t.user.name }));
  return (
    <>
      <h1 className="text-2xl font-extrabold">Phân công giáo viên</h1>
      <p className="mt-2">Đổi giáo viên sẽ đóng phân công cũ và ghi phân công mới; lịch sử được giữ nguyên.</p>
      {list.length ? (
        <Table head={["Học viên", "Lớp", "Giáo viên hiện tại", "Phân công", "Lịch sử"]}>
          {list.map((e) => {
            const current = e.assignments.find((a) => !a.endedAt);
            return (
              <tr key={e.id} className={row}>
                <td className="p-2 font-semibold">{e.student.user.name}</td>
                <td className="p-2">{e.class ? e.class.name : "Chưa xếp lớp"}</td>
                <td className="p-2">{current ? current.teacher.user.name : "Chưa phân công"}</td>
                <td className="p-2">
                  <FormPhanCong enrollmentId={e.id} teachers={active} currentId={current?.teacher.id ?? null} />
                </td>
                <td className="p-2">
                  {e.assignments.length ? (
                    <details>
                      <summary className="cursor-pointer">{e.assignments.length} lần</summary>
                      <ul className="mt-2 space-y-1 text-sm">
                        {e.assignments.map((a) => (
                          <li key={a.id}>
                            {a.teacher.user.name}: {dateTime(a.startedAt)} → {a.endedAt ? dateTime(a.endedAt) : "nay"}
                            {a.reason ? ` (${a.reason})` : ""}
                            {a.assignedBy ? `, bởi ${a.assignedBy.name}` : ""}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <p className="mt-8">Chưa có ghi danh nào.</p>
      )}
    </>
  );
}
