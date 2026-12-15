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
  // Trình duyệt gọi API qua cùng địa chỉ với web, nên cookie phiên là cookie của chính trang này
  rewrites: async () => [
    {
      source: "/api/:path*",
      destination: `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"}/api/:path*`,
    },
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
