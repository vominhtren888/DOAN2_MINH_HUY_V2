// Thanh tiến độ: có chữ cho trình đọc màn hình, không chỉ dựa vào màu
export function Bar({ label, value, text }: { label: string; value: number; text: string }) {
  return (
    <div>
      <div className="flex justify-between gap-2 text-sm font-semibold">
        <span>{label}</span>
        <span>{text}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.min(value, 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-1 h-3 overflow-hidden rounded-full bg-mist"
      >
        <div className="h-full bg-sign" style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
    </div>
  );
}
