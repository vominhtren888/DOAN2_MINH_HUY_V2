import { KhungThongBao } from "@/components/portal/notifications";
import { NutChayNgay } from "@/components/portal/accountant";
import { dateTime, type ReconcileRow, vnd } from "@/lib/payments";
import { type CanhBaoHocPhi } from "@/lib/groupa";
import { layDuLieuXacThuc } from "@/lib/session";
import Link from "next/link";

// Hộp thông báo nổi bật của Kế toán: nhắc hạn đợt 2, giao dịch PayOS mới (phí phát sinh nằm trong thông báo hệ thống)
export async function ThongBaoKeToan() {
  const [alerts, paid] = await Promise.all([
    layDuLieuXacThuc<CanhBaoHocPhi[]>("admin/reminders/tuition-alerts").catch(() => []),
    layDuLieuXacThuc<{ rows: ReconcileRow[] }>("admin/payments?channel=PAYOS&status=PAID").then((r) => r.rows.slice(0, 3)).catch(() => []),
  ]);
  const urgent = alerts.filter((a) => a.daysLeft <= 3).length;
  return (
    <KhungThongBao title="Nhắc nhở học phí và giao dịch">
      <p className={`mt-2 font-semibold ${urgent ? "text-stop" : ""}`}>
        Đợt 2 chưa đóng: {alerts.length} hồ sơ trong 10 ngày tới hoặc quá hạn, trong đó {urgent} hồ sơ còn từ 3 ngày trở xuống hoặc quá hạn.{" "}
        <Link href="/admin/payments?tab=alerts" className="text-sign underline">Xem bảng cảnh báo</Link>
      </p>
      {paid.length ? (
        <ul className="mt-2 space-y-1">
          {paid.map((p) => (
            <li key={p.id} className="rounded-md border-l-4 border-go bg-mist p-2">
              PayOS mới: {p.registration.fullName} ({p.registration.code}) {vnd(p.amount)}{p.paidAt ? `, ${dateTime.format(new Date(p.paidAt))}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      <NutChayNgay />
    </KhungThongBao>
  );
}
