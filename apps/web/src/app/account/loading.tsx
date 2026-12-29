export default function AccountLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 p-6">
      <div className="h-7 w-48 animate-pulse rounded bg-slate-200" />
      <div className="animate-pulse space-y-3 rounded-xl border border-slate-200 bg-white p-6">
        <div className="h-10 w-full rounded-lg bg-slate-100" />
        <div className="h-10 w-full rounded-lg bg-slate-100" />
        <div className="h-10 w-36 rounded-lg bg-slate-200" />
      </div>
    </div>
  );
}
