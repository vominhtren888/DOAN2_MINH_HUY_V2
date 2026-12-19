"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, Field, Form, input } from "@/components/portal/form";
import { gearbox } from "@/lib/format";
import type { Vehicle } from "@/lib/practice";
import { send } from "@/lib/send";

const select = `${input} font-normal`;

export function FormTaoXe() {
  const router = useRouter();
  return (
    <details className="mt-4 max-w-sm rounded-md border border-asphalt/20 p-4">
      <summary className="cursor-pointer font-semibold">Thêm xe</summary>
      <div className="mt-4">
        <Form
          submit="Thêm"
          onSubmit={async ({ note, plate, ...data }, form) => {
            const error = await send("vehicles", { ...data, plate: plate.trim().toUpperCase(), ...(note ? { note } : {}) });
            if (!error) {
              form.reset();
              router.refresh();
            }
            return error;
          }}
        >
          <Field label="Biển số (vd 51A-123.45)" name="plate" maxLength={12} autoComplete="off" className={`${select} uppercase`} />
          <label className="block font-semibold">
            Hạng
            <select name="licenseClassCode" className={select}>
              <option value="B">B</option>
              <option value="C1">C1</option>
            </select>
          </label>
          <label className="block font-semibold">
            Loại số
            <select name="transmission" className={select}>
              {Object.entries(gearbox).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <Field label="Ghi chú" name="note" maxLength={500} required={false} />
        </Form>
      </div>
    </details>
  );
}

export function HanhDongXe({ vehicle }: { vehicle: Vehicle }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const run = async (error: string | null) => {
    setMessage(error ?? "");
    if (!error) router.refresh();
  };
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={button}
        onClick={async () => run(await send(`vehicles/${vehicle.id}`, { isActive: !vehicle.isActive }, "PATCH"))}
      >
        {vehicle.isActive ? "Ngừng sử dụng" : "Dùng lại"}
      </button>
      <button
        type="button"
        className="rounded-md border border-stop px-4 py-2 font-semibold text-stop"
        onClick={async () => {
          if (!window.confirm(`Xóa xe ${vehicle.plate}?`)) return;
          await run(await send(`vehicles/${vehicle.id}`, undefined, "DELETE"));
        }}
      >
        Xóa
      </button>
      <p role="status" className="w-full text-stop empty:hidden">{message}</p>
    </div>
  );
}
