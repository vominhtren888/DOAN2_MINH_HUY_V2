"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, FileSpreadsheet, Plus } from "lucide-react";
import { NhapDatHangLoat } from "@/components/portal/dat-bulk-import";
import { Field, input } from "@/components/portal/form";
import { NutTaiFile } from "@/components/portal/tai-file";
import { send } from "@/lib/send";

const select = `${input} min-h-12 font-normal`;
const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60";
const secondaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#0279b8]/40 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-[#0279b8] hover:bg-sky-100";
const outlineBtn =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50";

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
  const [mode, setMode] = useState<"none" | "manual" | "excel">("none");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState("");
  const open = mode === "manual";

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-3">
        {enrollments.length ? (
          <button
            type="button"
            className={primaryBtn}
            aria-expanded={open}
            onClick={() => {
              setMode((m) => (m === "manual" ? "none" : "manual"));
              setError(null);
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            {open ? "Đóng form nhập DAT" : "Nhập phiên DAT"}
          </button>
        ) : null}
        <button
          type="button"
          className={mode === "excel" ? primaryBtn : secondaryBtn}
          aria-expanded={mode === "excel"}
          onClick={() => {
            setMode((m) => (m === "excel" ? "none" : "excel"));
            setError(null);
          }}
        >
          <FileSpreadsheet className="size-4" aria-hidden="true" />
          {mode === "excel" ? "Đóng nhập Excel hàng loạt" : "Nhập DAT bằng Excel"}
        </button>
        <NutTaiFile href="/api/dat/template" className={outlineBtn}>
          <Download className="size-4" aria-hidden="true" />
          Tải file Excel mẫu (.xlsx)
        </NutTaiFile>
      </div>

      <NhapDatHangLoat controlledOpen={mode === "excel"} hideButtons />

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
              setMode("none");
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
                  setMode("none");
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
