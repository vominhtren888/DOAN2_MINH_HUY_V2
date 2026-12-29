export default function LoginLoading() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="animate-pulse space-y-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="h-7 w-40 rounded bg-slate-200" />
        <div className="h-4 w-64 rounded bg-slate-100" />
        <div className="mt-6 space-y-3">
          <div className="h-10 w-full rounded-lg bg-slate-100" />
          <div className="h-10 w-full rounded-lg bg-slate-100" />
          <div className="h-11 w-full rounded-lg bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
