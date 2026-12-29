"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { CheckCircle2, CreditCard, FileText, Search, Wallet } from "lucide-react";
import { channelName, dateTime, vnd } from "@/lib/payments";
import { send } from "@/lib/send";

export type FinancialStudentRow = {
  registrationId: number;
  enrollmentId: number | null;
  code: string;
  fullName: string;
  phone: string;
  licenseClassCode: string;
  transmissionLabel: string;
  totalFee: number;
  paidAmount: number;
  debt: number;
  paid: boolean;
  latestPayment: {
    id: number;
    amount: number;
    channel: "PAYOS" | "CASH" | "BANK_TRANSFER";
    paidAt: string;
  } | null;
};

export type CourseRevenueGroup = {
  courseKey: string;
  classId: number | null;
  code: string;
  name: string;
  licenseClassCode: string;
  students: FinancialStudentRow[];
  paidCount: number;
  unpaidCount: number;
  payosRevenue: number;
  cashRevenue: number;
  totalRevenue: number;
};

export function BaoCaoTaiChinhClient({ groups }: { groups: CourseRevenueGroup[] }) {
  const router = useRouter();
  const [selectedKey, setSelectedKey] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [onlyTab, setOnlyTab] = useState<"ALL" | "PAID" | "UNPAID">("ALL");
  const [busyRegId, setBusyRegId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);

  const unpaidStudents = useMemo(
    () =>
      groups.flatMap((g) =>
        g.students
          .filter((s) => !s.paid)
          .map((s) => ({ ...s, courseCode: g.code })),
      ),
    [groups],
  );
  const [quickRegId, setQuickRegId] = useState<string>(() =>
    unpaidStudents[0] ? String(unpaidStudents[0].registrationId) : "",
  );
  const selectedQuickStudent =
    unpaidStudents.find((s) => String(s.registrationId) === quickRegId) ?? unpaidStudents[0] ?? null;

  const totals = useMemo(() => {
    let totalRevenue = 0;
    let payosRevenue = 0;
    let cashRevenue = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    for (const g of groups) {
      totalRevenue += g.totalRevenue;
      payosRevenue += g.payosRevenue;
      cashRevenue += g.cashRevenue;
      paidCount += g.paidCount;
      unpaidCount += g.unpaidCount;
    }
    return { totalRevenue, payosRevenue, cashRevenue, paidCount, unpaidCount };
  }, [groups]);

  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .trim();

  const visibleGroups = useMemo(() => {
    const q = norm(deferredQuery);
    return groups
      .filter((g) => selectedKey === "ALL" || g.courseKey === selectedKey)
      .map((g) => {
        const filteredStudents = g.students.filter((s) => {
          if (onlyTab === "PAID" && !s.paid) return false;
          if (onlyTab === "UNPAID" && s.paid) return false;
          if (!q) return true;
          return norm(`${s.fullName} ${s.code} ${s.phone} ${g.code} ${g.name}`).includes(q);
        });
        return { ...g, students: filteredStudents };
      })
      .filter((g) => g.students.length > 0 || (selectedKey === g.courseKey && !q));
  }, [groups, selectedKey, deferredQuery, onlyTab]);

  async function thuNhanh(s: FinancialStudentRow, method: "TIEN_MAT" | "CHUYEN_KHOAN") {
    const amt = s.debt > 0 ? s.debt : 2000;
    const methodLabel = method === "TIEN_MAT" ? "Tiền mặt tại trung tâm" : "Chuyển khoản";
    if (
      !window.confirm(
        `Xác nhận ${s.fullName} đã đóng ${vnd(amt)} (${methodLabel}) và cấp quyền đã thanh toán (mở đầy đủ chức năng học tập)?`,
      )
    ) {
      return;
    }
    setBusyRegId(s.registrationId);
    setMsg(null);
    const err = await send("admin/payments/cash", {
      registrationId: s.registrationId,
      option: "FULL",
      amount: amt,
      method,
      note:
        method === "TIEN_MAT"
          ? "Đóng tiền mặt trực tiếp tại trung tâm — Admin cấp quyền đã thanh toán & mở đầy đủ chức năng"
          : "Thu chuyển khoản tại quầy — Admin cấp quyền đã thanh toán & mở đầy đủ chức năng",
    });
    setBusyRegId(null);
    if (err) {
      setMsg({ text: err, err: true });
      return;
    }
    setMsg({
      text: `Đã xác nhận đóng ${methodLabel.toLowerCase()} (${vnd(amt)}) và cấp quyền đã thanh toán cho ${s.fullName} — tài khoản đã mở đầy đủ chức năng học tập!`,
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* 4 KPI tổng quan doanh thu */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-2xs">
          <p className="text-xs font-bold uppercase text-emerald-800">Tổng doanh thu toàn trung tâm</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-900">{vnd(totals.totalRevenue)}</p>
          <p className="mt-1 text-xs text-emerald-700">
            PayOS: {vnd(totals.payosRevenue)} · Quầy/CK: {vnd(totals.cashRevenue)}
          </p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 shadow-2xs">
          <p className="text-xs font-bold uppercase text-sky-800">Học viên đã hoàn thành</p>
          <p className="mt-1.5 text-2xl font-extrabold text-sky-900">{totals.paidCount}</p>
          <p className="mt-1 text-xs text-sky-700">Đóng toàn bộ học phí một lần (2.000đ)</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 shadow-2xs">
          <p className="text-xs font-bold uppercase text-amber-800">Học viên chưa đóng</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-900">{totals.unpaidCount}</p>
          <p className="mt-1 text-xs text-amber-700">Chờ đóng 2.000đ để mở khóa chức năng học tập</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-bold uppercase text-slate-500">Số khóa theo dõi</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{groups.length}</p>
          <p className="mt-1 text-xs text-slate-500">Phân tách doanh thu &amp; danh sách theo từng khóa</p>
        </div>
      </div>

      {/* Đóng tiền mặt ngoài trung tâm & Cấp quyền đã thanh toán mở đầy đủ chức năng */}
      <section className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-emerald-950">
              <CheckCircle2 className="size-5 text-emerald-600" aria-hidden="true" />
              Đóng tiền mặt tại trung tâm — Cấp quyền đã thanh toán
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Trường hợp học viên đóng học phí trực tiếp bằng tiền mặt ngoài trung tâm: chọn học viên chưa thanh toán rồi bấm{" "}
              <strong>Cấp quyền đã thanh toán</strong> để ghi nhận <code>PAID</code> và mở đầy đủ chức năng cho tài khoản học viên.
            </p>
          </div>
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
            Còn {unpaidStudents.length} HV chưa thanh toán
          </span>
        </div>

        {unpaidStudents.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <select
              aria-label="Chọn học viên đóng tiền mặt tại trung tâm"
              value={selectedQuickStudent ? String(selectedQuickStudent.registrationId) : ""}
              onChange={(e) => setQuickRegId(e.target.value)}
              className="min-w-[280px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800"
            >
              {unpaidStudents.map((s) => (
                <option key={s.registrationId} value={String(s.registrationId)}>
                  {s.fullName} ({s.code}) — {s.courseCode} · Chưa đóng {vnd(s.debt || 2000)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedQuickStudent || busyRegId === selectedQuickStudent.registrationId}
              onClick={() => selectedQuickStudent && void thuNhanh(selectedQuickStudent, "TIEN_MAT")}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-extrabold text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {selectedQuickStudent && busyRegId === selectedQuickStudent.registrationId
                ? "Đang cấp quyền..."
                : "Cấp quyền đã thanh toán (Tiền mặt)"}
            </button>
          </div>
        ) : (
          <p className="mt-3 text-xs font-semibold text-emerald-800">
            Tất cả học viên hiện tại đã hoàn tất học phí và được mở đầy đủ chức năng.
          </p>
        )}

        {msg ? (
          <div
            role="status"
            className={`mt-3 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
              msg.err
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-white text-emerald-800"
            }`}
          >
            {msg.text}
          </div>
        ) : null}
      </section>

      {/* Bảng tổng hợp doanh thu từng khóa */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Wallet className="size-5 text-[#0279b8]" aria-hidden="true" />
              Bảng tổng hợp doanh thu theo từng khóa học
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Bấm vào tên khóa để lọc nhanh danh sách học viên đã đóng / chưa đóng bên dưới.
            </p>
          </div>
          {selectedKey !== "ALL" ? (
            <button
              type="button"
              onClick={() => setSelectedKey("ALL")}
              className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Xem tất cả các khóa
            </button>
          ) : null}
        </div>
        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
              <tr>
                <th scope="col" className="px-3.5 py-2.5">Mã &amp; Tên khóa</th>
                <th scope="col" className="px-3.5 py-2.5">Hạng</th>
                <th scope="col" className="px-3.5 py-2.5">Đã đóng / Tổng HV</th>
                <th scope="col" className="px-3.5 py-2.5">PayOS</th>
                <th scope="col" className="px-3.5 py-2.5">Tiền mặt / CK</th>
                <th scope="col" className="px-3.5 py-2.5 text-right">Tổng doanh thu khóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {groups.map((g) => {
                const active = selectedKey === g.courseKey;
                return (
                  <tr
                    key={g.courseKey}
                    onClick={() => setSelectedKey(active ? "ALL" : g.courseKey)}
                    className={`cursor-pointer transition-colors ${active ? "bg-sky-50/80" : "hover:bg-slate-50/80"}`}
                  >
                    <td className="px-3.5 py-2.5">
                      <p className="font-bold text-[#0b3c59]">{g.code}</p>
                      <p className="text-xs text-slate-500">{g.name}</p>
                    </td>
                    <td className="px-3.5 py-2.5 text-xs font-bold text-slate-700">{g.licenseClassCode || "—"}</td>
                    <td className="px-3.5 py-2.5 text-xs font-semibold">
                      <span className="text-emerald-700">{g.paidCount} đã đóng</span>
                      <span className="text-slate-400"> / {g.students.length} HV</span>
                      {g.unpaidCount > 0 ? (
                        <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {g.unpaidCount} chưa đóng
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3.5 py-2.5 text-xs text-slate-700">{vnd(g.payosRevenue)}</td>
                    <td className="px-3.5 py-2.5 text-xs text-slate-700">{vnd(g.cashRevenue)}</td>
                    <td className="px-3.5 py-2.5 text-right font-extrabold text-emerald-700">{vnd(g.totalRevenue)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bộ lọc tìm kiếm danh sách học viên theo từng khóa */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs font-bold text-slate-700">
            Chọn khóa học
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="mt-1 block min-w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            >
              <option value="ALL">Tất cả các khóa ({groups.length})</option>
              {groups.map((g) => (
                <option key={g.courseKey} value={g.courseKey}>
                  {g.code} — {g.name} ({vnd(g.totalRevenue)})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Tìm học viên
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tên, mã hồ sơ, SĐT..."
                className="w-60 rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-8 text-sm font-normal"
              />
            </div>
          </label>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {([
            ["ALL", "Tất cả"],
            ["PAID", "Đã đóng (2.000đ)"],
            ["UNPAID", "Chưa đóng"],
          ] as const).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setOnlyTab(val)}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold ${
                onlyTab === val ? "bg-[#0b3c59] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {msg ? (
        <div
          role={msg.err ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm font-semibold ${
            msg.err
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {msg.text}
        </div>
      ) : null}

      {/* Danh sách học viên đã đóng / chưa đóng chia theo từng khóa */}
      <div className="space-y-5">
        {visibleGroups.map((g) => (
          <section key={g.courseKey} className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {g.code} — {g.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Đã đóng: <strong className="text-emerald-700">{g.paidCount} HV</strong> · Chưa đóng:{" "}
                  <strong className="text-amber-700">{g.unpaidCount} HV</strong>
                </p>
              </div>
              <div className="rounded-lg bg-emerald-50 px-3 py-1.5 text-right ring-1 ring-emerald-200">
                <p className="text-[11px] font-semibold text-emerald-700">Doanh thu khóa này</p>
                <p className="text-base font-extrabold text-emerald-900">{vnd(g.totalRevenue)}</p>
              </div>
            </div>

            {g.students.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-white text-xs font-bold uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-2.5">Học viên &amp; Mã hồ sơ</th>
                      <th scope="col" className="px-4 py-2.5">Hạng / Hộp số</th>
                      <th scope="col" className="px-4 py-2.5">Trạng thái</th>
                      <th scope="col" className="px-4 py-2.5">Số tiền đã đóng</th>
                      <th scope="col" className="px-4 py-2.5">Kênh &amp; Thời điểm</th>
                      <th scope="col" className="px-4 py-2.5 text-right">Biên nhận / Thu phí</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {g.students.map((s) => (
                      <tr key={s.registrationId} className="hover:bg-slate-50/60">
                        <td className="px-4 py-2.5">
                          <p className="font-bold text-slate-900">{s.fullName}</p>
                          <p className="text-xs text-slate-500">
                            {s.code} {s.phone ? `· ${s.phone}` : ""}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">
                          Hạng {s.licenseClassCode} · {s.transmissionLabel}
                        </td>
                        <td className="px-4 py-2.5">
                          {s.paid ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                              <CheckCircle2 className="size-3" aria-hidden="true" />
                              Đã đóng đủ
                            </span>
                          ) : (
                            <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
                              Chưa đóng ({vnd(s.debt || 2000)})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">{vnd(s.paidAmount)}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {s.latestPayment ? (
                            <>
                              <span className="font-semibold">
                                {s.latestPayment.channel === "BANK_TRANSFER"
                                  ? "Chuyển khoản"
                                  : channelName[s.latestPayment.channel]}
                              </span>
                              <span className="block text-slate-400">
                                {dateTime.format(new Date(s.latestPayment.paidAt))}
                              </span>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs">
                          {s.paid && s.latestPayment ? (
                            <div className="inline-flex items-center gap-3">
                              <Link
                                href={`/admin/payments/receipts/${s.latestPayment.id}`}
                                className="font-semibold text-[#0279b8] underline"
                              >
                                Xem biên nhận
                              </Link>
                              <a
                                href={`/api/payments/invoice?paymentId=${s.latestPayment.id}`}
                                className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
                              >
                                <FileText className="size-3.5" aria-hidden="true" />
                                PDF
                              </a>
                            </div>
                          ) : (
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={busyRegId === s.registrationId}
                                onClick={() => void thuNhanh(s, "TIEN_MAT")}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                                Cấp quyền đã thanh toán (TM)
                              </button>
                              <button
                                type="button"
                                disabled={busyRegId === s.registrationId}
                                onClick={() => void thuNhanh(s, "CHUYEN_KHOAN")}
                                className="cursor-pointer rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-100 disabled:opacity-50"
                              >
                                Thu CK
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-5 py-6 text-center text-sm text-slate-500">Không có học viên nào khớp bộ lọc.</p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
