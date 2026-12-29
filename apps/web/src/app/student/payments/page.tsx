import { NutDoiSoat, NutThanhToan } from "@/components/portal/payment-actions";
import { BannerChoKichHoat, TongQuanHocPhi, goiCua, BangGiaoDich } from "@/components/portal/payments";
import type { FeeSummary } from "@/lib/payments";
import { layDuLieuXacThuc } from "@/lib/session";

export default async function TrangThanhToanHocVien() {
  const fees = await layDuLieuXacThuc<FeeSummary[]>("payments/me");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Học phí</h1>
        <p className="mt-1 text-sm text-slate-500">
          Theo quy định trung tâm, học viên đóng toàn bộ học phí một lần (2.000đ — mức demo) qua VietQR PayOS hoặc tại trung tâm để kích hoạt học tập và tải hóa đơn PDF.
        </p>
      </div>
      {fees.some((f) => !f.activated) ? <BannerChoKichHoat /> : null}
      {fees.length ? (
        fees.map((fee) => (
          <section
            key={fee.id}
            className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
            aria-labelledby={`fee-${fee.id}`}
          >
            <h2 id={`fee-${fee.id}`} className="border-b border-slate-100 pb-3 text-lg font-bold text-slate-900">
              {goiCua(fee.course)} <span className="font-medium text-slate-500">(hồ sơ {fee.code})</span>
            </h2>
            <TongQuanHocPhi fee={fee} />
            {fee.status === "CANCELLED" || fee.status === "REJECTED" ? (
              <p className="mt-4 text-sm text-slate-500">Hồ sơ đã hủy, không thanh toán online được. Liên hệ trung tâm nếu cần.</p>
            ) : (
              <NutThanhToan fee={fee} />
            )}
            {(() => {
              const dangCho = fee.payments.find((p) => p.channel === "PAYOS" && p.status === "PENDING");
              return dangCho ? <NutDoiSoat orderCode={dangCho.orderCode} tuDong /> : null;
            })()}
            <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-500">Giao dịch và biên nhận</h3>
            <BangGiaoDich payments={fee.payments} receiptHref={(id) => `/student/payments/receipts/${id}`} />
          </section>
        ))
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Chưa có hồ sơ học phí nào.
        </p>
      )}
    </div>
  );
}
