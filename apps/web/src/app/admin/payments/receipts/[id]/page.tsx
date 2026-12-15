import Link from "next/link";
import { NutIn } from "@/components/portal/payment-actions";
import { XemBienNhan } from "@/components/portal/payments";
import type { Receipt } from "@/lib/payments";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";

export default async function TrangBienNhanQuanTri({ params }: { params: Promise<{ id: string }> }) {
  await yeuCauDangNhap("ADMIN", "ACCOUNTANT");
  const { id } = await params;
  const receipt = await layDuLieuXacThuc<Receipt>(`payments/receipts/${Number(id) || 0}`);
  return (
    <>
      <div className="flex flex-wrap gap-4 print:hidden">
        <Link href="/admin/payments" className="font-semibold text-sign underline">Quay lại học phí</Link>
        <NutIn />
      </div>
      <XemBienNhan receipt={receipt} />
    </>
  );
}
