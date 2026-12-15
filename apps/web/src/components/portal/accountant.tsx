"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { call, send } from "@/lib/send";
import { type LoaiPhi, tenLoaiPhi } from "@/lib/groupa";

// Quét nhắc nợ ngay để test, demo; reminder_logs chống gửi trùng nên bấm nhiều lần vẫn an toàn
export function NutChayNgay() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <div className="mt-2">
      <button
        type="button"
        disabled={pending}
        className={button}
        onClick={async () => {
          setPending(true);
          setMsg("");
          const res = await call<{ sent: number }>("admin/reminders/run-now");
          setPending(false);
          setMsg(res.error ?? `Đã quét xong, gửi mới ${res.data.sent} nhắc nhở.`);
          if (!res.error) router.refresh();
        }}
      >
        {pending ? "Đang quét…" : "Quét nhắc nợ ngay"}
      </button>
      <p role="status" className="mt-1 text-sm empty:hidden">{msg}</p>
    </div>
  );
}

export function FormPhi() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      method="post"
      className="mt-3 grid max-w-xl gap-3 sm:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
        setPending(true);
        setError(null);
        const err = await send("admin/fees", {
          registrationId: Number(d.registrationId),
          type: d.type,
          amount: Number(d.amount),
          ...(d.description ? { description: d.description } : {}),
        });
        setPending(false);
        if (err) return setError(err);
        form.reset();
        router.refresh();
      }}
    >
      <label className="block font-semibold">Id hồ sơ<input name="registrationId" type="number" min={1} required className={`${input} font-normal`} /></label>
      <label className="block font-semibold">
        Loại phí
        <select name="type" className={`${input} font-normal`}>
          {(Object.keys(tenLoaiPhi) as LoaiPhi[]).map((t) => <option key={t} value={t}>{tenLoaiPhi[t]}</option>)}
        </select>
      </label>
      <label className="block font-semibold">Số tiền (đ)<input name="amount" type="number" min={1000} step={1000} required className={`${input} font-normal`} /></label>
      <label className="block font-semibold">Ghi chú<input name="description" maxLength={300} className={`${input} font-normal`} /></label>
      <p role="alert" className="text-stop empty:hidden sm:col-span-2">{error}</p>
      <button type="submit" disabled={pending} className={`${button} sm:col-span-2`}>Thêm khoản phí</button>
    </form>
  );
}

export function HanhDongPhi({ id }: { id: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const act = (action: "pay" | "cancel", ask: string) => async () => {
    if (!window.confirm(ask)) return;
    setError(null);
    const err = await send(`admin/fees/${id}/${action}`);
    if (err) setError(err);
    else router.refresh();
  };
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} onClick={act("pay", "Ghi nhận đã thu tiền mặt khoản này?")}>Đã thu</button>
      <button type="button" className="rounded-md border border-stop px-4 py-2 font-semibold text-stop" onClick={act("cancel", "Hủy khoản phí này?")}>Hủy</button>
      <p role="alert" className="w-full text-sm text-stop empty:hidden">{error}</p>
    </div>
  );
}
