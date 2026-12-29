"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Clock, ExternalLink, History, Layers, Search, X } from "lucide-react";
import { BangTienDoDat, DanhSachPhienDat, TheTienDoDat, tenGoi } from "@/components/portal/dat";
import { input } from "@/components/portal/form";
import type { DatEnrollment, DatEnrollmentDetail } from "@/lib/dat";

export type StudentOption = { id: number; label: string };

export type DatCohortInfo = {
  key: string;
  label: string;
  orderNum: number;
};

export type DatHistoryItem = {
  id: number;
  enrollmentId: number;
  studentName: string;
  cohortLabel: string;
  packageLabel: string;
  km: number;
  durationMinutes: number;
  nightMinutes: number;
  source: DatEnrollmentDetail["datSessions"][number]["source"];
  verification: DatEnrollmentDetail["datSessions"][number]["verification"];
  enteredAt: string;
  startedAt: string;
  vehiclePlate: string | null;
};

function fmtVnDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function fmtMinutes(mins: number): string {
  if (mins <= 0) return "0 phút";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} phút`;
  if (m === 0) return `${h} giờ`;
  return `${h}g ${m}p`;
}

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
  onValueChange,
}: {
  name?: string;
  label: string;
  options: StudentOption[];
  selectClassName: string;
  onValueChange?: (value: string) => void;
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

  const handleChange = (val: string) => {
    setSelectedId(val);
    onValueChange?.(val);
  };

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
          onChange={(e) => handleChange(e.target.value)}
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
  studentHrefPrefix,
  recentHistory,
  cohortByEnroll,
  lastEnteredAtByEnroll,
}: {
  rows: DatEnrollment[];
  details?: DatEnrollmentDetail[];
  heading?: string;
  studentHrefPrefix?: string;
  recentHistory?: DatHistoryItem[];
  cohortByEnroll?: Record<number, DatCohortInfo>;
  lastEnteredAtByEnroll?: Record<number, string>;
}) {
  const [query, setQuery] = useState("");
  const [selectedCohortKey, setSelectedCohortKey] = useState<string>("ALL");
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const deferredQuery = useDeferredValue(query);
  const q = normalizeVi(deferredQuery.trim());

  useEffect(() => {
    if (selectedId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

  const cohortTabs = useMemo(() => {
    if (!cohortByEnroll) return [];
    const map = new Map<string, { key: string; label: string; orderNum: number; count: number }>();
    for (const r of rows) {
      const c = cohortByEnroll[r.id] ?? { key: "chua-xep-khoa", label: "Chưa xếp khóa", orderNum: -1 };
      const cur = map.get(c.key) ?? { ...c, count: 0 };
      cur.count += 1;
      map.set(c.key, cur);
    }
    return [...map.values()].sort((a, b) =>
      b.orderNum !== a.orderNum ? b.orderNum - a.orderNum : b.label.localeCompare(a.label, "vi"),
    );
  }, [rows, cohortByEnroll]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (selectedCohortKey !== "ALL" && cohortByEnroll) {
        const cKey = cohortByEnroll[r.id]?.key ?? "chua-xep-khoa";
        if (cKey !== selectedCohortKey) return false;
      }
      if (!q) return true;
      const cohortLabel = cohortByEnroll?.[r.id]?.label ?? "";
      return normalizeVi(`${r.student.user.name} ${tenGoi(r)} ${cohortLabel} #${r.id}`).includes(q);
    });
  }, [rows, q, selectedCohortKey, cohortByEnroll]);

  const filteredDetails = useMemo(() => {
    if (!details) return undefined;
    return details.filter((d) => {
      if (selectedCohortKey !== "ALL" && cohortByEnroll) {
        const cKey = cohortByEnroll[d.id]?.key ?? "chua-xep-khoa";
        if (cKey !== selectedCohortKey) return false;
      }
      if (!q) return true;
      const cohortLabel = cohortByEnroll?.[d.id]?.label ?? "";
      return normalizeVi(`${d.student.user.name} ${tenGoi(d)} ${cohortLabel} #${d.id}`).includes(q);
    });
  }, [details, q, selectedCohortKey, cohortByEnroll]);

  const groupedDetailsByCohort = useMemo(() => {
    if (!filteredDetails || !cohortByEnroll) return null;
    const map = new Map<string, { info: DatCohortInfo; items: DatEnrollmentDetail[] }>();
    for (const d of filteredDetails) {
      const info = cohortByEnroll[d.id] ?? { key: "chua-xep-khoa", label: "Chưa xếp khóa", orderNum: -1 };
      const cur = map.get(info.key);
      if (cur) cur.items.push(d);
      else map.set(info.key, { info, items: [d] });
    }
    return [...map.values()].sort((a, b) =>
      b.info.orderNum !== a.info.orderNum
        ? b.info.orderNum - a.info.orderNum
        : b.info.label.localeCompare(a.info.label, "vi"),
    );
  }, [filteredDetails, cohortByEnroll]);

  const selectedDetail = useMemo(
    () => (selectedId !== null && details ? details.find((d) => d.id === selectedId) ?? null : null),
    [selectedId, details],
  );

  const canSelectDetail = Boolean(details?.length);
  const visibleHistory = recentHistory
    ? showAllHistory
      ? recentHistory
      : recentHistory.slice(0, 6)
    : [];

  return (
    <>
      {recentHistory && recentHistory.length > 0 ? (
        <section className="rounded-xl border border-sky-200/80 bg-white p-5 shadow-sm" aria-labelledby="lich-su-nhap-dat">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700 ring-1 ring-sky-200">
                <History className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h2 id="lich-su-nhap-dat" className="text-base font-bold text-slate-900">
                  Lịch sử nhập DAT gần đây ({recentHistory.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Mới nhập nhất hiện lên đầu · Học viên vừa cập nhật cũng được tự động đẩy lên đầu bảng bên dưới.
                </p>
              </div>
            </div>
            {recentHistory.length > 6 ? (
              <button
                type="button"
                onClick={() => setShowAllHistory((v) => !v)}
                className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                {showAllHistory ? "Thu gọn" : `Xem tất cả (${recentHistory.length})`}
              </button>
            ) : null}
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2">Thời gian nhập</th>
                  <th className="px-3 py-2">Học viên</th>
                  <th className="px-3 py-2">Khóa</th>
                  <th className="px-3 py-2 text-right">Quãng đường</th>
                  <th className="px-3 py-2">Giờ lái / Đêm</th>
                  <th className="px-3 py-2">Nguồn &amp; Trạng thái</th>
                  <th className="px-3 py-2 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {visibleHistory.map((h, idx) => (
                  <tr key={h.id} className={idx === 0 ? "bg-emerald-50/45" : "hover:bg-slate-50/70"}>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3 text-slate-400" aria-hidden="true" />
                        {fmtVnDateTime(h.enteredAt)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-bold text-slate-900">
                      {h.studentName}
                      {idx === 0 ? (
                        <span className="ml-1.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          Mới nhất
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{h.cohortLabel}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-slate-900">
                      {h.km.toLocaleString("vi-VN")} km
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                      {fmtMinutes(h.durationMinutes)}
                      {h.nightMinutes > 0 ? (
                        <span className="ml-1 text-indigo-700">({fmtMinutes(h.nightMinutes)} đêm)</span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          h.verification === "VERIFIED"
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                        }`}
                      >
                        {h.source === "MANUAL" ? "Nhập tay" : "Đồng bộ"} ·{" "}
                        {h.verification === "VERIFIED" ? "Đã xác minh" : "Chờ duyệt"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      {canSelectDetail ? (
                        <button
                          type="button"
                          onClick={() => setSelectedId(h.enrollmentId)}
                          className="cursor-pointer rounded border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-bold text-[#0279b8] hover:bg-sky-100"
                        >
                          Xem
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">{heading}</h2>
            <p className="text-xs text-slate-500">
              Hiển thị {filteredRows.length} / {rows.length} học viên
              {lastEnteredAtByEnroll ? " · Học viên vừa nhập DAT xếp lên đầu bảng" : ""}
              {query.trim() ? ` · khớp "${query.trim()}"` : ""}
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên học viên, khóa, hạng xe..."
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

        {cohortTabs.length > 1 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setSelectedCohortKey("ALL")}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                selectedCohortKey === "ALL"
                  ? "bg-[#0279b8] text-white shadow-2xs"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Tất cả ({rows.length})
            </button>
            {cohortTabs.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setSelectedCohortKey(c.key)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                  selectedCohortKey === c.key
                    ? "bg-[#0279b8] text-white shadow-2xs"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {c.label} ({c.count})
              </button>
            ))}
          </div>
        ) : null}

        {filteredRows.length ? (
          <BangTienDoDat
            rows={filteredRows}
            onSelectDetail={canSelectDetail ? (id) => setSelectedId(id) : undefined}
          />
        ) : (
          <p className="mt-6 text-sm text-slate-600">
            {rows.length ? "Không tìm thấy học viên nào khớp từ khóa." : "Chưa có học viên nào."}
          </p>
        )}
      </div>

      {filteredDetails && details?.length ? (
        <section className="space-y-5" aria-label="Chi tiết tiến độ và phiên DAT từng học viên theo khóa">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              {groupedDetailsByCohort ? "Danh sách học viên & phiên DAT chia theo khóa" : "Chi tiết & các phiên DAT theo học viên"}
            </h2>
            <span className="text-sm text-slate-500">
              {filteredDetails.length} / {details.length} học viên
            </span>
          </div>
          {groupedDetailsByCohort ? (
            groupedDetailsByCohort.length ? (
              groupedDetailsByCohort.map((group) => {
                const doneInGroup = group.items.filter((x) => x.dat.counted.done).length;
                return (
                  <div key={group.info.key} className="space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex size-7 items-center justify-center rounded-lg bg-[#0b3c59] text-white">
                          <Layers className="size-3.5" aria-hidden="true" />
                        </span>
                        <h3 className="text-base font-extrabold text-slate-900">{group.info.label}</h3>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
                          {group.items.length} học viên
                        </span>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                        Đạt chuẩn DAT: {doneInGroup} / {group.items.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {group.items.map((e) => {
                        const lastAt = lastEnteredAtByEnroll?.[e.id];
                        return (
                          <details
                            key={e.id}
                            open={Boolean(q)}
                            className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs"
                          >
                            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm font-bold text-slate-900">
                              <span className="flex flex-wrap items-center gap-1.5">
                                <span>{e.student.user.name}</span>
                                <span className="font-medium text-slate-500">— {tenGoi(e)}</span>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                                  {e.datSessions.length} phiên
                                </span>
                                {lastAt ? (
                                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                                    Cập nhật: {fmtVnDateTime(lastAt)}
                                  </span>
                                ) : null}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  e.dat.counted.done ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
                                }`}
                              >
                                {e.dat.counted.done ? "Đủ mốc" : "Chưa đủ"}
                              </span>
                            </summary>
                            <div className="mt-4 border-t border-slate-100 pt-4">
                              <TheTienDoDat dat={e.dat} />
                              <h4 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-500">Các phiên DAT</h4>
                              <DanhSachPhienDat sessions={e.datSessions} />
                            </div>
                          </details>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="rounded-xl border border-slate-200/80 bg-white p-5 text-sm text-slate-600">
                Không tìm thấy học viên nào khớp &ldquo;{query.trim()}&rdquo;.
              </p>
            )
          ) : filteredDetails.length ? (
            filteredDetails.map((e) => (
              <details
                key={e.id}
                open={Boolean(q)}
                className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
              >
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-base font-bold text-slate-900">
                  <span>
                    {e.student.user.name} — <span className="font-medium text-slate-600">{tenGoi(e)}</span>{" "}
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                      {e.datSessions.length} phiên
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      e.dat.counted.done ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {e.dat.counted.done ? "Đủ mốc" : "Chưa đủ"}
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

      {/* Modal xem chi tiết tiến độ & các phiên DAT của 1 học viên */}
      {selectedDetail ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dat-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="dat-modal-title" className="text-xl font-extrabold text-slate-900">
                    {selectedDetail.student.user.name}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      selectedDetail.dat.counted.done
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    }`}
                  >
                    {selectedDetail.dat.counted.done ? "Đủ mốc DAT" : "Chưa đủ mốc"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {tenGoi(selectedDetail)} · {selectedDetail.datSessions.length} phiên DAT
                </p>
              </div>
              <div className="flex items-center gap-2">
                {studentHrefPrefix ? (
                  <Link
                    href={`${studentHrefPrefix}/${selectedDetail.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-[#0279b8] hover:bg-sky-100"
                  >
                    Hồ sơ học viên
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Đóng chi tiết DAT"
                  className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4">
              <TheTienDoDat dat={selectedDetail.dat} />
              <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-500">
                Lịch sử các phiên chạy DAT ({selectedDetail.datSessions.length})
              </h3>
              <DanhSachPhienDat sessions={selectedDetail.datSessions} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
