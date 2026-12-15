import { KetQuaDonHang } from "../order-result";

export default async function TrangHuyThanhToan({ searchParams }: { searchParams: Promise<{ orderCode?: string }> }) {
  return <KetQuaDonHang orderCode={(await searchParams).orderCode} cancelled />;
}
