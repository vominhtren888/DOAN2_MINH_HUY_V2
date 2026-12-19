"use client";

import { LogOut } from "lucide-react";
import { send } from "@/lib/send";

export function NutDangXuat() {
  return (
    <button
      type="button"
      className="flex w-full items-center gap-2.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-left text-sm font-medium text-sky-50/90 transition-colors hover:bg-white/15 hover:text-white"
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
      <LogOut className="size-4 shrink-0 text-sky-200/80" aria-hidden="true" />
      <span>Đăng xuất</span>
    </button>
  );
}
