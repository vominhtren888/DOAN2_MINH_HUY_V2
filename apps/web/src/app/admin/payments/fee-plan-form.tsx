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
          const tuition = Number(d.get("tuition"));
          const installments = [{ amount: tuition, dueNote: "Đóng toàn bộ một lần khi cấp tài khoản" }];
          if (!window.confirm("Áp dụng mức học phí trọn gói mới cho các hồ sơ đăng ký từ bây giờ?")) return;
          setBusy(true);
          setMessage(null);
          const error = await send(`admin/payments/fee-plans/${plan.id}`, { tuition, installments }, "PUT");
          setBusy(false);
          setMessage({ error: !!error, text: error ?? "Đã lưu" });
          if (!error) router.refresh();
        }}
      >
        <label className="block font-semibold">
          Học phí trọn gói (đồng)
          <input name="tuition" type="number" min={1000} step={1} required defaultValue={plan.tuition} className={field} />
        </label>
        <button type="submit" disabled={busy} className={button}>Lưu học phí</button>
        <p role="status" className={`empty:hidden ${message?.error ? "text-stop" : "text-go"}`}>{message?.text}</p>
      </form>
    </details>
  );
}
