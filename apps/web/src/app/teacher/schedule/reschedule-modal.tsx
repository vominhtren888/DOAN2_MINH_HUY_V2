"use client";

import { useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, CalendarSync, CheckCircle2, Loader2, Send, X } from "lucide-react";
import { phatTinHieuDongBo } from "@/lib/live-sync";
import type { RescheduleCheckResult, ScheduleKindReschedule } from "@/lib/reschedule-requests";
import { call } from "@/lib/send";
import { ghepGioVietNam } from "@/lib/teaching-schedule-requests";

export type RescheduleTarget = {
  scheduleKind: ScheduleKindReschedule;
  scheduleId: number;
  label: string;
  title: string;
  oldDateYmd: string;
  oldTimeRange: string;
  locationOrVehicle: string;
};

function formatRescheduleError(msg: string): string {
  if (/doi_lich_|yeu_cau_doi_lich|schema cache|PGRST202/i.test(msg)) {
    return "Cơ sở dữ liệu Supabase chưa chạy migration 20270102153000_xin_nghi_duyet_va_doi_lich.sql. Vui lòng chạy file SQL đó trong Supabase SQL Editor để kích hoạt chức năng hủy / dời lịch.";
  }
  return msg;
}

const QUICK_SHIFTS = [
  { label: "Sáng (08:00–10:30)", start: "08:00", end: "10:30" },
  { label: "Chiều (14:00–16:30)", start: "14:00", end: "16:30" },
  { label: "Tối (18:30–20:30)", start: "18:30", end: "20:30" },
] as const;

export function RescheduleModal({
  target,
  todayYmd,
  onClose,
  onSubmitted,
}: {
  target: RescheduleTarget;
  todayYmd: string;
  onClose: () => void;
  onSubmitted: (message: string) => void;
}) {
  const [newDate, setNewDate] = useState<string>(() => (target.oldDateYmd >= todayYmd ? target.oldDateYmd : todayYmd));
  const [startTime, setStartTime] = useState<string>("14:00");
  const [endTime, setEndTime] = useState<string>("16:30");
  const [reason, setReason] = useState<string>("");
  const [checking, setChecking] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<RescheduleCheckResult | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const validTimeRange = Boolean(newDate && startTime && endTime && endTime > startTime);

  // Debounce 300ms để không dội request khi giáo viên đang chọn ngày/giờ
  useEffect(() => {
    if (!validTimeRange) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setChecking(true);
      const res = await call<RescheduleCheckResult>(
        "teacher/reschedule-requests/check",
        {
          scheduleKind: target.scheduleKind,
          scheduleId: target.scheduleId,
          newStartsAt: ghepGioVietNam(newDate, startTime),
          newEndsAt: ghepGioVietNam(newDate, endTime),
        },
        "POST",
      );
      if (cancelled) return;
      setChecking(false);
      if (res.error === null) setCheckResult(res.data);
      else setCheckResult({ canReschedule: false, errors: [formatRescheduleError(res.error)], warnings: [], isNightSession: false });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [validTimeRange, target.scheduleKind, target.scheduleId, newDate, startTime, endTime]);

  const activeCheck = validTimeRange ? checkResult : null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!newDate || !startTime || !endTime || endTime <= startTime) {
      setError("Vui lòng chọn ngày và khung giờ mới hợp lệ (giờ kết thúc sau giờ bắt đầu).");
      return;
    }
    if (!reason.trim()) {
      setError("Vui lòng nhập lý do xin hủy / dời lịch.");
      return;
    }
    if (activeCheck && !activeCheck.canReschedule) {
      setError(activeCheck.errors[0] ?? "Khung giờ dời mới chưa hợp lệ.");
      return;
    }

    setSubmitting(true);
    const res = await call(
      "teacher/reschedule-requests",
      {
        scheduleKind: target.scheduleKind,
        scheduleId: target.scheduleId,
        newStartsAt: ghepGioVietNam(newDate, startTime),
        newEndsAt: ghepGioVietNam(newDate, endTime),
        reason: reason.trim(),
      },
      "POST",
    );
    setSubmitting(false);
    if (res.error !== null) {
      setError(formatRescheduleError(res.error));
      return;
    }

    phatTinHieuDongBo("reschedule-created");
    onSubmitted(`Đã gửi yêu cầu dời buổi "${target.title}" sang ${newDate} (${startTime}–${endTime}), đang chờ Admin duyệt.`);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 id="reschedule-modal-title" className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <CalendarSync className="size-5 text-sign" aria-hidden="true" />
              Xin hủy / dời lịch dạy
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Chủ động chọn ngày &amp; khung giờ dạy mới. Sau khi Admin duyệt, hệ thống tự cập nhật TKB và báo học viên.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Thông tin buổi cũ */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <p className="font-bold text-slate-500 uppercase">Buổi dạy hiện tại</p>
          <p className="mt-1 text-sm font-extrabold text-slate-900">
            {target.label} — {target.title}
          </p>
          <p className="mt-0.5 font-semibold text-slate-700">
            Ngày {target.oldDateYmd.split("-").reverse().join("/")} · {target.oldTimeRange} · {target.locationOrVehicle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Chọn nhanh ca mới */}
          <div>
            <span className="text-xs font-bold text-slate-700">Chọn nhanh ca dời mới</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {QUICK_SHIFTS.map((qs) => (
                <button
                  key={qs.label}
                  type="button"
                  onClick={() => {
                    setStartTime(qs.start);
                    setEndTime(qs.end);
                  }}
                  className="cursor-pointer rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sign hover:bg-sky-50 hover:text-sign"
                >
                  {qs.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ngày và giờ mới */}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-bold text-slate-700">
              Ngày dời mới <span className="text-red-600">*</span>
              <input
                type="date"
                required
                min={todayYmd}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Giờ bắt đầu <span className="text-red-600">*</span>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Giờ kết thúc <span className="text-red-600">*</span>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
              />
            </label>
          </div>

          {/* Kết quả kiểm tra xung đột thời gian thực */}
          {checking ? (
            <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-800">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Đang kiểm tra xung đột lịch (giáo viên, học viên, xe/phòng, ngày nghỉ phép)...
            </div>
          ) : activeCheck ? (
            <div className="space-y-1.5">
              {activeCheck.canReschedule ? (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Khung giờ mới trống và hợp lệ — không xung đột lịch.
                    {activeCheck.isNightSession ? " (Tự động gắn nhãn Chạy đêm)" : ""}
                  </span>
                </div>
              ) : (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  <p className="flex items-center gap-1.5 font-bold">
                    <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                    Không thể dời sang khung giờ này:
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {activeCheck.errors.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
              {activeCheck.warnings.length > 0 ? (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>{activeCheck.warnings.join(" · ")}</span>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Lý do bắt buộc */}
          <label className="block text-xs font-bold text-slate-700">
            Lý do xin hủy / dời lịch <span className="text-red-600">*</span>
            <textarea
              required
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Sáng Thứ 2 bận việc gia đình đột xuất, xin dời sang chiều Thứ 3..."
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
            />
          </label>

          {error ? (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || checking || (activeCheck !== null && !activeCheck.canReschedule)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sign px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="size-3.5" aria-hidden="true" />
              {submitting ? "Đang gửi..." : "Gửi yêu cầu dời lịch"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
