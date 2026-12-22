import { getClasses, gearbox, money } from "@/lib/api";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { row, Table } from "../table";
import { FormMoKhoa, type IntakeItem, NutTrangThaiKhoa } from "./course-intakes";

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

const monthWindow = (iso: string) => {
  const [y, m] = iso.slice(0, 10).split("-");
  if (!y || !m) return fmtDate(iso);
  return `01/${m}/${y} – 15/${m}/${y}`;
};

const monthLabel = (iso: string) => {
  const [y, m] = iso.slice(0, 10).split("-");
  return y && m ? `Tháng ${m}/${y}` : iso;
};

export default async function Page() {
  taiTruoc("admissions/intakes");
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();
  const [classes, intakes, regsRes] = await Promise.all([
    getClasses(),
    layDuLieuXacThuc<IntakeItem[]>("admissions/intakes"),
    sb.from("registrations").select("id,intakeId").not("status", "in", "(CANCELLED,REJECTED)"),
  ]);

  const countByIntake = new Map<number, number>();
  for (const r of regsRes.data ?? []) {
    if (r.intakeId == null) continue;
    countByIntake.set(r.intakeId, (countByIntake.get(r.intakeId) ?? 0) + 1);
  }

  const sortedIntakes = [...intakes].sort((a, b) => b.startDate.localeCompare(a.startDate));

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-extrabold">Khóa học theo tháng / đợt</h1>
        <p className="mt-1 text-sm text-slate-600">
          Quản lý lịch mở khóa định kỳ theo từng tháng (ví dụ nhận hồ sơ từ ngày 01 đến ngày 15 mỗi tháng).
        </p>
        <FormMoKhoa />
        {sortedIntakes.length ? (
          <Table head={["Đợt / Tháng", "Hạng", "Ngày mở khóa", "Khung nhận hồ sơ", "Đã đăng ký", "Trạng thái", "Thao tác"]}>
            {sortedIntakes.map((it) => {
              const registered = countByIntake.get(it.id) ?? 0;
              return (
                <tr key={it.id} className={row}>
                  <td className="p-2 font-semibold">{monthLabel(it.startDate)}</td>
                  <td className="p-2">Hạng {it.licenseClassCode}</td>
                  <td className="p-2">{fmtDate(it.startDate)}</td>
                  <td className="p-2 text-sm text-slate-600">{monthWindow(it.startDate)}</td>
                  <td className="p-2 font-semibold">
                    {registered} / {it.capacity}
                  </td>
                  <td className="p-2">
                    <span
                      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        it.status === "OPEN"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {it.status === "OPEN" ? "Đang mở" : "Đã đóng"}
                    </span>
                  </td>
                  <td className="p-2">
                    <NutTrangThaiKhoa intake={it} />
                  </td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <p className="mt-6 text-sm text-slate-500">Chưa có đợt khóa học nào.</p>
        )}
      </section>

      <section>
        <h2 className="text-xl font-extrabold">Chương trình &amp; học phí theo hạng</h2>
        <p className="mt-1 text-sm text-slate-600">Dữ liệu hiển thị công khai. Sửa mức học phí tại mục Học phí → Đợt đóng theo gói.</p>
        {classes.map((c) => (
          <div key={c.code} className="mt-6">
            <h3 className="text-lg font-bold">Hạng {c.code}: {c.name}</h3>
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
          </div>
        ))}
      </section>
    </div>
  );
}
