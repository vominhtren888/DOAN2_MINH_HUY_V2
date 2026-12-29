"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export function ErrorFallback({
  error,
  reset,
  homeHref = "/",
  homeLabel = "Về trang chính",
}: {
  error: Error & { digest?: string };
  reset?: () => void;
  homeHref?: string;
  homeLabel?: string;
}) {
  useEffect(() => {
    console.error("[PortalErrorBoundary]", error);
  }, [error]);

  return (
    <div className="mx-auto my-12 max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-200">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-xl font-extrabold text-slate-900">Chưa tải được dữ liệu</h1>
      <p className="mt-2 text-sm text-slate-600">
        Kết nối tạm thời gián đoạn hoặc máy chủ đang bận. Vui lòng thử tải lại trang.
      </p>
      {error?.digest ? (
        <p className="mt-2 font-mono text-xs text-slate-400">Mã lỗi: {error.digest}</p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => (typeof reset === "function" ? reset() : window.location.reload())}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2.5 text-sm font-bold text-white hover:opacity-95"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Thử tải lại
        </button>
        <Link
          href={homeHref}
          className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
