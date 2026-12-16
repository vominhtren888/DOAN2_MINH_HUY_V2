"use client";

import { send } from "@/lib/send";

export function NutDangXuat() {
  return (
    <button
      type="button"
      className="w-full rounded-md border border-white/40 px-3 py-2 text-left"
      onClick={async () => {
        try {
          await send("auth/logout");
        } finally {
          // Tải lại cả trang để bỏ dữ liệu riêng còn trong bộ nhớ của router
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/login");
        }
      }}
    >
      Đăng xuất
    </button>
  );
}
