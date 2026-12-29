"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="vi">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 p-6 font-sans text-slate-900">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-extrabold">Hệ thống gặp sự cố tạm thời</h1>
          <p className="mt-2 text-sm text-slate-600">
            Vui lòng bấm tải lại để tiếp tục. {error?.digest ? `(Mã: ${error.digest})` : ""}
          </p>
          <button
            type="button"
            onClick={() => (typeof reset === "function" ? reset() : window.location.reload())}
            className="mt-6 cursor-pointer rounded-lg bg-[#0279b8] px-5 py-2.5 text-sm font-bold text-white"
          >
            Tải lại ứng dụng
          </button>
        </div>
      </body>
    </html>
  );
}
