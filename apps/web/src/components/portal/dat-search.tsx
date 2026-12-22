"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { BangTienDoDat, DanhSachPhienDat, TheTienDoDat, tenGoi } from "@/components/portal/dat";
import { input } from "@/components/portal/form";
import type { DatEnrollment, DatEnrollmentDetail } from "@/lib/dat";

export type StudentOption = { id: number; label: string };

export const normalizeVi = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

/**
 * Ô chọn học viên kèm thanh tìm kiếm tên/mã (hỗ trợ gõ không dấu tiếng Việt).
 * Giữ nguyên thẻ `<select name={name}>` và nhãn gốc để tương thích form submit / kiểm thử.
 */
export function ChonHocVien({
  name = "enrollmentId",
  label,
  options,
  selectClassName,
}: {
  name?: string;
  label: string;
  options: StudentOption[];
  selectClassName: string;
}) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [selectedId, setSelectedId] = useState<string>(() => (options[0] ? String(options[0].id) : ""));

  const filtered = useMemo(() => {
    const q = normalizeVi(deferredQuery.trim());
    if (!q) return options;
    return options.filter((o) => normalizeVi(o.label).includes(q) || String(o.id) === q);
  }, [options, deferredQuery]);

  const effectiveValue = useMemo(() => {
    if (!filtered.length) return "";
    return filtered.some((o) => String(o.id) === selectedId) ? selectedId : String(filtered[0].id);
  }, [filtered, selectedId]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm tên học viên (có thể gõ không dấu)..."
          aria-label="Tìm theo tên hoặc mã"
          className={`${input} mt-0 min-h-11 pr-9 pl-9 font-normal`}
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Xóa từ khóa tìm kiếm"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <label className="block font-semibold">
        {label}
        <span className="ml-2 text-xs font-normal text-slate-500">
          ({filtered.length}/{options.length} khớp)
        </span>
        <select
          name={name}
          className={selectClassName}
          value={effectiveValue}
          onChange={(e) => setSelectedId(e.target.value)}
          required
        >
          {filtered.length ? (
            filtered.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))
          ) : (
            <option value="">Không tìm thấy học viên phù hợp</option>
          )}
        </select>
      </label>
    </div>
  );
}

/**
 * Bảng tổng hợp tiến độ DAT (và danh sách chi tiết phiên nếu có) kèm thanh tìm kiếm tên học viên.
 */
export function TienDoDatCoTimKiem({
  rows,
  details,
  heading = "Bảng tổng hợp tiến độ DAT",
}: {
  rows: DatEnrollment[];
  details?: DatEnrollmentDetail[];
  heading?: string;
}) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const q = normalizeVi(deferredQuery.trim());

  const filteredRows = useMemo(() => {
    if (!q) return rows;
    return rows.filter((r) =>
      normalizeVi(`${r.student.user.name} ${tenGoi(r)} #${r.id}`).includes(q),
    );
  }, [rows, q]);

  const filteredDetails = useMemo(() => {
    if (!details) return undefined;
    if (!q) return details;
    return details.filter((d) =>
      normalizeVi(`${d.student.user.name} ${tenGoi(d)} #${d.id}`).includes(q),
    );
  }, [details, q]);

  return (
    <>
      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">{heading}</h2>
            <p className="text-xs text-slate-500">
              Hiển thị {filteredRows.length} / {rows.length} học viên
              {query.trim() ? ` khớp "${query.trim()}"` : ""}
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên học viên, hạng xe..."
              aria-label="Tìm học viên trong bảng DAT"
              className={`${input} mt-0 min-h-10 pr-9 pl-9 font-normal`}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Xóa tìm kiếm bảng DAT"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
        {filteredRows.length ? (
          <BangTienDoDat rows={filteredRows} />
        ) : (
          <p className="mt-6 text-sm text-slate-600">
            {rows.length ? "Không tìm thấy học viên nào khớp từ khóa." : "Chưa có học viên nào."}
          </p>
        )}
      </div>

      {filteredDetails && details?.length ? (
        <section className="space-y-4" aria-label="Chi tiết tiến độ và phiên DAT từng học viên">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">Chi tiết &amp; các phiên DAT theo học viên</h2>
            <span className="text-sm text-slate-500">
              {filteredDetails.length} / {details.length} học viên
            </span>
          </div>
          {filteredDetails.length ? (
            filteredDetails.map((e) => (
              <details
                key={e.id}
                open={Boolean(q) || e.datSessions.length > 0}
                className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
              >
                <summary className="cursor-pointer text-base font-bold text-slate-900">
                  {e.student.user.name} — <span className="font-medium text-slate-600">{tenGoi(e)}</span>{" "}
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                    {e.datSessions.length} phiên
                  </span>
                </summary>
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <TheTienDoDat dat={e.dat} />
                  <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-500">Các phiên DAT</h3>
                  <DanhSachPhienDat sessions={e.datSessions} />
                </div>
              </details>
            ))
          ) : (
            <p className="rounded-xl border border-slate-200/80 bg-white p-5 text-sm text-slate-600">
              Không tìm thấy học viên nào khớp &ldquo;{query.trim()}&rdquo;.
            </p>
          )}
        </section>
      ) : null}
    </>
  );
}
