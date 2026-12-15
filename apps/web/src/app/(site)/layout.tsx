import { KhungTrang } from "@/components/site-chrome";

// Dữ liệu lấy lúc có người xem; tắt kiểm tra điều hướng tức thì (hết cảnh báo uncached data)
export const instant = false;

export default function BoCucTrang({ children }: { children: React.ReactNode }) {
  return <KhungTrang>{children}</KhungTrang>;
}
