import { Suspense } from "react";
import Link from "next/link";
import type { Inbox, DongDaGui } from "@/lib/cms";
import { dateTime } from "@/lib/payments";
import { type Role, tenVaiTro } from "@/lib/roles";
import { layDuLieuXacThuc } from "@/lib/session";
import { DanhDauDaDoc } from "./notification-actions";

export const duongDanHopThu = (role: Role) =>
  role === "STUDENT" ? "/student/notifications" : role === "TEACHER" ? "/teacher/notifications" : "/admin/notifications";

const PANEL = 5;
const canOpenInbox = (role: Role) => role === "STUDENT" || role === "TEACHER" || role === "ADMIN";

async function BellCount({ role }: { role: Role }) {
  // Lỗi tải không được làm hỏng cả trang
  const inbox = await layDuLieuXacThuc<Inbox>("notifications/me").catch(() => ({ unread: 0, rows: [] }) as Inbox);
  const count = inbox.unread;
  return (
    <details className="group relative">
      <summary
        aria-label={count ? `Thông báo, ${count} chưa đọc` : "Thông báo"}
        className="relative inline-flex size-10 cursor-pointer list-none items-center justify-center rounded-md hover:bg-white/10 [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
        {count ? (
          <span className="absolute -top-1 -right-1 min-w-5 rounded-full bg-stop px-1 text-center text-xs font-bold text-white">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-80 md:fixed md:left-[17rem] md:right-auto md:top-4 max-w-[calc(100vw-2rem)] rounded-md border-2 border-marking bg-mist p-3 text-asphalt shadow-lg">
        <p className="font-bold">Thông báo mới nhất</p>
        {inbox.rows.length ? (
          <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto">
            {inbox.rows.slice(0, PANEL).map((r) => (
              <li key={r.notification.id} className={`rounded-md border p-2 text-sm ${r.readAt ? "border-asphalt/20 bg-white" : "border-sign bg-white"}`}>
                <p className="font-semibold">{r.notification.title}</p>
                <p className="line-clamp-2">{r.notification.body}</p>
                <p className="text-xs">{dateTime.format(new Date(r.createdAt))}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm">Chưa có thông báo nào.</p>
        )}
        {canOpenInbox(role) ? (
          <p className="mt-2 text-sm"><Link href={duongDanHopThu(role)} className="font-semibold text-sign underline">Xem tất cả</Link></p>
        ) : null}
      </div>
    </details>
  );
}

// Khung nổi bật đầu trang tổng quan: nhắc lịch, nhắc học phí, phản hồi yêu cầu; children là phần thêm theo vai trò
async function Notices({ title, limit, children }: { title: string; limit: number; children?: React.ReactNode }) {
  const inbox = await layDuLieuXacThuc<Inbox>("notifications/me").catch(() => null);
  const rows = inbox?.rows.slice(0, limit) ?? [];
  return (
    <section aria-labelledby="notice-box" className="mt-4 rounded-lg border-2 border-marking bg-white p-4">
      <h2 id="notice-box" className="text-xl font-bold">
        {title}
        {inbox?.unread ? <span className="ml-2 rounded-full bg-stop px-2 py-0.5 text-sm font-bold text-white">{inbox.unread} mới</span> : null}
      </h2>
      {children}
      {inbox === null ? (
        <p className="mt-2">Không tải được thông báo.</p>
      ) : rows.length ? (
        <ul className="mt-2 space-y-2">
          {rows.map((r) => (
            <li key={r.notification.id} className={`rounded-md border-l-4 p-2 ${r.readAt ? "border-asphalt/20" : "border-stop bg-mist"}`}>
              <p className="font-semibold">{r.notification.title}</p>
              <p>{r.notification.body}</p>
              <p className="text-sm">{dateTime.format(new Date(r.createdAt))}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2">Chưa có thông báo nào.</p>
      )}
    </section>
  );
}

export function KhungThongBao(props: { title?: string; limit?: number; children?: React.ReactNode }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="mt-4" />}>
      <Notices title={props.title ?? "Thông báo và nhắc lịch mới nhất"} limit={props.limit ?? 5}>{props.children}</Notices>
    </Suspense>
  );
}

export function ChuongThongBao({ role }: { role: Role }) {
  return (
    <Suspense fallback={null}>
      <BellCount role={role} />
    </Suspense>
  );
}

export function DanhSachHopThu({ inbox }: { inbox: Inbox }) {
  if (!inbox.rows.length) return <p className="mt-4">Chưa có thông báo nào.</p>;
  return (
    <>
      <p className="mt-4 flex flex-wrap items-center gap-4">
        <span>{inbox.unread} thông báo chưa đọc.</span>
        {inbox.unread ? <DanhDauDaDoc all /> : null}
      </p>
      <ul className="mt-4 space-y-3">
        {inbox.rows.map((r) => (
          <li
            key={r.notification.id}
            className={`rounded-md border p-4 ${r.readAt ? "border-asphalt/20 bg-white" : "border-sign bg-white"}`}
          >
            <p className="font-semibold">
              {r.readAt ? null : <span className="mr-2 text-sm text-sign">Mới</span>}
              {r.notification.title}
            </p>
            <p className="text-sm">
              {dateTime.format(new Date(r.createdAt))}
              {r.notification.createdBy
                ? `, ${r.notification.createdBy.name} (${tenVaiTro[r.notification.createdBy.role]})`
                : ", hệ thống"}
            </p>
            <p className="mt-2 whitespace-pre-line">{r.notification.body}</p>
            {r.readAt ? null : <div className="mt-2"><DanhDauDaDoc id={r.notification.id} /></div>}
          </li>
        ))}
      </ul>
    </>
  );
}

export function DanhSachDaGui({ rows }: { rows: DongDaGui[] }) {
  if (!rows.length) return <p className="mt-4">Chưa gửi thông báo nào.</p>;
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b-2 border-navy">
            {["Tiêu đề", "Người gửi", "Thời điểm", "Đã đọc", "Email"].map((h) => (
              <th key={h} scope="col" className="p-2">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((n) => (
            <tr key={n.id} className="border-b border-asphalt/20">
              <td className="p-2 font-semibold">{n.title}</td>
              <td className="p-2">{n.createdBy?.name ?? "Hệ thống"}</td>
              <td className="p-2">{dateTime.format(new Date(n.createdAt))}</td>
              <td className="p-2">{n.read}/{n.recipients}</td>
              <td className="p-2">
                {n.emailSent || n.emailFailed ? `${n.emailSent} đã gửi${n.emailFailed ? `, ${n.emailFailed} lỗi` : ""}` : "-"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
