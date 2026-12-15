"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { send } from "@/lib/send";

export function FormDuyet({ id }: { id: number }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function review(approve: boolean) {
    setPending(true);
    const err = await send(`admin/teacher-requests/${id}/review`, { approve, note });
    setPending(false);
    setError(err);
    if (!err) router.refresh();
  }
  return (
    <div className="mt-3 space-y-2">
      <label className="block font-semibold">
        Ghi chú (không bắt buộc)
        <input className={`${input} font-normal`} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      </label>
      <p role="alert" className="text-stop empty:hidden">{error}</p>
      <div className="flex gap-2">
        <button type="button" disabled={pending} className={button} onClick={() => void review(true)}>Duyệt</button>
        <button type="button" disabled={pending} className="rounded-md border-2 border-stop px-4 py-2 font-semibold text-stop disabled:opacity-60" onClick={() => void review(false)}>Từ chối</button>
      </div>
    </div>
  );
}
