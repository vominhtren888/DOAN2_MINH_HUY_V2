"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold">Chưa tải được dữ liệu</h1>
      <p className="mt-2">Kiểm tra kết nối mạng rồi tải lại.</p>
      <button type="button" onClick={() => retry()} className="mt-6 rounded-md bg-sign px-5 py-3 font-semibold text-white">
        Tải lại
      </button>
    </div>
  );
}
