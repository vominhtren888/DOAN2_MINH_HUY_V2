import { getClasses, gearbox, money } from "@/lib/api";
import { yeuCauDangNhap } from "@/lib/session";
import { row, Table } from "../table";

// AD06 (khóa học): chỉ xem. Chưa có API sửa học phí, đợt đóng; V2 giao việc này cho schema đã chốt nên chưa mở sửa.
export default async function Page() {
  await yeuCauDangNhap("ADMIN");
  const classes = await getClasses();
  return (
    <>
      <h1 className="text-2xl font-extrabold">Khóa học</h1>
      <p className="mt-2">Dữ liệu đang hiển thị trên website công khai. Chỉ xem; học phí và đợt đóng chưa có API sửa.</p>
      {classes.map((c) => (
        <section key={c.code} className="mt-8">
          <h2 className="text-xl font-bold">Hạng {c.code}: {c.name}</h2>
          <Table head={["Loại số", "Học phí", "Giờ học", "Đợt đóng"]}>
            {c.courses.map((k) => (
              <tr key={k.transmission} className={row}>
                <td className="p-2">{gearbox[k.transmission]}</td>
                <td className="p-2 font-semibold">{money(k.tuition)}</td>
                <td className="p-2">{k.transmission === "AUTO" ? c.trainingHoursAuto : c.trainingHoursManual} giờ, {c.trainingKm} km</td>
                <td className="p-2">
                  {k.installments.length
                    ? k.installments.map((i) => `Đợt ${i.order}: ${money(i.amount)}${i.dueNote ? ` (${i.dueNote})` : ""}`).join("; ")
                    : "—"}
                </td>
              </tr>
            ))}
          </Table>
        </section>
      ))}
    </>
  );
}
