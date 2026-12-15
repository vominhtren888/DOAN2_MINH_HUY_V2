import Link from "next/link";
import { gearbox } from "@/lib/api";
import {
  channelName,
  dateTime,
  type FeeSummary,
  installmentName,
  type Payment,
  type Receipt,
  statusColor,
  tenTrangThai,
  vnd,
} from "@/lib/payments";

export const goiCua = (course: FeeSummary["course"]) =>
  `Hạng ${course.licenseClassCode}, ${gearbox[course.transmission].toLowerCase()}`;

export function BannerChoKichHoat() {
  return (
    <p role="status" className="mt-4 rounded-md border-2 border-stop p-3 font-semibold">
      Tài khoản đang chờ kích hoạt. Vui lòng hoàn tất học phí Đợt 1 qua PayOS bên dưới hoặc đóng trực tiếp tại trung tâm để mở khóa toàn bộ chức năng học tập.
    </p>
  );
}

// Tổng học phí, đã đóng, còn nợ và từng đợt
export function TongQuanHocPhi({ fee }: { fee: FeeSummary }) {
  const stats = [
    ["Tổng học phí", vnd(fee.total), ""],
    ["Đã đóng", vnd(fee.paid), "text-go"],
    ["Còn phải đóng", vnd(fee.debt), fee.debt ? "text-stop" : "text-go"],
  ] as const;
  return (
    <>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        {stats.map(([label, value, color]) => (
          <div key={label} className="rounded-md border border-asphalt/20 p-3">
            <dt className="text-sm">{label}</dt>
            <dd className={`text-xl font-bold ${color}`}>{value}</dd>
          </div>
        ))}
      </dl>
      {fee.overpaid ? (
        <p className="mt-2 font-semibold text-stop">Đã đóng thừa {vnd(fee.overpaid)}, trung tâm sẽ liên hệ đối soát.</p>
      ) : null}
      <ul className="mt-3 space-y-1">
        {fee.items.map((i) => (
          <li key={i.installment}>
            Đợt {i.installment}: {vnd(i.amount)}
            {i.dueNote ? ` (${i.dueNote.toLowerCase()})` : ""}:{" "}
            <strong className={i.paid ? "text-go" : ""}>
              {i.paid ? "đã đóng" : i.paidAmount ? `đã đóng ${vnd(i.paidAmount)}, còn ${vnd(i.amount - i.paidAmount)}` : "chưa đóng"}
            </strong>
          </li>
        ))}
      </ul>
    </>
  );
}

export function BangGiaoDich({ payments, receiptHref }: { payments: Payment[]; receiptHref: (id: number) => string }) {
  if (!payments.length) return <p className="mt-3">Chưa có giao dịch nào.</p>;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b-2 border-navy">
            {["Mã giao dịch", "Khoản", "Số tiền", "Kênh", "Trạng thái", "Thời điểm", "Biên nhận"].map((h) => (
              <th key={h} scope="col" className="p-2">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p.id} className="border-b border-asphalt/20 align-top">
              <td className="p-2">{p.orderCode}</td>
              <td className="p-2">{installmentName(p.installment)}</td>
              <td className="p-2">{vnd(p.amount)}</td>
              <td className="p-2">{channelName[p.channel]}</td>
              <td className={`p-2 font-semibold ${statusColor[p.status]}`}>{tenTrangThai[p.status]}</td>
              <td className="p-2">{dateTime.format(new Date(p.paidAt ?? p.createdAt))}</td>
              <td className="p-2">
                {p.status === "PAID" ? (
                  <Link href={receiptHref(p.id)} className="font-semibold text-sign underline">Xem, in</Link>
                ) : (
                  "-"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function XemBienNhan({ receipt: r }: { receipt: Receipt }) {
  const rows = [
    ["Số biên nhận", r.number],
    ["Học viên", r.registration.fullName],
    ["Mã hồ sơ", r.registration.code],
    ["Gói học", goiCua(r.registration.course)],
    ["Khoản thu", installmentName(r.installment)],
    ["Số tiền", vnd(r.amount)],
    ["Hình thức", channelName[r.channel]],
    ["Mã giao dịch", String(r.orderCode)],
    ...(r.transactionRef ? [["Mã tham chiếu ngân hàng", r.transactionRef]] : []),
    ["Thời điểm thanh toán", r.paidAt ? dateTime.format(new Date(r.paidAt)) : "-"],
    ...(r.recordedBy ? [["Người thu", r.recordedBy.name]] : []),
  ];
  return (
    <article className="mx-auto mt-6 max-w-xl rounded-md border border-asphalt/30 p-6 print:border-0">
      <header className="text-center">
        {r.center.center_name ? <p className="font-bold">{r.center.center_name}</p> : null}
        {r.center.address ? <p className="text-sm">{r.center.address}</p> : null}
        {r.center.hotline ? <p className="text-sm">Hotline: {r.center.hotline}</p> : null}
        <h1 className="mt-4 text-2xl font-extrabold">Biên nhận thu học phí</h1>
      </header>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-semibold">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-sm">Biên nhận do hệ thống tạo từ giao dịch đã ghi nhận.</p>
    </article>
  );
}
