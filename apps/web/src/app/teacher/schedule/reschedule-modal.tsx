"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CalendarSync, CheckCircle2, Loader2, RefreshCw, Send, X } from "lucide-react";
import { phatTinHieuDongBo } from "@/lib/live-sync";
import type { RescheduleCheckResult, ScheduleKindReschedule } from "@/lib/reschedule-requests";
import { call } from "@/lib/send";
import {
  CA_NHANH_DANG_KY,
  congNgayYmd,
  ghepGioVietNam,
  gioPhutVietNam,
  xacDinhBuoi,
} from "@/lib/teaching-schedule-requests";

export type RescheduleTarget = {
  scheduleKind: ScheduleKindReschedule;
  scheduleId: number;
  label: string;
  title: string;
  oldDateYmd: string;
  oldTimeRange: string;
  oldStartsAt?: string;
  oldEndsAt?: string;
  locationOrVehicle: string;
};

export type ExistingTeacherSchedule = {
  key: string;
  label: string;
  title: string;
  startsAt: string;
  endsAt: string;
  timeRange: string;
};

function formatRescheduleError(msg: string): string {
  if (/doi_lich_|yeu_cau_doi_lich|schema cache|PGRST202/i.test(msg)) {
    return "Cơ sở dữ liệu chưa cập nhật chức năng hủy / dời lịch. Vui lòng thử tải lại trang hoặc liên hệ Admin.";
  }
  return msg;
}

const CACHE_TTL_MS = 30_000;

function chonCaMacDinh(target: RescheduleTarget, todayYmd: string): { date: string; start: string; end: string } {
  const baseDate = target.oldDateYmd >= todayYmd ? target.oldDateYmd : todayYmd;
  const oldStartHm = target.oldStartsAt ? gioPhutVietNam(target.oldStartsAt).text : "08:00";
  const oldBuoi = xacDinhBuoi(oldStartHm);

  const candidates: { date: string; start: string; end: string }[] =
    oldBuoi === "MORNING"
      ? [
          { date: baseDate, start: "14:00", end: "16:30" },
          { date: baseDate, start: "18:30", end: "20:30" },
          { date: congNgayYmd(baseDate, 1), start: "08:00", end: "10:30" },
        ]
      : oldBuoi === "AFTERNOON"
        ? [
            { date: baseDate, start: "18:30", end: "20:30" },
            { date: congNgayYmd(baseDate, 1), start: "08:00", end: "10:30" },
            { date: congNgayYmd(baseDate, 1), start: "14:00", end: "16:30" },
          ]
        : [
            { date: congNgayYmd(baseDate, 1), start: "08:00", end: "10:30" },
            { date: congNgayYmd(baseDate, 1), start: "14:00", end: "16:30" },
            { date: congNgayYmd(baseDate, 1), start: "18:30", end: "20:30" },
          ];

  const nowMs = Date.now();
  for (const c of candidates) {
    const startMs = Date.parse(ghepGioVietNam(c.date, c.start));
    if (!Number.isNaN(startMs) && startMs > nowMs + 5 * 60 * 1000) {
      return c;
    }
  }
  return { date: congNgayYmd(todayYmd, 1), start: "08:00", end: "10:30" };
}

export function RescheduleModal({
  target,
  todayYmd,
  existingSchedules = [],
  onClose,
  onSubmitted,
}: {
  target: RescheduleTarget;
  todayYmd: string;
  existingSchedules?: ExistingTeacherSchedule[];
  onClose: () => void;
  onSubmitted: (message: string) => void;
}) {
  const initialSlot = useMemo(() => chonCaMacDinh(target, todayYmd), [target, todayYmd]);
  const [newDate, setNewDate] = useState<string>(initialSlot.date);
  const [startTime, setStartTime] = useState<string>(initialSlot.start);
  const [endTime, setEndTime] = useState<string>(initialSlot.end);
  const [reason, setReason] = useState<string>("");
  const [checking, setChecking] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<RescheduleCheckResult | null>(null);
  const [networkError, setNetworkError] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, { ts: number; data: RescheduleCheckResult }>>(new Map());
  const immediateNextRef = useRef<boolean>(true);
  const [retryTick, setRetryTick] = useState<number>(0);

  const selfKey = target.scheduleKind === "THEORY" ? `lt-${target.scheduleId}` : `th-${target.scheduleId}`;

  // Tiền xử lý timestamp các buổi hiện có của giáo viên để pre-check 0ms phía client
  const indexedExisting = useMemo(
    () =>
      existingSchedules
        .filter((s) => s.key !== selfKey)
        .map((s) => ({
          raw: s,
          startMs: Date.parse(s.startsAt),
          endMs: Date.parse(s.endsAt),
        })),
    [existingSchedules, selfKey],
  );

  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const syncNow = () => setNowMs(Date.now());
    const initTimer = window.setTimeout(syncNow, 0);
    const interval = window.setInterval(syncNow, 30_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, []);

  // Pre-check 0ms phía client: bắt ngay lỗi cơ bản & trùng lịch GV mà không cần chờ server
  const clientPreCheck = useMemo<RescheduleCheckResult | null>(() => {
    if (!newDate || !startTime || !endTime) return null;
    if (endTime <= startTime) {
      return {
        canReschedule: false,
        errors: ["Giờ kết thúc phải sau giờ bắt đầu."],
        warnings: [],
        isNightSession: false,
      };
    }

    const startIso = ghepGioVietNam(newDate, startTime);
    const endIso = ghepGioVietNam(newDate, endTime);
    const startMs = Date.parse(startIso);
    const endMs = Date.parse(endIso);
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null;

    const errs: string[] = [];
    if (endMs - startMs > 12 * 3600 * 1000) {
      errs.push("Thời lượng mỗi buổi dạy không vượt quá 12 giờ.");
    }
    if (newDate < todayYmd) {
      errs.push("Không thể dời lịch về ngày trong quá khứ.");
    } else if (nowMs !== null && startMs < nowMs) {
      errs.push("Khung giờ dời mới đã qua thời điểm hiện tại.");
    }

    if (target.oldStartsAt && target.oldEndsAt) {
      const oldStartMs = Date.parse(target.oldStartsAt);
      const oldEndMs = Date.parse(target.oldEndsAt);
      if (startMs === oldStartMs && endMs === oldEndMs) {
        errs.push("Khung giờ mới phải khác khung giờ hiện tại.");
      }
    }

    for (const item of indexedExisting) {
      if (item.startMs < endMs && item.endMs > startMs) {
        errs.push(
          `Bạn đã có buổi ${item.raw.label} (${item.raw.title}) lúc ${item.raw.timeRange} trùng khung giờ này.`,
        );
        break;
      }
    }

    if (errs.length > 0) {
      return { canReschedule: false, errors: errs, warnings: [], isNightSession: false };
    }
    return null;
  }, [newDate, startTime, endTime, todayYmd, nowMs, target.oldStartsAt, target.oldEndsAt, indexedExisting]);

  const validTimeRange = Boolean(newDate && startTime && endTime && endTime > startTime);

  const runServerCheck = useCallback(
    async (dateStr: string, startStr: string, endStr: string, bypassCache = false) => {
      const newStartsAt = ghepGioVietNam(dateStr, startStr);
      const newEndsAt = ghepGioVietNam(dateStr, endStr);
      const cacheKey = `${target.scheduleKind}|${target.scheduleId}|${newStartsAt}|${newEndsAt}`;

      if (!bypassCache) {
        const hit = cacheRef.current.get(cacheKey);
        if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
          abortRef.current?.abort();
          setChecking(false);
          setNetworkError(false);
          setCheckResult(hit.data);
          return;
        }
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setChecking(true);
      setNetworkError(false);

      const res = await call<RescheduleCheckResult>(
        "teacher/reschedule-requests/check",
        {
          scheduleKind: target.scheduleKind,
          scheduleId: target.scheduleId,
          newStartsAt,
          newEndsAt,
        },
        "POST",
        controller.signal,
      );

      if (controller.signal.aborted) return;
      setChecking(false);
      if (res.error === null) {
        cacheRef.current.set(cacheKey, { ts: Date.now(), data: res.data });
        setCheckResult(res.data);
      } else {
        setNetworkError(true);
        setCheckResult({
          canReschedule: false,
          errors: [formatRescheduleError(res.error)],
          warnings: [],
          isNightSession: false,
        });
      }
    },
    [target.scheduleKind, target.scheduleId],
  );

  // Chỉ gọi server khi vượt qua client pre-check; 0ms khi mở modal / bấm ca nhanh, 150ms khi gõ tay
  useEffect(() => {
    if (!validTimeRange || clientPreCheck !== null) {
      abortRef.current?.abort();
      return;
    }

    const delayMs = immediateNextRef.current ? 0 : 150;
    immediateNextRef.current = false;

    if (delayMs === 0) {
      const id = window.setTimeout(() => {
        void runServerCheck(newDate, startTime, endTime, retryTick > 0);
      }, 0);
      return () => {
        window.clearTimeout(id);
        abortRef.current?.abort();
      };
    }

    const timer = window.setTimeout(() => {
      void runServerCheck(newDate, startTime, endTime, false);
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [validTimeRange, clientPreCheck, newDate, startTime, endTime, retryTick, runServerCheck]);

  const activeCheck = clientPreCheck ?? (validTimeRange ? checkResult : null);
  const isCheckingServer = clientPreCheck === null && validTimeRange && checking;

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
              {CA_NHANH_DANG_KY.map((qs) => (
                <button
                  key={qs.key}
                  type="button"
                  onClick={() => {
                    immediateNextRef.current = true;
                    setStartTime(qs.start);
                    setEndTime(qs.end);
                  }}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    startTime === qs.start && endTime === qs.end
                      ? "border-sign bg-sky-50 text-sign"
                      : "border-slate-200 bg-white text-slate-700 hover:border-sign hover:bg-sky-50 hover:text-sign"
                  }`}
                >
                  {qs.shortLabel}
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
          {isCheckingServer ? (
            <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-800">
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              Đang kiểm tra xung đột lịch (học viên, xe/phòng, ngày nghỉ phép)...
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
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 font-bold">
                      <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                      Không thể dời sang khung giờ này:
                    </p>
                    {networkError ? (
                      <button
                        type="button"
                        onClick={() => {
                          immediateNextRef.current = true;
                          setRetryTick((n) => n + 1);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
                      >
                        <RefreshCw className="size-3" aria-hidden="true" />
                        Kiểm tra lại
                      </button>
                    ) : null}
                  </div>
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
              disabled={submitting || isCheckingServer || (activeCheck !== null && !activeCheck.canReschedule)}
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
