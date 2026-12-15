// Thanh tiến độ có chữ, không chỉ dựa vào màu
export function Bar({ label, value, text }: { label: string; value: number; text: string }) {
  const v = Math.min(value, 100);
  return (
    <div>
      <div className="flex justify-between gap-2 text-sm font-semibold">
        <span>{label}</span>
        <span>{text}</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="mt-1 h-3 overflow-hidden rounded-full bg-mist">
        <div className="h-full bg-sign" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}
