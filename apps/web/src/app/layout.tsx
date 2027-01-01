import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { Suspense } from "react";
import { LopGiaoDienLe } from "@/components/holiday/holiday-theme-server";
import "./globals.css";

const font = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: "Trung tâm đào tạo lái xe ô tô Minh Huy",
    template: "%s | Lái xe Minh Huy",
  },
  description: "Đào tạo lái xe ô tô hạng B và C1. Xem học phí, lịch khai giảng và gọi trung tâm.",
};

export default function BoCucGoc({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${font.variable} antialiased`} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col font-sans">
        <Suspense fallback={null}>
          <LopGiaoDienLe />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
