"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button } from "@/components/portal/form";
import { type Doc, tenGiayTo, tenTrangThaiGiayTo, type TrangThaiGiayTo } from "@/lib/groupa";
import { send } from "@/lib/send";

const statusColor = { MISSING: "text-stop", SUBMITTED: "text-navy", VERIFIED: "text-go" } as const;

// Quản trị viên xác minh 3 loại giấy tờ học viên đã nộp (Giấy khám sức khỏe, Ảnh 3x4, Photo CCCD)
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
      <h2 className="text-xl font-extrabold">Xác minh 3 loại giấy tờ hồ sơ</h2>
      <ul className="mt-3 space-y-2">
        {docs.map((d) => (
          <li key={d.type} className="rounded-md border border-asphalt/20 bg-white p-3">
            <p className="font-semibold">{tenGiayTo[d.type]}</p>
            <p className={`text-sm font-semibold ${statusColor[d.status]}`}>{tenTrangThaiGiayTo[d.status]}</p>
            {d.note ? <p className="text-sm">Ghi chú: {d.note}</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              {d.status !== "VERIFIED" ? (
                <button type="button" className={button} onClick={() => set(d.type, "VERIFIED")}>
                  Xác minh
                </button>
              ) : null}
              {d.status !== "MISSING" ? (
                <button
                  type="button"
                  className="rounded-md border-2 border-stop px-4 py-2 font-semibold text-stop"
                  onClick={() => set(d.type, "MISSING")}
                >
                  Yêu cầu nộp lại
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <p role="alert" className="mt-1 text-stop empty:hidden">{error}</p>
    </section>
  );
}
