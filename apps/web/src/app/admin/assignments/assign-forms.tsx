"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button } from "@/components/portal/form";
import { send } from "@/lib/send";
import { select } from "../table";

export function FormPhanCong({
  enrollmentId,
  teachers,
  currentId,
}: {
  enrollmentId: number;
  teachers: { id: number; name: string }[];
  currentId: number | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const run = async (action: () => Promise<string | null>) => {
    setPending(true);
    const error = await action();
    setPending(false);
    setMessage(error ?? "");
    if (!error) router.refresh();
  };
  return (
    <form
      className="flex min-w-56 flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const reason = String(data.get("reason") ?? "").trim();
        return run(() =>
          send("admin/assignments", {
            enrollmentId,
            teacherId: Number(data.get("teacherId")),
            ...(reason ? { reason } : {}),
          }),
        );
      }}
    >
      <select name="teacherId" aria-label="Giáo viên" className={select} defaultValue="" required>
        <option value="" disabled>Chọn giáo viên</option>
        {teachers.filter((t) => t.id !== currentId).map((t) => (
          <option key={t.id} value={t.id}>{t.name}</option>
        ))}
      </select>
      <input name="reason" aria-label="Lý do" placeholder="Lý do (không bắt buộc)" maxLength={500} className={select} />
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className={button}>{currentId ? "Đổi" : "Phân công"}</button>
        {currentId ? (
          <button
            type="button"
            disabled={pending}
            className="rounded-md border border-stop px-4 py-2 font-semibold text-stop"
            onClick={() => window.confirm("Kết thúc phân công hiện tại?") && run(() => send(`admin/assignments/${enrollmentId}/end`, {}))}
          >
            Kết thúc
          </button>
        ) : null}
      </div>
      <p role="status" className="text-stop empty:hidden">{message}</p>
    </form>
  );
}
