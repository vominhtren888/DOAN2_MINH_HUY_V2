"use client";

import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { NutTaiFile } from "@/components/portal/tai-file";

export type DatCohortOption = {
  key: string;
  label: string;
  count: number;
};

export function XuatExcelDat({ cohorts }: { cohorts: DatCohortOption[] }) {
  const [khoa, setKhoa] = useState("");
  const selected = cohorts.find((c) => c.key === khoa);
  const href = khoa
    ? `/api/export/excel?kind=dat&khoa=${encodeURIComponent(khoa)}`
    : "/api/export/excel?kind=dat";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {cohorts.length > 0 ? (
        <select
          aria-label="Chọn khóa xuất Excel DAT"
          value={khoa}
          onChange={(e) => setKhoa(e.target.value)}
          className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
        >
          <option value="">Tất cả các khóa</option>
          {cohorts.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label} ({c.count} HV)
            </option>
          ))}
        </select>
      ) : null}
      <NutTaiFile
        href={href}
        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
      >
        <FileSpreadsheet className="size-4" aria-hidden="true" />
        {selected ? `Xuất Excel (${selected.label})` : "Xuất Excel (tất cả)"}
      </NutTaiFile>
    </div>
  );
}
