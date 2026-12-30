"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { dangKyDongBo } from "@/lib/live-sync";

export function DongBoThoiGianThuc() {
  const router = useRouter();
  const lastRefresh = useRef(0);

  useEffect(() => {
    const triggerRefresh = () => {
      const now = Date.now();
      if (now - lastRefresh.current < 180) return;
      lastRefresh.current = now;
      router.refresh();
    };

    const unsubscribe = dangKyDongBo(triggerRefresh);

    const onVisibility = () => {
      // Giãn cách 20 giây khi chuyển tab để tránh bắn lặp chuỗi RPC lên Supabase khi nhiều người cùng demo
      if (document.visibilityState === "visible" && Date.now() - lastRefresh.current > 20_000) {
        triggerRefresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router]);

  return null;
}
