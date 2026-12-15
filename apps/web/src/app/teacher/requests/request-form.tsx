"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { send } from "@/lib/send";
import { requestTypeName } from "@/lib/teacher";

export function FormYeuCau({ students, initial }: { students: { id: number; label: string }[]; initial: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="mt-4 max-w-xl space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        setPending(true);
        setDone(false);
        const err = await send("teacher/requests", { enrollmentId: Number(f.get("enrollmentId")), type: f.get("type"), content: f.get("content") });
        setPending(false);
        setError(err);
        if (!err) {
          form.reset();
          setDone(true);
          router.refresh();
        }
      }}
    >
      <label className="block font-semibold">
        Học viên
        <select name="enrollmentId" defaultValue={initial} className={`${input} font-normal`}>
          {students.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </label>
      <label className="block font-semibold">
        Loại yêu cầu
        <select name="type" className={`${input} font-normal`}>
          {Object.entries(requestTypeName).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="block font-semibold">
        Nội dung (nêu rõ cần đổi gì và lý do)
        <textarea name="content" required minLength={10} maxLength={1000} rows={5} className={`${input} font-normal`} />
      </label>
      <p role="alert" className="text-stop empty:hidden">{error}</p>
      <p role="status" className="font-semibold text-go">{done ? "Đã gửi yêu cầu cho Admin." : ""}</p>
      <button type="submit" disabled={pending} className={`${button} w-full py-3 sm:w-auto`}>Gửi yêu cầu</button>
    </form>
  );
}
