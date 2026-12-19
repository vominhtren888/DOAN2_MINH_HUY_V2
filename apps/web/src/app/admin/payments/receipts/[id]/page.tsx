import Link from "next/link";
import { NutIn } from "@/components/portal/payment-actions";
import { XemBienNhan } from "@/components/portal/payments";
import type { Receipt } from "@/lib/payments";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";

export default async function TrangBienNhanQuanTri({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  taiTruoc(`payments/receipts/${Number(id) || 0}`);
  await yeuCauDangNhap("ADMIN", "ACCOUNTANT");
  const receipt = await layDuLieuXacThuc<Receipt>(`payments/receipts/${Number(id) || 0}`);
  return (
    <>
      <div className="flex flex-wrap gap-4 print:hidden">
        <Link href="/admin/payments" className="font-semibold text-sign underline">Quay lại học phí</Link>
        <NutIn />
        <a
          href={`/api/payments/invoice?paymentId=${Number(id) || 0}`}
          className="inline-flex min-h-10 items-center rounded-md bg-go px-4 py-2 font-semibold text-white hover:opacity-95"
        >
          Xuất hóa đơn PDF
        </a>
      </div>
      <XemBienNhan receipt={receipt} />
    </>
  );
}
