import { KetQuaDonHang } from "../order-result";

export default async function TrangKetQuaThanhToan({ searchParams }: { searchParams: Promise<{ orderCode?: string }> }) {
  return <KetQuaDonHang orderCode={(await searchParams).orderCode} cancelled={false} />;
}
