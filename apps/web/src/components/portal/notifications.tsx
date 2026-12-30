import { Suspense } from "react";
import Link from "next/link";
import { Bell, Inbox as InboxIcon } from "lucide-react";
import type { Inbox, DongDaGui } from "@/lib/cms";
import { dateTime } from "@/lib/payments";
import { type Role, tenVaiTro, type User } from "@/lib/roles";
import { layDuLieuXacThuc } from "@/lib/session";
import { DanhDauDaDoc, MucThongBaoBamDuoc, NoiDungThongBao } from "./notification-actions";

export const duongDanHopThu = (role: Role) =>
  role === "STUDENT" ? "/student/notifications" : role === "TEACHER" ? "/teacher/notifications" : "/admin/notifications";

const PANEL = 6;
const canOpenInbox = (role: Role) => role === "STUDENT" || role === "TEACHER" || role === "ADMIN";

async function BellCount({ role, light = false }: { role: Role; light?: boolean }) {
  // Lỗi tải không được làm hỏng cả trang
  const inbox = await layDuLieuXacThuc<Inbox>("notifications/me").catch(() => ({ unread: 0, rows: [] }) as Inbox);
  const count = inbox.unread;
  return (
    <details className="group relative">
      <summary
        aria-label={count ? `Thông báo, ${count} chưa đọc` : "Thông báo"}
        className={`relative inline-flex size-9 cursor-pointer list-none items-center justify-center rounded-lg border transition-colors [&::-webkit-details-marker]:hidden ${
          light
            ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            : "border-white/15 bg-white/5 text-white hover:bg-white/15"
        }`}
      >
        <Bell className="size-4" strokeWidth={2} aria-hidden="true" />
        {count ? (
          <span className="absolute -top-1.5 -right-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-4 text-white ring-2 ring-white">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </summary>
      <div className="absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3.5 text-slate-800 shadow-lg">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <p className="text-sm font-bold text-slate-900">Thông báo mới nhất</p>
          {count ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">{count} chưa đọc</span> : null}
        </div>
        {inbox.rows.length ? (
          <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto">
            {inbox.rows.slice(0, PANEL).map((r) => (
              <li key={r.notification.id}>
                <MucThongBaoBamDuoc
                  id={r.notification.id}
                  role={role}
                  title={r.notification.title}
                  body={r.notification.body}
                  isRead={Boolean(r.readAt)}
                  className={`rounded-lg border p-2.5 text-xs ${
                    r.readAt
                      ? "border-slate-100 bg-slate-50/50 hover:border-sky-200 hover:bg-sky-50/40"
                      : "border-sky-200 bg-sky-50/70 hover:border-sky-300 hover:bg-sky-100/60"
                  }`}
                >
                  <p className="font-semibold text-slate-900">{r.notification.title}</p>
                  <p className="mt-0.5 line-clamp-3 whitespace-pre-line text-slate-600">
                    <NoiDungThongBao body={r.notification.body} compact />
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">{dateTime.format(new Date(r.createdAt))}</p>
                </MucThongBaoBamDuoc>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-1 py-6 text-center text-slate-400">
            <InboxIcon className="size-6 opacity-60" aria-hidden="true" />
            <p className="text-xs">Chưa có thông báo nào.</p>
          </div>
        )}
        {count > 0 || canOpenInbox(role) ? (
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
            {count > 0 ? (
              <DanhDauDaDoc
                all
                className="cursor-pointer font-semibold text-sky-700 hover:underline disabled:opacity-50"
              />
            ) : (
              <span />
            )}
            {canOpenInbox(role) ? (
              <Link href={duongDanHopThu(role)} className="font-semibold text-sky-700 hover:underline">
                Xem tất cả →
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </details>
  );
}

// Khung thông báo trên Dashboard: mỗi dòng bấm được và nhảy thẳng tới chỗ vừa cập nhật
async function Notices({ title, limit, children }: { title: string; limit: number; children?: React.ReactNode }) {
  const [inbox, me] = await Promise.all([
    layDuLieuXacThuc<Inbox>("notifications/me").catch(() => null),
    layDuLieuXacThuc<User>("auth/me").catch(() => null),
  ]);
  const role: Role = me?.role ?? "STUDENT";
  const rows = inbox?.rows.slice(0, limit) ?? [];
  return (
    <section
      aria-labelledby="notice-box"
      className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="notice-box" className="flex items-center gap-2 text-base font-bold text-slate-900">
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <Bell className="size-4" aria-hidden="true" />
          </span>
          <span>{title}</span>
          {inbox?.unread ? (
            <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
              {inbox.unread} mới
            </span>
          ) : null}
        </h2>
        {inbox?.unread ? (
          <DanhDauDaDoc
            all
            className="cursor-pointer text-xs font-semibold text-sky-700 hover:underline disabled:opacity-50"
          />
        ) : null}
      </div>
      {children}
      {inbox === null ? (
        <p className="mt-3 text-sm text-slate-500">Không tải được thông báo.</p>
      ) : rows.length ? (
        <ul className="mt-3 space-y-2">
          {rows.map((r) => (
            <li key={r.notification.id}>
              <MucThongBaoBamDuoc
                id={r.notification.id}
                role={role}
                title={r.notification.title}
                body={r.notification.body}
                isRead={Boolean(r.readAt)}
                className={`rounded-lg border p-3 text-sm ${
                  r.readAt
                    ? "border-slate-200/80 bg-white hover:border-sky-300 hover:bg-sky-50/30"
                    : "border-amber-200 bg-white ring-1 ring-amber-200/60 hover:border-sky-300 hover:ring-sky-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-slate-900">{r.notification.title}</p>
                  {!r.readAt ? (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      Mới
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 whitespace-pre-line text-slate-600">
                  <NoiDungThongBao body={r.notification.body} />
                </p>
                <p className="mt-1 text-xs text-slate-400">{dateTime.format(new Date(r.createdAt))}</p>
              </MucThongBaoBamDuoc>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-dashed border-amber-200 bg-white/70 p-3 text-sm text-slate-500">
          <InboxIcon className="size-4 shrink-0 text-amber-500/70" aria-hidden="true" />
          <span>Chưa có thông báo nào.</span>
        </div>
      )}
    </section>
  );
}

export function KhungThongBao(props: { title?: string; limit?: number; children?: React.ReactNode }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-24 rounded-xl border border-amber-100 bg-amber-50/30" />}>
      <Notices title={props.title ?? "Thông báo và nhắc lịch mới nhất"} limit={props.limit ?? 5}>{props.children}</Notices>
    </Suspense>
  );
}

export function ChuongThongBao({ role, light = false }: { role: Role; light?: boolean }) {
  return (
    <Suspense fallback={null}>
      <BellCount role={role} light={light} />
    </Suspense>
  );
}

export function DanhSachHopThu({ inbox, role = "STUDENT" }: { inbox: Inbox; role?: Role }) {
  if (!inbox.rows.length) {
    return (
      <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
        <InboxIcon className="size-8 text-slate-300" aria-hidden="true" />
        <p className="text-sm font-medium">Chưa có thông báo nào.</p>
      </div>
    );
  }
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
        <span className="text-sm font-medium text-slate-700">{inbox.unread} thông báo chưa đọc.</span>
        {inbox.unread ? <DanhDauDaDoc all /> : null}
      </div>
      <ul className="mt-4 space-y-3">
        {inbox.rows.map((r) => (
          <li
            key={r.notification.id}
            className={`rounded-xl border bg-white p-4 shadow-sm transition-colors hover:border-sky-300 ${
              r.readAt ? "border-slate-200/80" : "border-sky-300 ring-1 ring-sky-100"
            }`}
          >
            <MucThongBaoBamDuoc
              id={r.notification.id}
              role={role}
              title={r.notification.title}
              body={r.notification.body}
              isRead={Boolean(r.readAt)}
            >
              <div className="flex flex-wrap items-center gap-2">
                {r.readAt ? null : (
                  <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-700">Mới</span>
                )}
                <p className="font-semibold text-slate-900">{r.notification.title}</p>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {dateTime.format(new Date(r.createdAt))}
                {r.notification.createdBy
                  ? ` · ${r.notification.createdBy.name} (${tenVaiTro[r.notification.createdBy.role]})`
                  : " · Hệ thống"}
              </p>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                <NoiDungThongBao body={r.notification.body} />
              </p>
            </MucThongBaoBamDuoc>
            {r.readAt ? null : <div className="mt-3 border-t border-slate-100 pt-2"><DanhDauDaDoc id={r.notification.id} /></div>}
          </li>
        ))}
      </ul>
    </>
  );
}

export function DanhSachDaGui({ rows }: { rows: DongDaGui[] }) {
  if (!rows.length) return <p className="mt-4 text-sm text-slate-500">Chưa gửi thông báo nào.</p>;
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <tr className="border-b border-slate-200">
            {["Tiêu đề", "Người gửi", "Thời điểm", "Đã đọc", "Email"].map((h) => (
              <th key={h} scope="col" className="px-4 py-3">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((n) => (
            <tr key={n.id} className="hover:bg-slate-50/70">
              <td className="px-4 py-3 font-semibold text-slate-900">{n.title}</td>
              <td className="px-4 py-3 text-slate-600">{n.createdBy?.name ?? "Hệ thống"}</td>
              <td className="px-4 py-3 text-slate-600">{dateTime.format(new Date(n.createdAt))}</td>
              <td className="px-4 py-3 text-slate-700">{n.read}/{n.recipients}</td>
              <td className="px-4 py-3 text-slate-600">
                {n.emailSent || n.emailFailed ? `${n.emailSent} đã gửi${n.emailFailed ? `, ${n.emailFailed} lỗi` : ""}` : "-"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
