"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import type { FeePlan } from "@/lib/payments";
import { send } from "@/lib/send";

const field = `${input} font-normal`;

export function FormHocPhi({ plan }: { plan: FeePlan }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <details>
      <summary className="cursor-pointer font-semibold text-sign">Sửa</summary>
      <form
        method="post"
        className="mt-3 grid min-w-64 gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const d = new FormData(event.currentTarget);
          const installments = [1, 2].map((n) => ({ amount: Number(d.get(`amount${n}`)), dueNote: String(d.get(`note${n}`)).trim() }));
          if (!window.confirm("Áp dụng học phí mới cho các hồ sơ đăng ký từ bây giờ?")) return;
          setBusy(true);
          setMessage(null);
          const error = await send(`admin/payments/fee-plans/${plan.id}`, { tuition: Number(d.get("tuition")), installments }, "PUT");
          setBusy(false);
          setMessage({ error: !!error, text: error ?? "Đã lưu" });
          if (!error) router.refresh();
        }}
      >
        <label className="block font-semibold">
          Học phí (đồng)
          <input name="tuition" type="number" min={1000} step={1} required defaultValue={plan.tuition} className={field} />
        </label>
        {[1, 2].map((n) => {
          const current = plan.installments.find((i) => i.order === n);
          return (
            <div key={n} className="grid gap-2">
              <label className="block font-semibold">
                Số tiền đợt {n}
                <input name={`amount${n}`} type="number" min={1000} step={1} required defaultValue={current?.amount} className={field} />
              </label>
              <label className="block font-semibold">
                Thời điểm đóng đợt {n}
                <input name={`note${n}`} maxLength={200} required defaultValue={current?.dueNote} className={field} />
              </label>
            </div>
          );
        })}
        <button type="submit" disabled={busy} className={button}>Lưu học phí</button>
        <p role="status" className={`empty:hidden ${message?.error ? "text-stop" : "text-go"}`}>{message?.text}</p>
      </form>
    </details>
  );
}
