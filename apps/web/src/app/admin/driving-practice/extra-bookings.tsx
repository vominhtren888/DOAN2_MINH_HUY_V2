"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button } from "@/components/portal/form";
import { type DatLichQuanTri, type CanhBaoBan, tenLichRanh, tenDatLich, when } from "@/lib/groupa";
import { call } from "@/lib/send";

export const DanhSachLichBan = ({ rows }: { rows: CanhBaoBan[] }) => (
  <ul className="mt-2 list-disc pl-5">
    {rows.map((b) => <li key={b.id}>{tenLichRanh[b.type]}: {when(b.startsAt)} đến {when(b.endsAt)}{b.note ? ` (${b.note})` : ""}</li>)}
  </ul>
);

// Duyệt tạo lịch thực hành và khoản phí; từ chối kèm lý do
export function DuyetDatLich({ b }: { b: DatLichQuanTri }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [warn, setWarn] = useState<CanhBaoBan[]>([]);
  const review = async (status: "APPROVED" | "REJECTED") => {
    const note = status === "REJECTED" ? window.prompt("Lý do từ chối (có thể bỏ trống)") : "";
    if (note === null) return;
    setError(null);
    const res = await call<{ teacherBusyWarnings: CanhBaoBan[] }>(`admin/extra-bookings/${b.id}/review`, { status, ...(note ? { note } : {}) });
    if (res.error !== null) return setError(res.error);
    setWarn(res.data.teacherBusyWarnings);
    if (!res.data.teacherBusyWarnings.length) router.refresh();
  };
  return (
    <div>
      {b.status === "PENDING" && !warn.length ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => review("APPROVED")}>Duyệt</button>
          <button type="button" className="rounded-md border-2 border-stop px-4 py-2 font-semibold text-stop" onClick={() => review("REJECTED")}>Từ chối</button>
        </div>
      ) : null}
      {warn.length ? (
        <div role="alert" className="rounded-md border-2 border-marking bg-marking/20 p-2">
          <p className="font-bold">Đã duyệt, nhưng giáo viên có lịch bận trùng giờ:</p>
          <DanhSachLichBan rows={warn} />
          <button type="button" className="mt-2 font-semibold text-sign underline" onClick={() => { setWarn([]); router.refresh(); }}>Đã xem</button>
        </div>
      ) : null}
      <p role="alert" className="text-sm text-stop empty:hidden">{error}</p>
      {b.status !== "PENDING" ? <p className="font-semibold">{tenDatLich[b.status]}</p> : null}
    </div>
  );
}
