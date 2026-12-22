"use client";

import { useState } from "react";

// Nút tải file từ Route Handler (/api/...). Dùng fetch + Blob thay cho thẻ <a> để báo lỗi rõ ràng
// khi chưa đăng nhập, không đủ quyền hoặc API lỗi, thay vì mở một trang JSON lỗi trong tab.
export function NutTaiFile({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const [dangTai, setDangTai] = useState(false);

  async function tai() {
    setDangTai(true);
    try {
      const res = await fetch(href, { credentials: "same-origin" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        window.alert(body?.message ?? `Không tải được file (mã ${res.status}).`);
        return;
      }
      const ten = /filename="?([^";]+)"?/i.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "tai-xuong";
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = ten;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      window.alert("Không tải được file. Kiểm tra kết nối mạng rồi thử lại.");
    } finally {
      setDangTai(false);
    }
  }

  return (
    <button type="button" onClick={tai} disabled={dangTai} aria-busy={dangTai} className={`${className ?? ""} cursor-pointer disabled:opacity-60`}>
      {dangTai ? "Đang tải…" : children}
    </button>
  );
}
