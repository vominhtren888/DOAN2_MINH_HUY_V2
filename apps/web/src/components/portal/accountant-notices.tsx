import { KhungThongBao } from "@/components/portal/notifications";
import { dateTime, type ReconcileRow, vnd } from "@/lib/payments";
import { layDuLieuXacThuc } from "@/lib/session";

// Hộp thông báo nổi bật của Quản trị: giao dịch PayOS mới và thông báo hệ thống (đăng ký lịch dạy, yêu cầu...)
export async function ThongBaoKeToan() {
  const paid = await layDuLieuXacThuc<{ rows: ReconcileRow[] }>("admin/payments?channel=PAYOS&status=PAID")
    .then((r) => r.rows.slice(0, 3))
    .catch(() => []);
  return (
    <KhungThongBao title="Thông báo & Giao dịch mới">
      {paid.length ? (
        <ul className="mt-2 space-y-1">
          {paid.map((p) => (
            <li key={p.id} className="rounded-md border-l-4 border-go bg-mist p-2">
              PayOS mới: {p.registration.fullName} ({p.registration.code}) {vnd(p.amount)}
              {p.paidAt ? `, ${dateTime.format(new Date(p.paidAt))}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
    </KhungThongBao>
  );
}
