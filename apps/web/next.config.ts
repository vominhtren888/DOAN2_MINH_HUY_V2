import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ["pdfkit"],
  // Ẩn nút "N" của Next.js khi chạy dev (không có ở bản chạy thật)
  devIndicators: false,
  cacheComponents: true,
  // Tắt partialPrefetching: <Link prefetch> ở menu tải sẵn cả dữ liệu, bấm là hiện ngay (chỉ có ở bản build)
  // Dev không tải sẵn nên giữ true để khỏi báo lỗi trên console
  partialPrefetching: process.env.NODE_ENV !== "production",
  // Các trang cố ý chờ dữ liệu lúc có người xem (build không cần API), nên chỉ kiểm tra "instant" ở trang tự khai báo.
  experimental: {
    turbopackPluginRuntimeStrategy: "forceWorkerThreads",
    instantInsights: { validationLevel: "manual-warning" },
    // Chỉ nạp phần dùng của recharts và lucide-react; giữ trang đã mở 30 giây (động) / 180 giây (đã tải trước)
    optimizePackageImports: ["recharts", "lucide-react"],
    staleTimes: { dynamic: 30, static: 180 },
  },
  // Giữ trang đã biên dịch trong RAM 15 phút khi chạy dev
  onDemandEntries: { maxInactiveAge: 15 * 60 * 1000, pagesBufferLength: 10 },
  images: { formats: ["image/avif", "image/webp"] },
  // /api/* do Route Handler của Next.js xử lý (app/api/[...path]); không còn chuyển sang NestJS.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
