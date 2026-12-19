import Link from "next/link";
import { ThongBaoKeToan } from "@/components/portal/accountant-notices";
import { HanhDongPhi, FormPhi } from "@/components/portal/accountant";
import { HanhDongThuTien, NutHuyPhieuThu } from "@/components/portal/payment-actions";
import { goiCua, trangThaiTongThe } from "@/components/portal/payments";
import { gearbox } from "@/lib/api";
import {
  channelName,
  dateTime,
  type FeePlan,
  type FeeSummary,
  installmentName,
  type PaymentChannel,
  type PaymentStatus,
  type ReconcileRow,
  statusColor,
  tenTrangThai,
  vnd,
} from "@/lib/payments";
import { type PhiQuanTri, mauDenHan, mucDenHan, chuDenHan, day, tenLoaiPhi, type CanhBaoHocPhi } from "@/lib/groupa";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { FormHocPhi } from "./fee-plan-form";

type Search = Promise<Record<string, string | undefined>>;
const TABS = [
  ["debts", "Công nợ"],
  ["reconcile", "Đối soát giao dịch"],
  ["plans", "Đợt đóng theo gói"],
  ["fees", "Phí phát sinh"],
  ["alerts", "Cảnh báo công nợ đợt 2"],
] as const;
const field = "mt-1 w-full rounded-md border border-asphalt/30 bg-white px-3 py-2 font-normal";
const submit = "rounded-md bg-sign px-4 py-2 font-semibold text-white";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function Th({ children }: { children: React.ReactNode }) {
  return <th scope="col" className="p-2">{children}</th>;
}

export default async function TrangThanhToanQuanTri({ searchParams }: { searchParams: Search }) {
  const { role } = await yeuCauDangNhap("ADMIN", "ACCOUNTANT");
  const params = await searchParams;
  const tab = TABS.some(([key]) => key === params.tab) ? params.tab : "debts";
  return (
    <>
      <h1 className="text-2xl font-extrabold">Học phí và giao dịch</h1>
      <ThongBaoKeToan />
      <nav aria-label="Mục học phí" className="mt-4 flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={`/admin/payments?tab=${key}`}
            aria-current={tab === key ? "page" : undefined}
            className={`rounded-md border px-4 py-2 font-semibold ${tab === key ? "border-navy bg-navy text-white" : "border-asphalt/30"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {tab === "reconcile" ? <Reconcile params={params} /> : tab === "plans" ? <Plans canEdit={role === "ADMIN"} /> : tab === "fees" ? <Fees /> : tab === "alerts" ? <Alerts /> : <Debts params={params} />}
    </>
  );
}

async function Debts({ params }: { params: Record<string, string | undefined> }) {
  const all = await layDuLieuXacThuc<FeeSummary[]>("admin/payments/debts");
  const q = params.q?.trim().toLowerCase() ?? "";
  const rows = all.filter(
    (r) =>
      (params.only !== "debt" || r.debt > 0) &&
      (!q || [r.code, r.fullName, r.phone].some((v) => v.toLowerCase().includes(q))),
  );
  const debt = rows.reduce((sum, r) => sum + r.debt, 0);
  return (
    <section className="mt-6" aria-label="Công nợ">
      <form method="get" className="flex flex-wrap items-end gap-4">
        <input type="hidden" name="tab" value="debts" />
        <label className="block font-semibold">
          Tìm mã hồ sơ, tên, SĐT
          <input name="q" defaultValue={params.q ?? ""} className={field} />
        </label>
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" name="only" value="debt" defaultChecked={params.only === "debt"} className="size-5" />
          Chỉ hồ sơ còn nợ
        </label>
        <button type="submit" className={submit}>Lọc</button>
      </form>
      <p className="mt-4 font-semibold">
        {rows.length} hồ sơ, tổng còn phải thu {vnd(debt)}.
      </p>
      {rows.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                <Th>Hồ sơ</Th>
                <Th>Gói học</Th>
                <Th>Tổng học phí</Th>
                <Th>Đợt 1</Th>
                <Th>Đợt 2</Th>
                <Th>Còn nợ</Th>
                <Th>Trạng thái</Th>
                <Th>Giao dịch / Hóa đơn</Th>
                <Th>Thu tiền</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const overall = trangThaiTongThe(r);
                const dot1 = r.items.find((i) => i.installment === 1);
                const dot2 = r.items.find((i) => i.installment === 2);
                const latestOf = (inst: number) => {
                  const matched = r.payments.filter(
                    (p) => p.status === "PAID" && (p.installment === inst || p.installment === null),
                  );
                  return matched[matched.length - 1];
                };
                const pay1 = latestOf(1);
                const pay2 = latestOf(2);
                return (
                <tr key={r.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2">
                    <p className="font-semibold">{r.fullName}</p>
                    <p className="text-sm">{r.code}</p>
                  </td>
                  <td className="p-2">{goiCua(r.course)}</td>
                  <td className="p-2 font-semibold">{vnd(r.total)}</td>
                  <td className="p-2 text-sm">
                    {dot1 ? (
                      <>
                        <p className={dot1.paid ? "font-semibold text-go" : ""}>
                          {vnd(dot1.paidAmount)} / {vnd(dot1.amount)}
                        </p>
                        {pay1 ? (
                          <p className="text-xs text-asphalt/70">
                            {dateTime.format(new Date(pay1.paidAt ?? pay1.createdAt))} · {channelName[pay1.channel]}
                          </p>
                        ) : (
                          <p className="text-xs text-asphalt/60">Chưa đóng</p>
                        )}
                      </>
                    ) : "-"}
                  </td>
                  <td className="p-2 text-sm">
                    {dot2 ? (
                      <>
                        <p className={dot2.paid ? "font-semibold text-go" : ""}>
                          {vnd(dot2.paidAmount)} / {vnd(dot2.amount)}
                        </p>
                        {pay2 ? (
                          <p className="text-xs text-asphalt/70">
                            {dateTime.format(new Date(pay2.paidAt ?? pay2.createdAt))} · {channelName[pay2.channel]}
                          </p>
                        ) : (
                          <p className="text-xs text-asphalt/60">Chưa đóng</p>
                        )}
                      </>
                    ) : "-"}
                  </td>
                  <td className={`p-2 font-semibold ${r.debt ? "text-stop" : "text-go"}`}>
                    {vnd(r.debt)}
                    {r.overpaid ? <p className="text-sm text-stop">Thừa {vnd(r.overpaid)}</p> : null}
                  </td>
                  <td className="p-2">
                    <span className={`inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-bold ${overall.className}`}>
                      {overall.label}
                    </span>
                  </td>
                  <td className="p-2 text-sm">
                    {r.paid > 0 ? (
                      <p className="mb-1">
                        <a href={`/api/payments/invoice?registrationId=${r.id}`} className="font-semibold text-go underline">
                          Xuất hóa đơn PDF (tổng hợp)
                        </a>
                      </p>
                    ) : null}
                    {r.payments.length ? (
                      <ul className="space-y-1">
                        {r.payments.map((p) => (
                          <li key={p.id}>
                            {installmentName(p.installment)}, {channelName[p.channel]}:{" "}
                            <span className={statusColor[p.status]}>{tenTrangThai[p.status]}</span>
                            {p.status === "PAID" ? (
                              <>
                                {" "}
                                <Link href={`/admin/payments/receipts/${p.id}`} className="text-sign underline">xem</Link>
                                {" · "}
                                <a href={`/api/payments/invoice?paymentId=${p.id}`} className="font-semibold text-go underline">PDF</a>
                                {p.channel === "CASH" ? <NutHuyPhieuThu paymentId={p.id} /> : null}
                              </>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="p-2"><HanhDongThuTien fee={r} /></td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4">Không có hồ sơ nào.</p>
      )}
    </section>
  );
}

async function Reconcile({ params }: { params: Record<string, string | undefined> }) {
  const channel = params.channel && params.channel in channelName ? params.channel : "";
  const status = params.status && params.status in tenTrangThai ? params.status : "";
  const from = params.from && DAY.test(params.from) ? params.from : "";
  const to = params.to && DAY.test(params.to) ? params.to : "";
  const query = new URLSearchParams(Object.entries({ channel, status, from, to }).filter(([, v]) => v));
  const { rows, totals } = await layDuLieuXacThuc<{ rows: ReconcileRow[]; totals: { payos: number; cash: number } }>(
    `admin/payments?${query}`,
  );
  return (
    <section className="mt-6" aria-label="Đối soát">
      <form method="get" className="flex flex-wrap items-end gap-4">
        <input type="hidden" name="tab" value="reconcile" />
        <label className="block font-semibold">
          Kênh
          <select name="channel" defaultValue={channel} className={field}>
            <option value="">Tất cả</option>
            {(Object.keys(channelName) as PaymentChannel[]).map((c) => (
              <option key={c} value={c}>{channelName[c]}</option>
            ))}
          </select>
        </label>
        <label className="block font-semibold">
          Trạng thái
          <select name="status" defaultValue={status} className={field}>
            <option value="">Tất cả</option>
            {(Object.keys(tenTrangThai) as PaymentStatus[]).map((s) => (
              <option key={s} value={s}>{tenTrangThai[s]}</option>
            ))}
          </select>
        </label>
        <label className="block font-semibold">
          Từ ngày
          <input type="date" name="from" defaultValue={from} className={field} />
        </label>
        <label className="block font-semibold">
          Đến ngày
          <input type="date" name="to" defaultValue={to} className={field} />
        </label>
        <button type="submit" className={submit}>Lọc</button>
      </form>
      <p className="mt-4 font-semibold">
        Đã thu trong kết quả lọc: PayOS {vnd(totals.payos)}, tiền mặt {vnd(totals.cash)}. Lọc theo ngày tạo giao dịch.
      </p>
      <p className="text-sm">
        Webhook PayOS sai số tiền không đổi trạng thái giao dịch; xem nhật ký hệ thống để xử lý.
      </p>
      {rows.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                <Th>Mã giao dịch</Th>
                <Th>Hồ sơ</Th>
                <Th>Khoản</Th>
                <Th>Số tiền</Th>
                <Th>Kênh</Th>
                <Th>Trạng thái</Th>
                <Th>Tạo lúc</Th>
                <Th>Thanh toán lúc</Th>
                <Th>Tham chiếu / người thu</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2">
                    {p.orderCode}
                    {p.status === "PAID" ? (
                      <p className="flex flex-wrap gap-2 text-sm">
                        <Link href={`/admin/payments/receipts/${p.id}`} className="text-sign underline">Biên nhận</Link>
                        <a href={`/api/payments/invoice?paymentId=${p.id}`} className="font-semibold text-go underline">Xuất PDF</a>
                      </p>
                    ) : null}
                  </td>
                  <td className="p-2">{p.registration.fullName} ({p.registration.code})</td>
                  <td className="p-2">{installmentName(p.installment)}</td>
                  <td className="p-2">{vnd(p.amount)}</td>
                  <td className="p-2">{channelName[p.channel]}</td>
                  <td className={`p-2 font-semibold ${statusColor[p.status]}`}>{tenTrangThai[p.status]}</td>
                  <td className="p-2">{dateTime.format(new Date(p.createdAt))}</td>
                  <td className="p-2">{p.paidAt ? dateTime.format(new Date(p.paidAt)) : "-"}</td>
                  <td className="p-2 text-sm">{p.transactionRef ?? p.recordedBy?.name ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 500 ? <p className="mt-2 text-sm">Chỉ hiện 500 giao dịch mới nhất; hãy lọc theo ngày.</p> : null}
        </div>
      ) : (
        <p className="mt-4">Không có giao dịch nào.</p>
      )}
    </section>
  );
}

async function Plans({ canEdit }: { canEdit: boolean }) {
  const plans = await layDuLieuXacThuc<FeePlan[]>("admin/payments/fee-plans");
  return (
    <section className="mt-6" aria-label="Đợt đóng">
      <p>
        Đợt đóng theo bảng giá hiện hành. Hồ sơ đã đăng ký giữ mức học phí chốt lúc đăng ký.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b-2 border-navy">
              <Th>Gói học</Th>
              <Th>Học phí</Th>
              <Th>Các đợt</Th>
              {canEdit ? <Th>Thao tác</Th> : null}
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="border-b border-asphalt/20 align-top">
                <td className="p-2 font-semibold">Hạng {p.licenseClassCode}, {gearbox[p.transmission].toLowerCase()}</td>
                <td className="p-2">{vnd(p.tuition)}</td>
                <td className="p-2">
                  <ul>
                    {p.installments.map((i) => (
                      <li key={i.order}>Đợt {i.order}: {vnd(i.amount)} ({i.dueNote.toLowerCase()})</li>
                    ))}
                  </ul>
                </td>
                {canEdit ? <td className="p-2"><FormHocPhi plan={p} /></td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

async function Fees() {
  const fees = await layDuLieuXacThuc<PhiQuanTri[]>("admin/fees");
  const unpaid = fees.filter((f) => f.status === "UNPAID").reduce((sum, f) => sum + f.amount, 0);
  return (
    <section className="mt-6" aria-label="Phí phát sinh">
      <p>Sa hình thêm (tạo tự động khi Admin duyệt đơn tập thêm), lệ phí thi lại, khám sức khỏe. Thu bằng tiền mặt tại trung tâm.</p>
      <FormPhi />
      <p className="mt-4 font-semibold">{fees.length} khoản, chưa thu {vnd(unpaid)}.</p>
      {fees.length ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy"><Th>Hồ sơ</Th><Th>Loại</Th><Th>Số tiền</Th><Th>Trạng thái</Th><Th>Thao tác</Th></tr>
            </thead>
            <tbody>
              {fees.map((f) => (
                <tr key={f.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2"><p className="font-semibold">{f.registration.fullName}</p><p className="text-sm">{f.registration.code} (id {f.registration.id})</p></td>
                  <td className="p-2">{tenLoaiPhi[f.type]}{f.description ? <p className="text-sm">{f.description}</p> : null}</td>
                  <td className="p-2">{vnd(f.amount)}</td>
                  <td className={`p-2 font-semibold ${f.status === "PAID" ? "text-go" : f.status === "CANCELLED" ? "text-stop" : ""}`}>
                    {f.status === "PAID" ? `Đã thu${f.paidAt ? ` ${dateTime.format(new Date(f.paidAt))}` : ""}` : f.status === "CANCELLED" ? "Đã hủy" : "Chưa thu"}
                  </td>
                  <td className="p-2">{f.status === "UNPAID" ? <HanhDongPhi id={f.id} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-2">Chưa có khoản phí phát sinh.</p>
      )}
    </section>
  );
}

const groups = [
  ["over", "Quá hạn"],
  ["d3", "Còn từ 3 ngày trở xuống"],
  ["d10", "Còn từ 4 đến 10 ngày"],
] as const;

async function Alerts() {
  const alerts = await layDuLieuXacThuc<CanhBaoHocPhi[]>("admin/reminders/tuition-alerts");
  return (
    <section className="mt-6" aria-label="Cảnh báo công nợ đợt 2">
      <p>Hồ sơ chưa đóng 50% học phí đợt 2. Hệ thống nhắc học viên ở mốc 10 ngày và 3 ngày trước hạn.</p>
      <div className="mt-4 space-y-6">
        {groups.map(([level, label]) => {
          const rows = alerts.filter((a) => mucDenHan(a.daysLeft) === level);
          return (
            <div key={level}>
              <h2 className="text-xl font-bold">{label} ({rows.length})</h2>
              {rows.length ? (
                <ul className="mt-2 space-y-2">
                  {rows.map((a) => (
                    <li key={a.id} className={`rounded-md border-l-8 p-3 ${mauDenHan[level]}`}>
                      <p className="font-semibold">{a.fullName} ({a.code}), {a.phone}</p>
                      <p>Đợt 2: {vnd(a.amount)}, hạn {day(a.dueDate)}: <strong>{chuDenHan(a.daysLeft)}</strong></p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1">Không có hồ sơ.</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
