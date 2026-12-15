"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { type Doc, tenGiayTo, tenTrangThaiGiayTo, type TrangThaiGiayTo, tenNguonKhach, type NguonKhach } from "@/lib/groupa";
import { giaTriNhapCucBo } from "@/lib/practice";
import { send } from "@/lib/send";

const field = `${input} font-normal`;

// Nguồn khách và lịch hẹn gọi lại; để trống ô hẹn = xóa lịch hẹn
export function FormNguonKhach({ id, source, callbackAt }: { id: number; source: NguonKhach | null; callbackAt: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState("");
  return (
    <section>
      <h2 className="text-xl font-extrabold">Nguồn khách và lịch gọi lại</h2>
      <form
        method="post"
        className="mt-3 space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const d = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
          setError(null);
          setDone("");
          const err = await send(`admissions/registrations/${id}/lead`, { leadSource: d.leadSource, nextCallbackAt: d.nextCallbackAt ? new Date(d.nextCallbackAt).toISOString() : null }, "PATCH");
          if (err) return setError(err);
          setDone("Đã lưu.");
          router.refresh();
        }}
      >
        <label className="block font-semibold">
          Nguồn khách
          <select name="leadSource" defaultValue={source ?? "OTHER"} className={field}>
            {(Object.keys(tenNguonKhach) as NguonKhach[]).map((k) => <option key={k} value={k}>{tenNguonKhach[k]}</option>)}
          </select>
        </label>
        <label className="block font-semibold">
          Hẹn gọi lại lúc
          <input name="nextCallbackAt" type="datetime-local" defaultValue={callbackAt ? giaTriNhapCucBo(callbackAt) : ""} className={field} />
        </label>
        <p role="alert" className="text-stop empty:hidden">{error}</p>
        <p role="status" className="text-go empty:hidden">{done}</p>
        <button type="submit" className={button}>Lưu</button>
      </form>
    </section>
  );
}

const statusColor = { MISSING: "text-stop", SUBMITTED: "text-navy", VERIFIED: "text-go" } as const;

// Admin và tư vấn viên xác minh giấy tờ học viên đã nộp
export function DuyetGiayTo({ id, docs }: { id: number; docs: Doc[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const set = async (type: string, status: TrangThaiGiayTo) => {
    setError(null);
    const note = status === "MISSING" ? (window.prompt("Lý do yêu cầu nộp lại (có thể bỏ trống)") ?? "") : "";
    const err = await send(`admissions/registrations/${id}/documents/${type}`, { status, ...(note ? { note } : {}) }, "PUT");
    if (err) setError(err);
    else router.refresh();
  };
  return (
    <section>
      <h2 className="text-xl font-extrabold">Checklist hồ sơ học viên</h2>
      <ul className="mt-3 space-y-2">
        {docs.map((d) => (
          <li key={d.type} className="rounded-md border border-asphalt/20 bg-white p-3">
            <p className="font-semibold">{tenGiayTo[d.type]}</p>
            <p className={`text-sm font-semibold ${statusColor[d.status]}`}>{tenTrangThaiGiayTo[d.status]}</p>
            {d.note ? <p className="text-sm">Ghi chú: {d.note}</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              {d.status !== "VERIFIED" ? <button type="button" className={button} onClick={() => set(d.type, "VERIFIED")}>Xác minh</button> : null}
              {d.status !== "MISSING" ? <button type="button" className="rounded-md border-2 border-stop px-4 py-2 font-semibold text-stop" onClick={() => set(d.type, "MISSING")}>Yêu cầu nộp lại</button> : null}
            </div>
          </li>
        ))}
      </ul>
      <p role="alert" className="mt-1 text-stop empty:hidden">{error}</p>
    </section>
  );
}
