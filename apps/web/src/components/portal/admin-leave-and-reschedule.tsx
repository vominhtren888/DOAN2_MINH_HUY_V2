"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CalendarOff,
  CalendarSync,
  CheckCircle2,
  Clock,
  User,
  XCircle,
} from "lucide-react";
import { KhuVucDuyetDangKyLichDay, LichSuDuyetDangKyLichDay } from "@/components/portal/admin-schedule-requests";
import { type AdminAvailability, tenTrangThaiNghiPhep } from "@/lib/groupa";
import { dangKyDongBo, phatTinHieuDongBo } from "@/lib/live-sync";
import { slot } from "@/lib/practice";
import { type RescheduleRequest, tenTrangThaiDoiLich } from "@/lib/reschedule-requests";
import { call } from "@/lib/send";
import type { TeachingScheduleRequest } from "@/lib/teaching-schedule-requests";

type TabKey = "register" | "leave" | "reschedule";

function formatRpcError(msg: string): string {
  if (/lich_ranh_duyet|doi_lich_duyet|yeu_cau_doi_lich|schema cache|PGRST202/i.test(msg)) {
    return "Cơ sở dữ liệu Supabase chưa chạy migration 20270102153000_xin_nghi_duyet_va_doi_lich.sql. Vui lòng dán file SQL này vào Supabase SQL Editor và bấm Run để kích hoạt chức năng duyệt.";
  }
  return msg;
}

export function AdminScheduleHub({
  scheduleRequests,
  leaveRequests,
  rescheduleRequests,
  migrationMissing = false,
  initialTab,
}: {
  scheduleRequests: TeachingScheduleRequest[];
  leaveRequests: AdminAvailability[];
  rescheduleRequests: RescheduleRequest[];
  migrationMissing?: boolean;
  initialTab?: TabKey;
}) {
  const router = useRouter();
  const leaveOnly = useMemo(() => leaveRequests.filter((a) => a.type === "LEAVE"), [leaveRequests]);
  const pendingRegister = useMemo(() => scheduleRequests.filter((r) => r.status === "PENDING").length, [scheduleRequests]);
  const pendingLeave = useMemo(() => leaveOnly.filter((a) => (a.status ?? "PENDING") === "PENDING").length, [leaveOnly]);
  const pendingReschedule = useMemo(() => rescheduleRequests.filter((r) => r.status === "PENDING").length, [rescheduleRequests]);
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    if (initialTab) return initialTab;
    if (pendingRegister === 0 && pendingLeave > 0) return "leave";
    if (pendingRegister === 0 && pendingReschedule > 0) return "reschedule";
    return "register";
  });
  const [prevInitialTab, setPrevInitialTab] = useState<TabKey | undefined>(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab) setActiveTab(initialTab);
  }
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    return dangKyDongBo(() => {
      router.refresh();
    });
  }, [router]);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const el = document.getElementById(hash);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeTab]);

  return (
    <div className="space-y-4">
      {migrationMissing ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            <strong>Lưu ý đồng bộ cơ sở dữ liệu:</strong> Supabase Cloud chưa chạy file migration{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
              supabase/migrations/20270102153000_xin_nghi_duyet_va_doi_lich.sql
            </code>
            . Các nút duyệt đã hiển thị sẵn nhưng thao tác lưu duyệt nghỉ phép và hủy / dời lịch chỉ hoạt động sau khi chạy file SQL đó trong Supabase SQL Editor.
          </p>
        </div>
      ) : null}

      {toast ? (
        <div
          role={toast.type === "err" ? "alert" : "status"}
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold ${
            toast.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {toast.type === "ok" ? <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> : <AlertCircle className="size-4 shrink-0" aria-hidden="true" />}
            {toast.text}
          </span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer text-xs underline">
            Đóng
          </button>
        </div>
      ) : null}

      <div role="tablist" aria-label="Phân loại yêu cầu duyệt lịch" className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
        {([
          ["register", "Đăng ký lịch dạy", pendingRegister, CalendarCheck, "text-sign"],
          ["leave", "Xin nghỉ phép", pendingLeave, CalendarOff, "text-rose-600"],
          ["reschedule", "Hủy / Dời lịch", pendingReschedule, CalendarSync, "text-indigo-600"],
        ] as const).map(([key, label, count, Icon, iconCls]) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(key)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-bold transition-colors ${
                active ? "bg-white text-navy shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon className={`size-4 ${iconCls}`} aria-hidden="true" />
              {label}
              {count > 0 ? (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {activeTab === "register" ? (
        <div className="space-y-6">
          <KhuVucDuyetDangKyLichDay requests={scheduleRequests} title="Danh sách yêu cầu đăng ký lịch dạy" />
          <LichSuDuyetDangKyLichDay requests={scheduleRequests} />
        </div>
      ) : activeTab === "leave" ? (
        <DanhSachDuyetNghiPhep
          rows={leaveOnly}
          onToast={(type, text) => {
            setToast({ type, text });
            if (type === "ok") {
              phatTinHieuDongBo("leave-reviewed");
              router.refresh();
            }
          }}
        />
      ) : (
        <DanhSachDuyetDoiLich
          rows={rescheduleRequests}
          onToast={(type, text) => {
            setToast({ type, text });
            if (type === "ok") {
              phatTinHieuDongBo("schedule-change");
              router.refresh();
            }
          }}
        />
      )}
    </div>
  );
}

function DanhSachDuyetNghiPhep({
  rows,
  onToast,
}: {
  rows: AdminAvailability[];
  onToast: (type: "ok" | "err", text: string) => void;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState<string>("");

  async function review(id: number, action: "APPROVE" | "REJECT", note?: string) {
    setBusyId(id);
    const res = await call(`admin/teacher-availabilities/${id}/review`, { action, reviewNote: note || null }, "POST");
    setBusyId(null);
    if (res.error !== null) {
      onToast("err", formatRpcError(res.error));
      return;
    }
    setRejectingId(null);
    setRejectNote("");
    onToast(
      "ok",
      action === "APPROVE"
        ? `Đã duyệt đơn xin nghỉ phép #${id}. Hệ thống đã khóa không cho xếp lịch vào buổi này và thông báo cho giáo viên.`
        : `Đã từ chối đơn xin nghỉ phép #${id} và gửi lý do tới giáo viên.`,
    );
  }

  if (!rows.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center text-sm text-slate-500">
        Chưa có đơn xin nghỉ phép nào từ giáo viên.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((a) => {
        const status = a.status ?? "PENDING";
        const isPending = status === "PENDING";
        return (
          <article
            key={a.id}
            id={`nghi-${a.id}`}
            className={`scroll-mt-24 rounded-xl border p-4 shadow-2xs target:ring-2 target:ring-rose-500 ${
              isPending
                ? "border-amber-300 bg-amber-50/30"
                : status === "APPROVED"
                  ? "border-emerald-200 bg-white"
                  : "border-slate-200 bg-slate-50/60"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-slate-900">Đơn #{a.id}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800"
                        : status === "REJECTED"
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {status === "APPROVED" ? <CheckCircle2 className="size-3" /> : status === "REJECTED" ? <XCircle className="size-3" /> : <Clock className="size-3" />}
                    {tenTrangThaiNghiPhep[status]}
                  </span>
                </div>
                <p className="text-sm font-bold text-navy">{slot(a.startsAt, a.endsAt)}</p>
                <p className="inline-flex items-center gap-1 text-xs text-slate-700">
                  <User className="size-3.5 text-slate-400" aria-hidden="true" />
                  GV: <strong>{a.teacher?.user?.name ?? "—"}</strong>
                </p>
                {a.note ? <p className="text-xs text-slate-600">Lý do: {a.note}</p> : null}
                {a.reviewNote ? <p className="text-xs font-medium text-slate-600">Phản hồi Admin: {a.reviewNote}</p> : null}
              </div>

              {isPending ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === a.id}
                    onClick={() => void review(a.id, "APPROVE")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    Duyệt &amp; khóa lịch
                  </button>
                  <button
                    type="button"
                    disabled={busyId === a.id}
                    onClick={() => {
                      setRejectingId((prev) => (prev === a.id ? null : a.id));
                      setRejectNote("");
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    <XCircle className="size-4" aria-hidden="true" />
                    Từ chối
                  </button>
                </div>
              ) : null}
            </div>

            {isPending && rejectingId === a.id ? (
              <div className="mt-3 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50/70 p-3 sm:flex-row sm:items-end">
                <label className="block flex-1 text-xs font-bold text-red-900">
                  Lý do từ chối <span className="text-red-600">*</span>
                  <input
                    type="text"
                    maxLength={500}
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    placeholder="VD: Trùng đợt cao điểm sát hạch, vui lòng đổi buổi khác..."
                    className="mt-1 block w-full rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-normal text-slate-900 focus:border-red-400 focus:outline-none"
                  />
                </label>
                <button
                  type="button"
                  disabled={busyId === a.id || !rejectNote.trim()}
                  onClick={() => void review(a.id, "REJECT", rejectNote.trim())}
                  className="cursor-pointer rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  Xác nhận từ chối
                </button>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

function DanhSachDuyetDoiLich({
  rows,
  onToast,
}: {
  rows: RescheduleRequest[];
  onToast: (type: "ok" | "err", text: string) => void;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState<string>("");

  async function review(id: number, action: "APPROVE" | "REJECT", note?: string) {
    setBusyId(id);
    const res = await call(`admin/reschedule-requests/${id}/review`, { action, reviewNote: note || null }, "POST");
    setBusyId(null);
    if (res.error !== null) {
      onToast("err", formatRpcError(res.error));
      return;
    }
    setRejectingId(null);
    setRejectNote("");
    onToast(
      "ok",
      action === "APPROVE"
        ? `Đã duyệt dời lịch #${id}! Thời khóa biểu giáo viên & học viên đã tự động cập nhật và gửi thông báo.`
        : `Đã từ chối đơn dời lịch #${id} và báo lý do cho giáo viên.`,
    );
  }

  if (!rows.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center text-sm text-slate-500">
        Chưa có yêu cầu hủy / dời lịch nào từ giáo viên.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const isPending = r.status === "PENDING";
        const targetText =
          r.scheduleKind === "THEORY"
            ? `Lý thuyết lớp ${r.theory?.class?.code ?? ""}${r.theory?.room ? ` · ${r.theory.room}` : ""}`
            : `Thực hành/DAT · HV ${r.practice?.studentName ?? ""}${r.practice?.vehicle?.plate ? ` · Xe ${r.practice.vehicle.plate}` : ""}`;
        return (
          <article
            key={r.id}
            id={`doi-lich-${r.id}`}
            className={`scroll-mt-24 rounded-xl border p-4 shadow-2xs target:ring-2 target:ring-indigo-500 ${
              isPending
                ? "border-indigo-300 bg-indigo-50/25"
                : r.status === "APPROVED"
                  ? "border-emerald-200 bg-white"
                  : "border-slate-200 bg-slate-50/60"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-slate-900">Đơn #{r.id}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                    {r.scheduleKind === "THEORY" ? "Lý thuyết" : "Thực hành / DAT"}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      r.status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800"
                        : r.status === "REJECTED"
                          ? "bg-red-100 text-red-700"
                          : r.status === "CANCELLED"
                            ? "bg-slate-200 text-slate-700"
                            : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {tenTrangThaiDoiLich[r.status]}
                  </span>
                </div>

                <p className="text-xs font-semibold text-slate-800">
                  GV: <strong>{r.teacher.user.name}</strong> · {targetText}
                </p>

                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-500 line-through">{slot(r.oldStartsAt, r.oldEndsAt)}</span>
                  <ArrowRight className="size-3.5 text-indigo-600" aria-hidden="true" />
                  <span className="font-extrabold text-indigo-900">{slot(r.newStartsAt, r.newEndsAt)}</span>
                </div>

                <p className="text-xs text-slate-700">
                  <span className="font-semibold">Lý do:</span> {r.reason}
                </p>
                {r.reviewNote ? <p className="text-xs font-medium text-slate-600">Phản hồi Admin: {r.reviewNote}</p> : null}
              </div>

              {isPending ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => void review(r.id, "APPROVE")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    Duyệt &amp; cập nhật TKB
                  </button>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => {
                      setRejectingId((prev) => (prev === r.id ? null : r.id));
                      setRejectNote("");
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    <XCircle className="size-4" aria-hidden="true" />
                    Từ chối
                  </button>
                </div>
              ) : null}
            </div>

            {isPending && rejectingId === r.id ? (
              <div className="mt-3 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50/70 p-3 sm:flex-row sm:items-end">
                <label className="block flex-1 text-xs font-bold text-red-900">
                  Lý do từ chối <span className="text-red-600">*</span>
                  <input
                    type="text"
                    maxLength={500}
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    placeholder="VD: Khung giờ dời mới chưa phù hợp với học viên..."
                    className="mt-1 block w-full rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-normal text-slate-900 focus:border-red-400 focus:outline-none"
                  />
                </label>
                <button
                  type="button"
                  disabled={busyId === r.id || !rejectNote.trim()}
                  onClick={() => void review(r.id, "REJECT", rejectNote.trim())}
                  className="cursor-pointer rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  Xác nhận từ chối
                </button>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
