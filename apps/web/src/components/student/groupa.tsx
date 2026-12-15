"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { type Booking, tenDatLich, type BoGiayTo, tenGiayTo, tenTrangThaiGiayTo, when } from "@/lib/groupa";
import { send } from "@/lib/send";

const statusColor = { MISSING: "text-stop", SUBMITTED: "text-navy", VERIFIED: "text-go" } as const;

// Học viên chỉ tự báo đã nộp; xác minh do Admin hoặc tư vấn viên
export function DanhSachGiayTo({ sets }: { sets: BoGiayTo[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  if (!sets.length) return <p className="mt-2">Chưa có hồ sơ đăng ký gắn với tài khoản này.</p>;
  return (
    <div className="mt-2 space-y-4">
      {sets.map((set) => (
        <div key={set.id}>
          {sets.length > 1 ? <p className="font-semibold">Hồ sơ {set.code}</p> : null}
          <ul className="mt-1 space-y-2">
            {set.documents.map((d) => {
              const key = `${set.id}-${d.type}`;
              return (
                <li key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-asphalt/20 bg-white px-4 py-3">
                  <div>
                    <p className="font-semibold">{tenGiayTo[d.type]}</p>
                    <p className={`text-sm font-semibold ${statusColor[d.status]}`}>{tenTrangThaiGiayTo[d.status]}</p>
                    {d.note ? <p className="text-sm">Ghi chú: {d.note}</p> : null}
                  </div>
                  {d.status === "VERIFIED" ? null : (
                    <button
                      type="button"
                      disabled={busy === key}
                      className={d.status === "MISSING" ? button : "rounded-md border-2 border-asphalt/30 px-4 py-2 font-semibold"}
                      onClick={async () => {
                        setBusy(key);
                        setError(null);
                        const err = await send(`student/documents/${d.type}`, { registrationId: set.id, submitted: d.status === "MISSING" }, "PATCH");
                        setBusy(null);
                        if (err) setError(err);
                        else router.refresh();
                      }}
                    >
                      {d.status === "MISSING" ? "Tôi đã nộp" : "Bỏ đánh dấu"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <p role="alert" className="text-stop empty:hidden">{error}</p>
    </div>
  );
}

type Course = { id: number; label: string };

export function FormDatLichThem({ courses, rate }: { courses: Course[]; rate: number | null }) {
  const router = useRouter();
  const [hours, setHours] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const [pending, setPending] = useState(false);
  if (!courses.length) return <p className="mt-2">Chỉ đăng ký tập thêm khi đang học.</p>;
  return (
    <form
      method="post"
      className="mt-2 max-w-md space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
        setPending(true);
        setError(null);
        setDone("");
        // datetime-local là giờ máy người nhập; đổi sang ISO để API nhận đúng múi giờ
        const err = await send("student/extra-bookings", {
          enrollmentId: Number(data.enrollmentId),
          startsAt: new Date(data.startsAt).toISOString(),
          hours,
          ...(data.note ? { note: data.note } : {}),
        });
        setPending(false);
        if (err) return setError(err);
        form.reset();
        setHours(1);
        setDone("Đã gửi đăng ký. Trung tâm sẽ duyệt và xếp giáo viên, xe.");
        router.refresh();
      }}
    >
      {courses.length > 1 ? (
        <label className="block font-semibold">
          Khóa học
          <select name="enrollmentId" className={`${input} font-normal`}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
      ) : (
        <input type="hidden" name="enrollmentId" value={courses[0].id} />
      )}
      <label className="block font-semibold">
        Giờ bắt đầu mong muốn
        <input name="startsAt" type="datetime-local" required className={`${input} font-normal`} />
      </label>
      <label className="block font-semibold">
        Số giờ (1 đến 4)
        <input name="hours" type="number" min={1} max={4} value={hours} onChange={(e) => setHours(Math.min(4, Math.max(1, Number(e.target.value) || 1)))} className={`${input} font-normal`} />
      </label>
      <label className="block font-semibold">
        Ghi chú (nếu có)
        <input name="note" maxLength={500} className={`${input} font-normal`} />
      </label>
      {rate ? <p className="font-semibold">Tạm tính: {(rate * hours).toLocaleString("vi-VN")}đ ({rate.toLocaleString("vi-VN")}đ/giờ). Số tiền chính thức do máy chủ tính khi gửi.</p> : null}
      <p role="alert" className="text-stop empty:hidden">{error}</p>
      <p role="status" className="text-go empty:hidden">{done}</p>
      <button type="submit" disabled={pending} className={`${button} w-full py-3`}>Gửi đăng ký</button>
    </form>
  );
}

export function DanhSachDatLich({ rows }: { rows: Booking[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  if (!rows.length) return <p className="mt-2">Chưa có đơn đăng ký tập thêm.</p>;
  return (
    <>
      <ul className="mt-2 space-y-3">
        {rows.map((b) => (
          <li key={b.id} className="rounded-md border border-asphalt/20 bg-white p-4">
            <p className="font-semibold">{when(b.startsAt)}, {b.hours} giờ, {b.amount.toLocaleString("vi-VN")}đ</p>
            <p className={b.status === "APPROVED" ? "font-semibold text-go" : b.status === "REJECTED" ? "font-semibold text-stop" : "font-semibold"}>{tenDatLich[b.status]}{b.vehicle ? `, xe ${b.vehicle.plate}` : ""}</p>
            {b.studentNote ? <p className="text-sm">Ghi chú: {b.studentNote}</p> : null}
            {b.reviewNote ? <p className="text-sm">Phản hồi: {b.reviewNote}</p> : null}
            {b.status === "PENDING" ? (
              <button
                type="button"
                className="mt-2 rounded-md border-2 border-stop px-4 py-2 font-semibold text-stop"
                onClick={async () => {
                  setError(null);
                  const err = await send(`student/extra-bookings/${b.id}/cancel`);
                  if (err) setError(err);
                  else router.refresh();
                }}
              >
                Hủy đơn
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <p role="alert" className="text-stop empty:hidden">{error}</p>
    </>
  );
}
