"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DongBieuDo } from "@/lib/reports";

export type Series = { key: string; label: string; color: string };

const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

// Biểu đồ cột theo tháng; nhiều series thì xếp chồng. Bảng số liệu đi kèm ở trang để đọc bằng trình đọc màn hình.
export function CotTheoThang({
  data,
  series,
  unit = "",
  stacked = true,
  allowDecimals = true,
}: {
  data: DongBieuDo[];
  series: Series[];
  unit?: string;
  stacked?: boolean;
  allowDecimals?: boolean;
}) {
  return (
    <div className="mt-3 h-64 w-full" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
          <YAxis allowDecimals={allowDecimals} tick={{ fontSize: 12 }} tickFormatter={(v: number) => compact.format(v)} width={48} />
          <Tooltip formatter={(v) => `${number.format(Number(v))}${unit}`} />
          {series.length > 1 ? <Legend /> : null}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} stackId={stacked ? "a" : undefined} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Cột ngang theo học viên (giáo viên xem tiến độ)
export function ThanhTienDo({ data, series }: { data: Record<string, string | number>[]; series: Series[] }) {
  return (
    <div className="mt-3 w-full" style={{ height: Math.max(160, data.length * 44 + 60) }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fontSize: 12 }} />
          <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v) => `${v}%`} />
          <Legend />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
