"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { button, Field, Form, input } from "@/components/portal/form";
import { send } from "@/lib/send";

export type IntakeItem = {
  id: number;
  licenseClassCode: string;
  startDate: string;
  capacity: number;
  status: "OPEN" | "CLOSED";
};

function defaultNextMonthFirst(): string {
  const now = new Date();
  const y = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  const m = now.getMonth() === 11 ? 1 : now.getMonth() + 2;
  return `${y}-${String(m).padStart(2, "0")}-01`;
}

export function FormMoKhoa() {
  const router = useRouter();
  const [startDate, setStartDate] = useState(defaultNextMonthFirst);
  const windowNote = (() => {
    const [y, m] = startDate.split("-");
    if (!y || !m) return "Nhận hồ sơ từ ngày 01 đến ngày 15 của tháng mở khóa.";
    return `Đợt tháng ${m}/${y}: gợi ý nhận hồ sơ từ 01/${m}/${y} đến 15/${m}/${y}.`;
  })();

  return (
    <details className="mt-4 max-w-2xl rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <summary className="flex cursor-pointer items-center gap-2 font-semibold text-slate-900">
        <CalendarPlus className="size-4 text-[#0279b8]" aria-hidden="true" />
        Mở khóa mới theo tháng / đợt
      </summary>
      <div className="mt-4">
        <p className="mb-3 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-900">
          {windowNote}
        </p>
        <Form
          submit="Mở khóa học"
          onSubmit={async (d, form) => {
            const error = await send("admissions/intakes", {
              licenseClassCode: d.licenseClassCode,
              startDate: d.startDate,
              capacity: Number(d.capacity),
              status: d.status,
            });
            if (!error) {
              form.reset();
              router.refresh();
            }
            return error;
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block font-semibold">
              Hạng đào tạo
              <select name="licenseClassCode" defaultValue="B" className={`${input} font-normal`}>
                <option value="B">Hạng B (ô tô)</option>
                <option value="C1">Hạng C1 (xe tải)</option>
              </select>
            </label>
            <label className="block font-semibold">
              Ngày mở khóa (thường ngày 01)
              <input
                type="date"
                name="startDate"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className={`${input} font-normal`}
              />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Chỉ tiêu học viên" name="capacity" type="number" min={1} max={500} defaultValue={30} />
            <label className="block font-semibold">
              Trạng thái
              <select name="status" defaultValue="OPEN" className={`${input} font-normal`}>
                <option value="OPEN">Đang mở nhận hồ sơ</option>
                <option value="CLOSED">Tạm đóng</option>
              </select>
            </label>
          </div>
        </Form>
      </div>
    </details>
  );
}

export function NutTrangThaiKhoa({ intake }: { intake: IntakeItem }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nextStatus = intake.status === "OPEN" ? "CLOSED" : "OPEN";

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        className={
          intake.status === "OPEN"
            ? "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            : `${button} px-3 py-1.5 text-xs`
        }
        onClick={async () => {
          setPending(true);
          setError(null);
          const err = await send(
            `admissions/intakes/${intake.id}`,
            {
              licenseClassCode: intake.licenseClassCode,
              startDate: intake.startDate.slice(0, 10),
              capacity: intake.capacity,
              status: nextStatus,
            },
            "PUT",
          );
          setPending(false);
          if (err) {
            setError(err);
            return;
          }
          router.refresh();
        }}
      >
        {pending ? "Đang lưu..." : intake.status === "OPEN" ? "Đóng khóa" : "Mở lại"}
      </button>
      <p role="alert" className="text-xs text-stop empty:hidden">
        {error}
      </p>
    </div>
  );
}
