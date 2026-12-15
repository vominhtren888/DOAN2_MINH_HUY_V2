// Khung trống không chữ: giữ bố cục để chuyển trang không nhảy, không hiện "đang tải".
export default function Loading() {
  return (
    <div aria-busy="true" className="mx-auto max-w-5xl animate-pulse space-y-4 px-4 py-10">
      <div className="h-8 w-1/3 rounded bg-slate-200/60" />
      <div className="h-4 w-2/3 rounded bg-slate-200/60" />
      <div className="h-40 rounded bg-slate-200/40" />
    </div>
  );
}
