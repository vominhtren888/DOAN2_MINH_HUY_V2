"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { type Course, courseName, dateTime, type Status, tenTrangThai } from "@/lib/admissions";

export type RegistrationListItem = {
  id: number;
  code: string;
  fullName: string;
  phone: string;
  status: Status;
  createdAt: string;
  course: Course;
};

type FilterTab = "ALL" | "NEW" | "DOCS_RECEIVED" | "ENROLLED" | "CLOSED";

const NEW_STATUSES: Status[] = ["NEW", "CONSULTED", "DOCUMENTS_PENDING"];
const DOCS_RECEIVED_STATUSES: Status[] = ["DOCUMENTS_RECEIVED"];
const ENROLLED_STATUSES: Status[] = ["APPROVED", "ASSIGNED"];
const CLOSED_STATUSES: Status[] = ["REJECTED", "CANCELLED"];

const STATUS_BADGE: Record<Status, string> = {
  NEW: "bg-amber-100 text-amber-800",
  CONSULTED: "bg-amber-100 text-amber-800",
  DOCUMENTS_PENDING: "bg-orange-100 text-orange-800",
  DOCUMENTS_RECEIVED: "bg-sky-100 text-sky-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  ASSIGNED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-slate-200 text-slate-700",
};

export function DanhSachHoSoDangKy({ items }: { items: RegistrationListItem[] }) {
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [licenseFilter, setLicenseFilter] = useState<"ALL" | "B" | "C1">("ALL");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    let newly = 0;
    let docsReceived = 0;
    let enrolled = 0;
    let closed = 0;
    for (const r of items) {
      if (NEW_STATUSES.includes(r.status)) newly += 1;
      else if (DOCS_RECEIVED_STATUSES.includes(r.status)) docsReceived += 1;
      else if (ENROLLED_STATUSES.includes(r.status)) enrolled += 1;
      else if (CLOSED_STATUSES.includes(r.status)) closed += 1;
    }
    return { all: items.length, newly, docsReceived, enrolled, closed };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((r) => {
      if (tab === "NEW" && !NEW_STATUSES.includes(r.status)) return false;
      if (tab === "DOCS_RECEIVED" && !DOCS_RECEIVED_STATUSES.includes(r.status)) return false;
      if (tab === "ENROLLED" && !ENROLLED_STATUSES.includes(r.status)) return false;
      if (tab === "CLOSED" && !CLOSED_STATUSES.includes(r.status)) return false;
      if (licenseFilter !== "ALL" && r.course.licenseClassCode !== licenseFilter) return false;
      if (q) {
        const hay = `${r.code} ${r.fullName} ${r.phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, tab, licenseFilter, query]);

  const tabs: { key: FilterTab; label: string; count: number; show?: boolean }[] = [
    { key: "ALL", label: "Tất cả", count: counts.all },
    { key: "NEW", label: "Mới đăng ký", count: counts.newly },
    { key: "DOCS_RECEIVED", label: "Đã nộp đủ hồ sơ", count: counts.docsReceived },
    { key: "ENROLLED", label: "Đã đăng ký và học", count: counts.enrolled },
    { key: "CLOSED", label: "Từ chối / Đã hủy", count: counts.closed, show: counts.closed > 0 },
  ];

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Danh sách hồ sơ đăng ký ({filtered.length}/{items.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Bấm vào mã hồ sơ để giải mã CCCD, kiểm tra trùng, xác minh 3 loại giấy tờ, duyệt và cấp tài khoản/xếp khóa.
          </p>
        </div>
      </div>

      {/* Thanh bộ lọc trạng thái + hạng + tìm kiếm */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Lọc hồ sơ đăng ký">
          {tabs
            .filter((t) => t.show !== false)
            .map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#0b3c59] text-white shadow-xs"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                      active ? "bg-white/20 text-white" : "bg-white text-slate-600"
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo hạng bằng"
            value={licenseFilter}
            onChange={(e) => setLicenseFilter(e.target.value as "ALL" | "B" | "C1")}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0279b8] focus:outline-none"
          >
            <option value="ALL">Tất cả hạng</option>
            <option value="B">Hạng B</option>
            <option value="C1">Hạng C1</option>
          </select>

          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 size-3.5 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm mã, họ tên, SĐT..."
              className="w-52 rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#0279b8] focus:outline-none"
            />
          </label>
        </div>
      </div>

      {filtered.length ? (
        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[680px] !animate-none text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
              <tr>
                <th scope="col" className="px-3.5 py-2.5">Mã hồ sơ</th>
                <th scope="col" className="px-3.5 py-2.5">Họ tên</th>
                <th scope="col" className="px-3.5 py-2.5">Số điện thoại</th>
                <th scope="col" className="px-3.5 py-2.5">Khóa quan tâm</th>
                <th scope="col" className="px-3.5 py-2.5">Trạng thái</th>
                <th scope="col" className="px-3.5 py-2.5">Ngày gửi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-3.5 py-2.5">
                    <Link href={`/admin/registrations/${r.id}`} className="font-bold text-[#0279b8] underline">
                      {r.code}
                    </Link>
                  </td>
                  <td className="px-3.5 py-2.5 font-semibold text-slate-900">{r.fullName}</td>
                  <td className="px-3.5 py-2.5 text-slate-700">{r.phone}</td>
                  <td className="px-3.5 py-2.5 text-xs text-slate-700">{courseName(r.course)}</td>
                  <td className="px-3.5 py-2.5 text-xs">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 font-bold ${STATUS_BADGE[r.status]}`}
                    >
                      {tenTrangThai[r.status]}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-xs text-slate-500">{dateTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500">Không có hồ sơ đăng ký nào khớp bộ lọc hiện tại.</p>
      )}
    </section>
  );
}
