import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Ẩn nút "N" của Next.js khi chạy dev (không có ở bản chạy thật)
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Các trang cố ý chờ dữ liệu lúc có người xem (build không cần API), nên chỉ kiểm tra "instant" ở trang tự khai báo.
  experimental: {
    instantInsights: { validationLevel: "manual-warning" },
    // Chỉ nạp phần dùng của recharts; giữ trang đã mở 30 giây (động) / 180 giây (đã tải trước)
    optimizePackageImports: ["recharts"],
    staleTimes: { dynamic: 30, static: 180 },
  },
  // Giữ trang đã biên dịch trong RAM 15 phút khi chạy dev
  onDemandEntries: { maxInactiveAge: 15 * 60 * 1000, pagesBufferLength: 10 },
  images: { formats: ["image/avif", "image/webp"] },
  // /api/* do Route Handler của Next.js xử lý (app/api/[...path]); không còn chuyển sang NestJS.
  // Trang DAT vẫn gửi file tới đường dẫn cũ; Route Handler đọc multipart là /api/dat/import.
  rewrites: async () => [
    { source: "/api/admin/dat/imports/preview", destination: "/api/dat/import?step=preview" },
    { source: "/api/admin/dat/imports/commit", destination: "/api/dat/import?step=commit" },
  ],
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
