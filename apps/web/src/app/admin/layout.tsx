import type { Metadata } from "next";
import { KhungCong } from "@/components/portal/shell";

export const metadata: Metadata = { title: "Khu vực quản trị", robots: { index: false } };

// Dữ liệu lấy lúc có người xem; tắt kiểm tra điều hướng tức thì (hết cảnh báo uncached data)
export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <KhungCong roles={["ADMIN", "CONSULTANT", "ACCOUNTANT"]}>{children}</KhungCong>;
}
