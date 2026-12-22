import Link from "next/link";
import { type Course, courseName, dateTime, type Status, tenTrangThai } from "@/lib/admissions";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { denHanGoiLai, tenNguonKhach, type NguonKhach, when } from "@/lib/groupa";
import { NutDaXuLy } from "./actions";

type List = {
  items: { id: number; code: string; fullName: string; phone: string; status: Status; createdAt: string; course: Course; leadSource: NguonKhach | null; nextCallbackAt: string | null }[];
  counts: Partial<Record<Status, number>>;
};
type Consultation = {
  id: number;
  fullName: string;
  phone: string;
  licenseClassCode: string | null;
  message: string | null;
  handled: boolean;
  createdAt: string;
};

const chip = "rounded-full border border-sign px-3 py-1 text-sm aria-[current=page]:bg-sign aria-[current=page]:text-white";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; source?: string; callback?: string }> }) {
  const { status, source, callback } = await searchParams;
  const src = source && source in tenNguonKhach ? (source as NguonKhach) : undefined;
  const today = callback === "today";
  // Giá trị lạ trên URL thì coi như không lọc
  const filter = status && status in tenTrangThai ? (status as Status) : undefined;
  const regPath = `admissions/registrations?${new URLSearchParams({ ...(filter ? { status: filter } : {}), ...(src ? { leadSource: src } : {}), ...(today ? { callbackDue: "true" } : {}) })}`;
  taiTruoc(regPath, "admissions/consultations");
  await yeuCauDangNhap("ADMIN", "CONSULTANT");
  const [{ items, counts }, consultations] = await Promise.all([
    layDuLieuXacThuc<List>(regPath),
    layDuLieuXacThuc<Consultation[]>("admissions/consultations"),
  ]);
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Hồ sơ đăng ký</h1>
      <nav aria-label="Lọc theo trạng thái" className="mt-4 flex flex-wrap gap-2">
        <Link href="/admin/registrations" aria-current={filter ? undefined : "page"} className={chip}>
          Tất cả ({total})
        </Link>
        {Object.entries(tenTrangThai).map(([value, label]) => (
          <Link
            key={value}
            href={`/admin/registrations?status=${value}`}
            aria-current={filter === value ? "page" : undefined}
            className={chip}
          >
            {label} ({counts[value as Status] ?? 0})
          </Link>
        ))}
      </nav>
      <form method="get" className="mt-4 flex flex-wrap items-end gap-4">
        {filter ? <input type="hidden" name="status" value={filter} /> : null}
        <label className="block font-semibold">
          Nguồn khách
          <select name="source" defaultValue={src ?? ""} className="mt-1 rounded-md border border-asphalt/30 bg-white px-3 py-2 font-normal">
            <option value="">Tất cả</option>
            {(Object.keys(tenNguonKhach) as NguonKhach[]).map((k) => <option key={k} value={k}>{tenNguonKhach[k]}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" name="callback" value="today" defaultChecked={today} className="size-5" />
          Chỉ khách cần gọi hôm nay
        </label>
        <button type="submit" className="rounded-md bg-sign px-4 py-2 font-semibold text-white">Lọc</button>
      </form>
      {items.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Mã", "Họ tên", "Điện thoại", "Khóa", "Trạng thái", "Nguồn khách", "Lịch hẹn gọi lại", "Gửi lúc"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} className="border-b border-asphalt/20">
                  <td className="p-2">
                    <Link href={`/admin/registrations/${r.id}`} className="font-semibold text-sign underline">{r.code}</Link>
                  </td>
                  <td className="p-2">{r.fullName}</td>
                  <td className="p-2">{r.phone}</td>
                  <td className="p-2">{courseName(r.course)}</td>
                  <td className="p-2">{tenTrangThai[r.status]}</td>
                  <td className="p-2">{r.leadSource ? tenNguonKhach[r.leadSource] : "-"}</td>
                  <td className="p-2">
                    {r.nextCallbackAt ? (
                      denHanGoiLai(r.nextCallbackAt) ? (
                        <span className="rounded-md bg-marking px-2 py-1 font-bold text-navy">Gọi hôm nay: {when(r.nextCallbackAt)}</span>
                      ) : (
                        when(r.nextCallbackAt)
                      )
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="p-2">{dateTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4">Không có hồ sơ nào ở mục này.</p>
      )}

      <h2 className="mt-10 text-xl font-extrabold">Yêu cầu tư vấn</h2>
      {consultations.length ? (
        <ul className="mt-3 divide-y divide-asphalt/20">
          {consultations.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div>
                <p className="font-semibold">
                  {c.fullName}, {c.phone}
                  {c.licenseClassCode ? `, hạng ${c.licenseClassCode}` : ""}
                </p>
                {c.message ? <p className="whitespace-pre-line">{c.message}</p> : null}
                <p className="text-sm">{dateTime(c.createdAt)}</p>
              </div>
              <NutDaXuLy id={c.id} handled={c.handled} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3">Chưa có yêu cầu tư vấn.</p>
      )}
    </>
  );
}
