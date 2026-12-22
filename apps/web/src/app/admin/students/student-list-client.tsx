"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Printer, Search } from "lucide-react";

export type StudentListRow = {
  id: number;
  name: string;
  classCode: string;
  className: string;
  cohortKey: string;
  cohortLabel: string;
  licenseClassCode: string;
  transmissionLabel: string;
  statusLabel: string;
};

export function DanhSachHocVienTheoKhoa({ rows }: { rows: StudentListRow[] }) {
  const [selectedCohort, setSelectedCohort] = useState("");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const cohorts = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const r of rows) {
      const cur = map.get(r.cohortKey) ?? { key: r.cohortKey, label: r.cohortLabel, count: 0 };
      cur.count += 1;
      map.set(r.cohortKey, cur);
    }
    return [...map.values()].sort((a, b) => b.label.localeCompare(a.label, "vi"));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = deferredQuery
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .trim();
    return rows.filter((r) => {
      if (selectedCohort && r.cohortKey !== selectedCohort) return false;
      if (!q) return true;
      const hay = `${r.name} ${r.classCode} ${r.className} ${r.cohortLabel} ${r.id}`
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/đ/gi, "d")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, selectedCohort, deferredQuery]);

  const grouped = useMemo(() => {
    const map = new Map<string, { key: string; label: string; items: StudentListRow[] }>();
    for (const r of filtered) {
      const cur = map.get(r.cohortKey) ?? { key: r.cohortKey, label: r.cohortLabel, items: [] };
      cur.items.push(r);
      map.set(r.cohortKey, cur);
    }
    return [...map.values()].sort((a, b) => b.label.localeCompare(a.label, "vi"));
  }, [filtered]);

  const activeLabel = selectedCohort
    ? cohorts.find((c) => c.key === selectedCohort)?.label ?? "Đã chọn"
    : "Tất cả các khóa";

  const printDate = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="mt-6 space-y-5">
      {/* Thanh lọc & nút In (ẩn khi in) */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm print:hidden">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-sm font-semibold text-slate-700">
            Chọn khóa học
            <select
              value={selectedCohort}
              onChange={(e) => setSelectedCohort(e.target.value)}
              className="mt-1 block min-w-52 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            >
              <option value="">Tất cả các khóa ({rows.length})</option>
              {cohorts.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label} ({c.count})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Tìm học viên
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tên học viên, mã lớp..."
                className="block w-60 rounded-md border border-slate-300 bg-white py-2 pr-3 pl-8 text-sm font-normal"
              />
            </div>
          </label>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
        >
          <Printer className="size-4" aria-hidden="true" />
          In danh sách ({filtered.length} HV)
        </button>
      </div>

      {/* Tiêu đề trang in (chỉ hiện khi in) */}
      <div className="hidden text-center print:block">
        <p className="text-sm font-bold uppercase tracking-wide">TRUNG TÂM ĐÀO TẠO LÁI XE Ô TÔ MINH HUY</p>
        <h2 className="mt-1 text-xl font-extrabold uppercase">DANH SÁCH HỌC VIÊN — {activeLabel}</h2>
        <p className="mt-1 text-xs">
          Ngày in: {printDate} · Tổng số học viên: {filtered.length}
        </p>
      </div>

      {/* Danh sách theo nhóm khóa */}
      {grouped.length ? (
        <div className="space-y-5">
          {grouped.map((g) => (
            <section
              key={g.key}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 print:bg-white print:px-0">
                <h3 className="text-base font-bold text-slate-900">{g.label}</h3>
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-800 print:border print:border-slate-400 print:bg-white print:text-black">
                  {g.items.length} học viên
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-navy text-xs uppercase tracking-wide text-slate-600 print:text-black">
                      <th scope="col" className="p-2.5">STT</th>
                      <th scope="col" className="p-2.5">Mã GD</th>
                      <th scope="col" className="p-2.5">Họ tên</th>
                      <th scope="col" className="p-2.5">Lớp / Khóa</th>
                      <th scope="col" className="p-2.5">Hạng</th>
                      <th scope="col" className="p-2.5">Loại số</th>
                      <th scope="col" className="p-2.5">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((e, idx) => (
                      <tr key={e.id} className="border-b border-slate-200 align-top">
                        <td className="p-2.5 text-slate-500">{idx + 1}</td>
                        <td className="p-2.5">{e.id}</td>
                        <td className="p-2.5 font-semibold text-slate-900">{e.name}</td>
                        <td className="p-2.5">{e.classCode ? `${e.classCode} – ${e.className}` : "Chưa xếp khóa"}</td>
                        <td className="p-2.5">{e.licenseClassCode}</td>
                        <td className="p-2.5">{e.transmissionLabel}</td>
                        <td className="p-2.5">{e.statusLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Không có học viên nào khớp bộ lọc.
        </p>
      )}

      {/* Chữ ký khi in */}
      <div className="hidden grid-cols-2 pt-8 text-center text-sm print:grid">
        <div>
          <p className="font-bold">NGƯỜI LẬP DANH SÁCH</p>
          <p className="mt-16 text-xs italic">(Ký và ghi rõ họ tên)</p>
        </div>
        <div>
          <p className="font-bold">GIÁM ĐỐC TRUNG TÂM</p>
          <p className="mt-16 text-xs italic">(Ký, đóng dấu)</p>
        </div>
      </div>
    </div>
  );
}
