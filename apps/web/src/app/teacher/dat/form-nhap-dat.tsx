"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, input } from "@/components/portal/form";
import { send } from "@/lib/send";

const select = `${input} min-h-12 font-normal`;
const primaryBtn =
  "min-h-12 w-full rounded-md bg-[#0279b8] px-5 py-3 text-base font-semibold text-white hover:opacity-95 disabled:opacity-60 sm:w-auto";

const toIso = (local: string) => new Date(local).toISOString();

type Option = { id: number; label: string };

export function FormTeacherNhapDat({
  enrollments,
  vehicles,
}: {
  enrollments: Option[];
  vehicles: Option[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState("");

  if (!enrollments.length) return null;

  return (
    <div className="mt-6">
      <button
        type="button"
        className={primaryBtn}
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setError(null);
        }}
      >
        {open ? "Đóng form nhập DAT" : "Nhập phiên DAT"}
      </button>

      <p role="status" className="mt-3 font-semibold text-go empty:hidden">
        {saved}
      </p>

      {open ? (
        <section
          aria-label="Nhập phiên DAT"
          className="mt-4 max-w-xl rounded-lg border-2 border-[#0279b8]/30 bg-white p-4 sm:p-6"
        >
          <h2 className="text-lg font-bold text-navy">Nhập phiên DAT mới</h2>
          <p className="mt-1 text-sm text-asphalt/80">
            Phiên do giáo viên nhập sẽ được lưu trạng thái <strong>Đã xác minh</strong> với nhãn nguồn{" "}
            <strong>Giáo viên nhập tay</strong> và cộng thẳng vào tiến độ DAT của học viên.
          </p>

          <form
            method="post"
            className="mt-4 space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
              setPending(true);
              setError(null);
              setSaved("");
              const err = await send("teacher/dat/sessions", {
                enrollmentId: Number(d.enrollmentId),
                ...(d.vehicleId ? { vehicleId: Number(d.vehicleId) } : {}),
                startedAt: toIso(d.startedAt),
                endedAt: toIso(d.endedAt),
                distanceKm: Number(d.distanceKm),
                ...(d.durationMinutes !== "" ? { durationMinutes: Number(d.durationMinutes) } : {}),
                ...(d.nightMinutes !== "" ? { nightMinutes: Number(d.nightMinutes) } : {}),
                ...(d.note?.trim() ? { note: d.note.trim() } : {}),
              });
              setPending(false);
              if (err) {
                setError(err);
                return;
              }
              form.reset();
              setOpen(false);
              setSaved("Đã lưu phiên DAT và cộng thẳng vào tiến độ của học viên.");
              router.refresh();
            }}
          >
            <label className="block font-semibold">
              Học viên (đang phụ trách, đã kích hoạt)
              <select name="enrollmentId" className={select} required>
                {enrollments.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block font-semibold">
              Xe tập lái (tùy chọn)
              <select name="vehicleId" className={select}>
                <option value="">Không chọn xe</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Giờ bắt đầu" name="startedAt" type="datetime-local" className={`${input} min-h-12 font-normal`} />
              <Field label="Giờ kết thúc" name="endedAt" type="datetime-local" className={`${input} min-h-12 font-normal`} />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Số km" name="distanceKm" type="number" min={0} step="0.1" className={`${input} min-h-12 font-normal`} />
              <Field
                label="Thời lượng (phút)"
                name="durationMinutes"
                type="number"
                min={1}
                required={false}
                placeholder="Tự tính theo giờ"
                className={`${input} min-h-12 font-normal`}
              />
              <Field
                label="Chạy đêm (phút)"
                name="nightMinutes"
                type="number"
                min={0}
                required={false}
                placeholder="Để trống nếu không rõ"
                className={`${input} min-h-12 font-normal`}
              />
            </div>

            <label className="block font-semibold">
              Ghi chú (tùy chọn)
              <textarea
                name="note"
                rows={2}
                maxLength={500}
                placeholder="Ví dụ: Tuyến đường, số liệu từ màn hình thiết bị..."
                className={`${input} font-normal`}
              />
            </label>

            <p role="alert" className="font-semibold text-stop empty:hidden">
              {error}
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="submit" disabled={pending} className={primaryBtn}>
                {pending ? "Đang lưu..." : "Lưu phiên DAT"}
              </button>
              <button
                type="button"
                className="min-h-12 w-full rounded-md border border-asphalt/30 px-5 py-3 text-base font-semibold text-asphalt sm:w-auto"
                onClick={() => {
                  setOpen(false);
                  setError(null);
                }}
              >
                Hủy
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
