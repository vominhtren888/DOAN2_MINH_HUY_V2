"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { type Availability, tenLichRanh, type DangKyThi, when } from "@/lib/groupa";
import { send } from "@/lib/send";

const field = `${input} font-normal`;
const tone = { AVAILABLE: "border-go", BUSY: "border-marking bg-marking/15", LEAVE: "border-stop bg-stop/10" } as const;

// Giáo viên tự báo rảnh/bận/nghỉ phép; Admin thấy khi xếp lịch (chỉ cảnh báo, không chặn)
export function BangLichRanh({ rows }: { rows: Availability[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <>
      <form
        method="post"
        className="mt-3 max-w-md space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
          setPending(true);
          setError(null);
          const err = await send("teacher/availabilities", {
            type: d.type,
            startsAt: new Date(d.startsAt).toISOString(),
            endsAt: new Date(d.endsAt).toISOString(),
            ...(d.note ? { note: d.note } : {}),
          });
          setPending(false);
          if (err) return setError(err);
          form.reset();
          router.refresh();
        }}
      >
        <fieldset>
          <legend className="font-semibold">Loại</legend>
          <div className="mt-1 flex gap-2">
            {(Object.keys(tenLichRanh) as (keyof typeof tenLichRanh)[]).map((t, i) => (
              <label key={t} className="flex-1 cursor-pointer rounded-md border-2 border-asphalt/25 bg-white px-2 py-3 text-center font-semibold has-checked:border-sign has-checked:bg-sign has-checked:text-white">
                <input type="radio" name="type" value={t} defaultChecked={i === 1} className="sr-only" />
                {tenLichRanh[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block font-semibold">Từ<input name="startsAt" type="datetime-local" required className={field} /></label>
        <label className="block font-semibold">Đến<input name="endsAt" type="datetime-local" required className={field} /></label>
        <label className="block font-semibold">Ghi chú<input name="note" maxLength={500} className={field} /></label>
        <p role="alert" className="text-stop empty:hidden">{error}</p>
        <button type="submit" disabled={pending} className={`${button} w-full py-3`}>Lưu lịch</button>
      </form>
      {rows.length ? (
        <ul className="mt-4 space-y-2">
          {rows.map((a) => (
            <li key={a.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-md border-l-4 bg-white px-4 py-3 ${tone[a.type]}`}>
              <div>
                <p className="font-semibold">{tenLichRanh[a.type]}: {when(a.startsAt)} đến {when(a.endsAt)}</p>
                {a.note ? <p className="text-sm">{a.note}</p> : null}
              </div>
              <button
                type="button"
                className="rounded-md border-2 border-stop px-3 py-2 font-semibold text-stop"
                onClick={async () => {
                  setError(null);
                  const err = await send(`teacher/availabilities/${a.id}`, undefined, "DELETE");
                  if (err) setError(err);
                  else router.refresh();
                }}
              >
                Xóa
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4">Chưa khai báo lịch rảnh hoặc bận nào.</p>
      )}
    </>
  );
}

// Xác nhận đủ tay lái dự thi + nhận xét kỹ năng cần bổ túc (chỉ khi đăng ký còn chờ duyệt)
export function FormSanSang({ reg }: { reg: DangKyThi }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (reg.status !== "PENDING")
    return <p className="mt-2 text-sm">Đăng ký đã được Admin xử lý, không đổi xác nhận được.</p>;
  async function save(ready: boolean, comment: string) {
    setPending(true);
    setError(null);
    const err = await send(`teacher/exam-registrations/${reg.id}/readiness`, { ready, ...(comment ? { comment } : {}) });
    setPending(false);
    if (err) setError(err);
    else router.refresh();
  }
  return (
    <form
      method="post"
      className="mt-3 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void save(f.get("ready") === "on", String(f.get("comment") ?? "").trim());
      }}
    >
      <label className="flex items-center gap-3 rounded-md border-2 border-marking bg-white px-4 py-3 font-semibold">
        <input type="checkbox" name="ready" defaultChecked={reg.teacherReadinessConfirmed} className="size-5" />
        Xác nhận học viên đủ tay lái dự thi
      </label>
      <label className="block font-semibold">
        Nhận xét kỹ năng (kỹ năng còn yếu cần bổ túc)
        <textarea name="comment" rows={3} maxLength={1000} defaultValue={reg.teacherComment ?? ""} className={field} />
      </label>
      <p role="alert" className="text-stop empty:hidden">{error}</p>
      <button type="submit" disabled={pending} className={`${button} w-full py-3 sm:w-auto`}>Lưu xác nhận</button>
    </form>
  );
}
