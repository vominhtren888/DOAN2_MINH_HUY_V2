import Link from "next/link";
import { dateTime } from "@/lib/payments";
import { type Role, tenVaiTro } from "@/lib/roles";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";

type Log = {
  id: number;
  action: string;
  entity: string;
  entityId: string;
  before: unknown;
  after: unknown;
  ip: string | null;
  createdAt: string;
  actor: { name: string; email: string; role: Role } | null;
};
type Page = { rows: Log[]; total: number; page: number; pageSize: number };
type Filters = { actions: string[]; users: { id: number; name: string; role: Role }[] };

const field = "mt-1 w-full rounded-md border border-asphalt/30 bg-white px-3 py-2 font-normal";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function TrangNhatKy({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  taiTruoc("admin/audit-logs/filters");
  await yeuCauDangNhap("ADMIN");
  const p = await searchParams;
  const filters = await layDuLieuXacThuc<Filters>("admin/audit-logs/filters");
  // Chỉ chuyển giá trị hợp lệ sang API
  const query = {
    actorId: filters.users.some((u) => String(u.id) === p.actorId) ? p.actorId : "",
    action: p.action && filters.actions.includes(p.action) ? p.action : "",
    from: p.from && DAY.test(p.from) ? p.from : "",
    to: p.to && DAY.test(p.to) ? p.to : "",
  };
  const page = Math.max(1, Number(p.page) || 1);
  const params = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1]));
  const data = await layDuLieuXacThuc<Page>(`admin/audit-logs?${params}&page=${page}`);
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const link = (n: number) => `/admin/audit-logs?${new URLSearchParams({ ...Object.fromEntries(params), page: String(n) })}`;
  return (
    <>
      <h1 className="text-2xl font-extrabold">Nhật ký thao tác</h1>
      <p className="mt-2 text-sm">Nhật ký chỉ ghi thêm, không sửa hay xóa được.</p>
      <form method="get" className="mt-4 flex flex-wrap items-end gap-4">
        <label className="block font-semibold">
          Người thực hiện
          <select name="actorId" defaultValue={query.actorId} className={field}>
            <option value="">Tất cả</option>
            {filters.users.map((u) => (
              <option key={u.id} value={u.id}>{u.name} ({tenVaiTro[u.role]})</option>
            ))}
          </select>
        </label>
        <label className="block font-semibold">
          Hành động
          <select name="action" defaultValue={query.action} className={field}>
            <option value="">Tất cả</option>
            {filters.actions.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </label>
        <label className="block font-semibold">
          Từ ngày
          <input type="date" name="from" defaultValue={query.from} className={field} />
        </label>
        <label className="block font-semibold">
          Đến ngày
          <input type="date" name="to" defaultValue={query.to} className={field} />
        </label>
        <button type="submit" className="rounded-md bg-sign px-4 py-2 font-semibold text-white">Lọc</button>
      </form>
      <p className="mt-4">{data.total} dòng, trang {data.page}/{pages}.</p>
      {data.rows.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Thời điểm", "Người thực hiện", "Hành động", "Đối tượng", "Chi tiết", "IP"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((l) => (
                <tr key={l.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2 whitespace-nowrap">{dateTime.format(new Date(l.createdAt))}</td>
                  <td className="p-2">{l.actor ? `${l.actor.name} (${tenVaiTro[l.actor.role]})` : "Hệ thống"}</td>
                  <td className="p-2 font-mono">{l.action}</td>
                  <td className="p-2">{l.entity} #{l.entityId}</td>
                  <td className="p-2">
                    {l.before || l.after ? (
                      <details>
                        <summary className="cursor-pointer text-sign">Xem</summary>
                        <pre className="mt-1 max-w-md overflow-x-auto whitespace-pre-wrap break-all rounded bg-mist p-2 text-xs">
                          {JSON.stringify({ before: l.before ?? undefined, after: l.after ?? undefined }, null, 2)}
                        </pre>
                      </details>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="p-2">{l.ip ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4">Không có dòng nào.</p>
      )}
      <nav aria-label="Phân trang" className="mt-4 flex gap-4">
        {page > 1 ? <Link href={link(page - 1)} className="font-semibold text-sign underline">Trang trước</Link> : null}
        {page < pages ? <Link href={link(page + 1)} className="font-semibold text-sign underline">Trang sau</Link> : null}
      </nav>
    </>
  );
}
