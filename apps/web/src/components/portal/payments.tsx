import { AlertTriangle, CheckCircle2, FileText } from "lucide-react";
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

export function trangThaiTongThe(fee: FeeSummary): { label: string; className: string } {
  if (fee.total > 0 && fee.paid >= fee.total) return { label: "Hoàn thành học phí", className: "bg-go/15 text-go border-go/40" };
  if (fee.activated) return { label: "Đã đóng Đợt 1", className: "bg-sign/15 text-sign border-sign/40" };
  if (fee.paid > 0) return { label: "Đang đóng Đợt 1", className: "bg-marking/20 text-asphalt border-marking" };
  return { label: "Chưa đóng", className: "bg-stop/10 text-stop border-stop/40" };
}

export function BannerChoKichHoat() {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm font-semibold text-red-900 shadow-sm"
    >
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-red-600" aria-hidden="true" />
      <p>
        Tài khoản đang chờ kích hoạt. Vui lòng hoàn tất học phí Đợt 1 qua PayOS bên dưới hoặc đóng trực tiếp tại trung tâm
        để mở khóa toàn bộ chức năng học tập.
      </p>
    </div>
  );
}

// Tổng học phí, đã đóng, còn nợ và từng đợt
export function TongQuanHocPhi({ fee }: { fee: FeeSummary }) {
  const overall = trangThaiTongThe(fee);
  const stats = [
    ["Tổng học phí", vnd(fee.total), ""],
    ["Đã đóng", vnd(fee.paid), "text-go"],
    ["Còn phải đóng", vnd(fee.debt), fee.debt ? "text-stop" : "text-go"],
  ] as const;
  return (
    <>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-block rounded-full border px-3 py-1 text-sm font-bold ${overall.className}`}>
          {overall.label}
        </span>
        {fee.paid > 0 ? (
          <a
            href={`/api/payments/invoice?registrationId=${fee.id}`}
            className="inline-flex min-h-9 items-center rounded-md border border-sign bg-sign/10 px-3 py-1.5 text-sm font-semibold text-sign hover:bg-sign/20"
          >
            Xuất hóa đơn PDF (tổng hợp)
          </a>
        ) : null}
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        {stats.map(([label, value, color]) => (
          <div key={label} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className={`mt-1 text-xl font-extrabold ${color || "text-slate-900"}`}>{value}</dd>
          </div>
        ))}
      </dl>
      {fee.overpaid ? (
        <p className="mt-2 text-sm font-semibold text-stop">Đã đóng thừa {vnd(fee.overpaid)}, trung tâm sẽ liên hệ đối soát.</p>
      ) : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {fee.items.map((i) => {
          const matching = fee.payments.filter(
            (p) => p.status === "PAID" && (p.installment === i.installment || p.installment === null),
          );
          const latest = matching[matching.length - 1];
          return (
            <div
              key={i.installment}
              className={`rounded-xl border p-4 ${
                i.paid ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">Đợt {i.installment}</p>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                    i.paid
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                      : i.paidAmount
                        ? "bg-amber-50 text-amber-700 ring-amber-200"
                        : "bg-slate-100 text-slate-600 ring-slate-200"
                  }`}
                >
                  {i.paid ? <CheckCircle2 className="size-3" aria-hidden="true" /> : null}
                  {i.paid ? "Đã đóng" : i.paidAmount ? "Đóng một phần" : "Chưa đóng"}
                </span>
              </div>
              <p className="mt-2 text-xl font-extrabold text-slate-900">{vnd(i.amount)}</p>
              {i.dueNote ? <p className="mt-0.5 text-xs text-slate-500">{i.dueNote}</p> : null}
              <p className="mt-2 text-xs text-slate-600">
                {i.paid && latest
                  ? `${dateTime.format(new Date(latest.paidAt ?? latest.createdAt))} · ${channelName[latest.channel]}`
                  : i.paidAmount
                    ? `Đã đóng ${vnd(i.paidAmount)}, còn ${vnd(i.amount - i.paidAmount)}`
                    : "Chưa ghi nhận thanh toán"}
              </p>
              {i.paid && latest ? (
                <a
                  href={`/api/payments/invoice?paymentId=${latest.id}`}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                >
                  <FileText className="size-3.5" aria-hidden="true" />
                  Xuất hóa đơn PDF
                </a>
              ) : null}
            </div>
          );
        })}
      </div>
    </>
  );
}

export function BangGiaoDich({ payments, receiptHref }: { payments: Payment[]; receiptHref: (id: number) => string }) {
  if (!payments.length) return <p className="mt-3">Chưa có giao dịch nào.</p>;
  return (
    <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <tr className="border-b border-slate-200">
            {["Mã giao dịch", "Khoản", "Số tiền", "Kênh", "Trạng thái", "Thời điểm", "Biên nhận"].map((h) => (
              <th key={h} scope="col" className="px-4 py-3">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {payments.map((p) => (
            <tr key={p.id} className="align-top hover:bg-slate-50/70">
              <td className="px-4 py-3 font-medium text-slate-800">{p.orderCode}</td>
              <td className="px-4 py-3">{installmentName(p.installment)}</td>
              <td className="px-4 py-3 font-semibold">{vnd(p.amount)}</td>
              <td className="px-4 py-3 text-slate-600">{channelName[p.channel]}</td>
              <td className={`px-4 py-3 font-semibold ${statusColor[p.status]}`}>{tenTrangThai[p.status]}</td>
              <td className="px-4 py-3 text-slate-600">{dateTime.format(new Date(p.paidAt ?? p.createdAt))}</td>
              <td className="px-4 py-3">
                {p.status === "PAID" ? (
                  <div className="flex flex-wrap gap-3">
                    <Link href={receiptHref(p.id)} className="font-semibold text-sign underline">Xem, in</Link>
                    <a
                      href={`/api/payments/invoice?paymentId=${p.id}`}
                      className="font-semibold text-go underline"
                    >
                      Xuất hóa đơn PDF
                    </a>
                  </div>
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
