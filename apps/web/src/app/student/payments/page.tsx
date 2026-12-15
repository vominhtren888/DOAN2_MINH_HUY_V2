import { NutDoiSoat, NutThanhToan } from "@/components/portal/payment-actions";
import { BannerChoKichHoat, TongQuanHocPhi, goiCua, BangGiaoDich } from "@/components/portal/payments";
import type { FeeSummary } from "@/lib/payments";
import { layDuLieuXacThuc } from "@/lib/session";

export default async function TrangThanhToanHocVien() {
  const fees = await layDuLieuXacThuc<FeeSummary[]>("payments/me");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Học phí</h1>
      {fees.some((f) => !f.activated) ? <BannerChoKichHoat /> : null}
      {fees.length ? (
        fees.map((fee) => (
          <section key={fee.id} className="mt-6" aria-labelledby={`fee-${fee.id}`}>
            <h2 id={`fee-${fee.id}`} className="text-xl font-bold">
              {goiCua(fee.course)} (hồ sơ {fee.code})
            </h2>
            <TongQuanHocPhi fee={fee} />
            {fee.status === "CANCELLED" || fee.status === "REJECTED" ? (
              <p className="mt-4">Hồ sơ đã hủy, không thanh toán online được. Liên hệ trung tâm nếu cần.</p>
            ) : (
              <NutThanhToan fee={fee} />
            )}
            {(() => {
              const dangCho = fee.payments.find((p) => p.channel === "PAYOS" && p.status === "PENDING");
              return dangCho ? <NutDoiSoat orderCode={dangCho.orderCode} tuDong /> : null;
            })()}
            <h3 className="mt-6 font-bold">Giao dịch và biên nhận</h3>
            <BangGiaoDich payments={fee.payments} receiptHref={(id) => `/student/payments/receipts/${id}`} />
          </section>
        ))
      ) : (
        <p className="mt-4">Chưa có hồ sơ học phí nào.</p>
      )}
    </>
  );
}
