import Link from "next/link";
import { NutDoiSoat, TuTaiLai } from "@/components/portal/payment-actions";
import { installmentName, type OrderStatus, tenTrangThai, vnd } from "@/lib/payments";
import { layDuLieuXacThuc } from "@/lib/session";

// Dùng cho Return URL và Cancel URL. Chỉ đọc trạng thái trong database qua API;
// tham số PayOS gắn vào URL (status, cancel...) không được tin, không xác nhận gì ở đây.
export async function KetQuaDonHang({ orderCode, cancelled }: { orderCode: string | undefined; cancelled: boolean }) {
  const code = Number(orderCode);
  const back = (
    <Link href="/student/payments" className="mt-6 inline-block font-semibold text-sign underline">
      Về trang học phí
    </Link>
  );
  if (!Number.isSafeInteger(code) || code <= 0)
    return (
      <>
        <h1 className="text-2xl font-extrabold">Kết quả thanh toán</h1>
        <p className="mt-4">Không đọc được mã giao dịch.</p>
        {back}
      </>
    );
  const order = await layDuLieuXacThuc<OrderStatus>(`payments/orders/${code}`);
  const message =
    order.status === "PAID"
      ? { text: "Trung tâm đã nhận được thanh toán.", color: "text-go" }
      : order.status === "PENDING"
        ? cancelled
          ? { text: "Bạn đã hủy hoặc chưa hoàn tất thanh toán. Nếu đã chuyển khoản, trạng thái sẽ tự cập nhật khi PayOS xác nhận.", color: "" }
          : { text: "Đang chờ PayOS xác nhận. Trang tự cập nhật, bạn không cần thanh toán lại.", color: "" }
        : { text: `Giao dịch ${tenTrangThai[order.status].toLowerCase()}. Bạn có thể tạo thanh toán mới ở trang học phí.`, color: "text-stop" };
  return (
    <>
      <h1 className="text-2xl font-extrabold">Kết quả thanh toán</h1>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt className="font-semibold">Mã giao dịch</dt>
        <dd>{order.orderCode}</dd>
        <dt className="font-semibold">Khoản</dt>
        <dd>{installmentName(order.installment)}</dd>
        <dt className="font-semibold">Số tiền</dt>
        <dd>{vnd(order.amount)}</dd>
        <dt className="font-semibold">Trạng thái</dt>
        <dd className="font-semibold">{tenTrangThai[order.status]}</dd>
      </dl>
      <p role="status" className={`mt-4 font-semibold ${message.color}`}>{message.text}</p>
      {order.status === "PENDING" ? (
        <>
          <NutDoiSoat orderCode={order.orderCode} tuDong={!cancelled} />
          {cancelled ? <TuTaiLai /> : null}
        </>
      ) : null}
      {back}
    </>
  );
}
