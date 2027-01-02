"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
  CalendarSync,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  RefreshCw,
  Route,
  User,
  XCircle,
} from "lucide-react";
import { dangKyDongBo, phatTinHieuDongBo } from "@/lib/live-sync";
import type { BuoiLyThuyet, Schedule } from "@/lib/practice";
import type { RescheduleRequest } from "@/lib/reschedule-requests";
import { call } from "@/lib/send";
import { gioPhutVietNam, laKhungGioChayDemIso, ngayVietNam } from "@/lib/teaching-schedule-requests";
import { type ExistingTeacherSchedule, RescheduleModal, type RescheduleTarget } from "./reschedule-modal";

type ShiftKey = "MORNING" | "AFTERNOON" | "EVENING";
type CardKind = "THEORY" | "PRACTICE" | "SA_HINH" | "DAT";

type GridItem = {
  key: string;
  scheduleId: number;
  kind: CardKind;
  dateYmd: string;
  shift: ShiftKey;
  startsAt: string;
  endsAt: string;
  startMinutes: number;
  timeRange: string;
  title: string;
  subtitle: string;
  locationOrVehicle: string;
  meetingUrl: string | null;
  note: string | null;
  isNightSession: boolean;
  status: "SCHEDULED" | "CONFIRMED" | "CANCELLED";
  canConfirm: boolean;
};

const SHIFTS: { key: ShiftKey; label: string; range: string }[] = [
  { key: "MORNING", label: "Ca Sáng", range: "07:00 – 12:00" },
  { key: "AFTERNOON", label: "Ca Chiều", range: "12:00 – 17:30" },
  { key: "EVENING", label: "Ca Tối / Chạy đêm", range: "17:30 – 22:00" },
];

const DAY_LABELS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"] as const;
const DEMO_WEEK_MONDAY = "2026-12-28";

function parseYmdUtc(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatYmdUtc(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysYmd(ymd: string, days: number): string {
  const d = parseYmdUtc(ymd);
  d.setUTCDate(d.getUTCDate() + days);
  return formatYmdUtc(d);
}

function getMondayYmd(ymd: string): string {
  const d = parseYmdUtc(ymd);
  const dow = d.getUTCDay(); // 0=CN, 1=T2..6=T7
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setUTCDate(d.getUTCDate() + diff);
  return formatYmdUtc(d);
}

function formatDdMm(ymd: string): string {
  const [, m, d] = ymd.split("-");
  return `${d}/${m}`;
}

function formatDdMmYyyy(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

function shiftOf(hour: number, minute: number): ShiftKey {
  const total = hour * 60 + minute;
  if (total < 12 * 60) return "MORNING";
  if (total < 17 * 60 + 30) return "AFTERNOON";
  return "EVENING";
}

function classifyPractice(content: string | null): "DAT" | "SA_HINH" | "PRACTICE" {
  const text = content ?? "";
  if (/\bdat\b/i.test(text)) return "DAT";
  if (/sa\s*h[ìi]nh/i.test(text)) return "SA_HINH";
  return "PRACTICE";
}

const CARD_STYLE: Record<CardKind, { box: string; badge: string; badgeText: string; label: string }> = {
  THEORY: {
    box: "border-sky-200 bg-sky-50/95 text-sky-950 hover:border-sky-300",
    badge: "bg-sky-600 text-white",
    badgeText: "text-sky-700",
    label: "Lý thuyết",
  },
  PRACTICE: {
    box: "border-emerald-200 bg-emerald-50/95 text-emerald-950 hover:border-emerald-300",
    badge: "bg-emerald-600 text-white",
    badgeText: "text-emerald-700",
    label: "Thực hành",
  },
  SA_HINH: {
    box: "border-emerald-300 bg-emerald-50/95 text-emerald-950 hover:border-emerald-400",
    badge: "bg-emerald-700 text-white",
    badgeText: "text-emerald-800",
    label: "Sa hình",
  },
  DAT: {
    box: "border-violet-200 bg-violet-50/95 text-violet-950 hover:border-violet-300",
    badge: "bg-violet-600 text-white",
    badgeText: "text-violet-700",
    label: "Chạy DAT",
  },
};

export function LuoiThoiKhoaBieuTuan({
  practiceSchedules,
  theorySchedules,
  rescheduleRequests = [],
  initialTodayYmd,
  focusDateYmd = null,
}: {
  practiceSchedules: Schedule[];
  theorySchedules: BuoiLyThuyet[];
  rescheduleRequests?: RescheduleRequest[];
  initialTodayYmd: string;
  focusDateYmd?: string | null;
}) {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<RescheduleTarget | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  // Tự động cập nhật ngay khi Admin duyệt dời lịch (~150ms Realtime)
  useEffect(() => {
    return dangKyDongBo(() => {
      router.refresh();
    });
  }, [router]);

  const pendingRescheduleMap = useMemo(() => {
    const map = new Map<string, RescheduleRequest>();
    for (const r of rescheduleRequests) {
      if (r.status !== "PENDING") continue;
      const key = r.scheduleKind === "THEORY" ? `lt-${r.theoryScheduleId}` : `th-${r.practiceScheduleId}`;
      map.set(key, r);
    }
    return map;
  }, [rescheduleRequests]);

  const items = useMemo<GridItem[]>(() => {
    const out: GridItem[] = [];

    for (const t of theorySchedules) {
      if (t.status === "CANCELLED") continue;
      const start = gioPhutVietNam(t.startsAt);
      const end = gioPhutVietNam(t.endsAt);
      out.push({
        key: `lt-${t.id}`,
        scheduleId: t.id,
        kind: "THEORY",
        dateYmd: ngayVietNam(t.startsAt),
        shift: shiftOf(start.hour, start.minute),
        startMinutes: start.hour * 60 + start.minute,
        startsAt: t.startsAt,
        endsAt: t.endsAt,
        timeRange: `${start.text} – ${end.text}`,
        title: `${t.class.code}`,
        subtitle: t.class.name,
        locationOrVehicle: t.room || (t.meetingUrl ? "Học trực tuyến" : "Chưa gán phòng"),
        meetingUrl: t.meetingUrl,
        note: t.content,
        isNightSession: false,
        status: t.status,
        canConfirm: false,
      });
    }

    for (const s of practiceSchedules) {
      if (s.status === "CANCELLED") continue;
      const start = gioPhutVietNam(s.startsAt);
      const end = gioPhutVietNam(s.endsAt);
      const kind = classifyPractice(s.content);
      const isNight =
        kind === "DAT" && (Boolean(s.isNightSession) || laKhungGioChayDemIso(s.startsAt, s.endsAt));
      out.push({
        key: `th-${s.id}`,
        scheduleId: s.id,
        kind,
        dateYmd: ngayVietNam(s.startsAt),
        shift: shiftOf(start.hour, start.minute),
        startMinutes: start.hour * 60 + start.minute,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        timeRange: `${start.text} – ${end.text}`,
        title: s.enrollment.student.user.name,
        subtitle: kind === "DAT" ? "Chạy đường trường / DAT" : kind === "SA_HINH" ? "Luyện tập sa hình" : "Thực hành lái xe",
        locationOrVehicle: s.vehicle?.plate ? `Xe ${s.vehicle.plate}` : "Chưa gán xe",
        meetingUrl: null,
        note: s.content,
        isNightSession: isNight,
        status: s.status,
        canConfirm: s.status === "SCHEDULED",
      });
    }

    return out.sort((a, b) => a.startMinutes - b.startMinutes);
  }, [practiceSchedules, theorySchedules]);

  const existingSchedules = useMemo<ExistingTeacherSchedule[]>(
    () =>
      items.map((item) => ({
        key: item.key,
        label: CARD_STYLE[item.kind].label,
        title: item.title,
        startsAt: item.startsAt,
        endsAt: item.endsAt,
        timeRange: item.timeRange,
      })),
    [items],
  );

  const defaultMonday = useMemo(() => {
    const currentMonday = getMondayYmd(initialTodayYmd);
    // Đảm bảo mở đúng tuần 28/12/2026 – 03/01/2027 dịp cuối tháng 12/2026 hoặc khi tuần đó có lịch
    if (initialTodayYmd >= "2026-12-21" && initialTodayYmd <= "2027-01-03") {
      return DEMO_WEEK_MONDAY;
    }
    const currentEnd = addDaysYmd(currentMonday, 6);
    const hasCurrentWeek = items.some((i) => i.dateYmd >= currentMonday && i.dateYmd <= currentEnd);
    if (hasCurrentWeek) return currentMonday;
    const demoEnd = addDaysYmd(DEMO_WEEK_MONDAY, 6);
    const hasDemoWeek = items.some((i) => i.dateYmd >= DEMO_WEEK_MONDAY && i.dateYmd <= demoEnd);
    return hasDemoWeek ? DEMO_WEEK_MONDAY : currentMonday;
  }, [initialTodayYmd, items]);

  const [weekMonday, setWeekMonday] = useState<string>(() =>
    focusDateYmd ? getMondayYmd(focusDateYmd) : defaultMonday,
  );
  const [prevFocusDateYmd, setPrevFocusDateYmd] = useState(focusDateYmd);
  if (focusDateYmd !== prevFocusDateYmd) {
    setPrevFocusDateYmd(focusDateYmd);
    if (focusDateYmd) {
      setWeekMonday(getMondayYmd(focusDateYmd));
    }
  }

  const weekDays = useMemo(
    () =>
      DAY_LABELS.map((label, idx) => {
        const ymd = addDaysYmd(weekMonday, idx);
        return {
          label,
          ymd,
          ddMm: formatDdMm(ymd),
          isToday: ymd === initialTodayYmd,
          isFocused: ymd === focusDateYmd,
        };
      }),
    [weekMonday, initialTodayYmd, focusDateYmd],
  );

  const weekSunday = weekDays[6].ymd;

  const weekItems = useMemo(
    () => items.filter((i) => i.dateYmd >= weekMonday && i.dateYmd <= weekSunday),
    [items, weekMonday, weekSunday],
  );

  const cellMap = useMemo(() => {
    const map = new Map<string, GridItem[]>();
    for (const item of weekItems) {
      const k = `${item.dateYmd}|${item.shift}`;
      const list = map.get(k);
      if (list) list.push(item);
      else map.set(k, [item]);
    }
    return map;
  }, [weekItems]);

  const counts = useMemo(() => {
    let theory = 0;
    let practice = 0;
    let dat = 0;
    for (const item of weekItems) {
      if (item.kind === "THEORY") theory++;
      else if (item.kind === "DAT") dat++;
      else practice++;
    }
    return { total: weekItems.length, theory, practice, dat };
  }, [weekItems]);

  return (
    <section
      id="thoi-khoa-bieu-tuan"
      aria-labelledby="tieu-de-tkb-tuan"
      className="scroll-mt-20 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5"
    >
      {/* Thanh tiêu đề + điều hướng tuần */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="tieu-de-tkb-tuan" className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Calendar className="size-5 text-sign" aria-hidden="true" />
              Thời khóa biểu tuần
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
              {formatDdMmYyyy(weekMonday)} – {formatDdMmYyyy(weekSunday)}
            </span>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
              {counts.total} buổi trong tuần
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="size-2.5 rounded-full bg-sky-500" aria-hidden="true" />
              Lý thuyết ({counts.theory})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="size-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Thực hành / Sa hình ({counts.practice})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="size-2.5 rounded-full bg-violet-500" aria-hidden="true" />
              Chạy DAT ({counts.dat})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setWeekMonday((w) => addDaysYmd(w, -7))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white hover:shadow-xs"
            >
              <ChevronLeft className="size-3.5" aria-hidden="true" />
              Tuần trước
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday(defaultMonday)}
              className="cursor-pointer rounded-md px-3 py-1.5 text-xs font-bold text-sign hover:bg-white hover:shadow-xs"
            >
              Tuần này
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday((w) => addDaysYmd(w, 7))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white hover:shadow-xs"
            >
              Tuần sau
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setRefreshing(true);
              router.refresh();
              setTimeout(() => setRefreshing(false), 500);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Tải lại lịch mới nhất sau khi Admin duyệt"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            Làm mới
          </button>
        </div>
      </div>

      {toast ? (
        <div
          role={toast.type === "err" ? "alert" : "status"}
          className={`mt-3 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
            toast.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {toast.type === "ok" ? <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> : <XCircle className="size-4 shrink-0" aria-hidden="true" />}
            {toast.text}
          </span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer underline">Đóng</button>
        </div>
      ) : null}

      {/* Bảng lưới thời khóa biểu 7 cột x 3 ca */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[980px] table-fixed border-collapse text-left">
          <thead>
            <tr>
              <th
                scope="col"
                className="w-36 rounded-tl-lg border border-slate-200 bg-slate-100/90 px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                Ca dạy
              </th>
              {weekDays.map((d, idx) => (
                <th
                  key={d.ymd}
                  scope="col"
                  className={`border border-slate-200 px-2.5 py-2.5 text-center ${
                    idx === 6 ? "rounded-tr-lg" : ""
                  } ${
                    d.isFocused
                      ? "bg-amber-50 text-amber-950 ring-2 ring-inset ring-amber-400"
                      : d.isToday
                        ? "bg-sky-50 text-navy"
                        : "bg-slate-50/90 text-slate-700"
                  }`}
                >
                  <div className="text-xs font-bold">{d.label}</div>
                  <div
                    className={`mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      d.isFocused
                        ? "bg-amber-500 text-white"
                        : d.isToday
                          ? "bg-sign text-white"
                          : "text-slate-500"
                    }`}
                  >
                    {d.ddMm}
                  </div>
                  {d.isFocused ? (
                    <div className="mt-0.5 text-[10px] font-bold text-amber-700">Vừa cập nhật</div>
                  ) : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SHIFTS.map((shift) => (
              <tr key={shift.key} className="align-top">
                <th
                  scope="row"
                  className="border border-slate-200 bg-slate-50/70 px-3 py-3 text-left align-middle"
                >
                  <p className="text-xs font-extrabold text-slate-800">{shift.label}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <Clock className="size-3 shrink-0" aria-hidden="true" />
                    {shift.range}
                  </p>
                </th>
                {weekDays.map((d) => {
                  const cellItems = cellMap.get(`${d.ymd}|${shift.key}`) ?? [];
                  return (
                    <td
                      key={`${d.ymd}|${shift.key}`}
                      className={`min-h-[118px] border border-slate-200 p-1.5 align-top ${
                        d.isToday ? "bg-sky-50/25" : "bg-white"
                      }`}
                    >
                      {cellItems.length ? (
                        <div className="space-y-1.5">
                          {cellItems.map((item) => {
                            const st = CARD_STYLE[item.kind];
                            return (
                              <article
                                key={item.key}
                                className={`rounded-lg border p-2 text-xs shadow-2xs transition-colors ${st.box}`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${st.badge}`}>
                                    {item.kind === "THEORY" ? (
                                      <BookOpen className="size-2.5" aria-hidden="true" />
                                    ) : item.kind === "DAT" ? (
                                      <Route className="size-2.5" aria-hidden="true" />
                                    ) : (
                                      <Car className="size-2.5" aria-hidden="true" />
                                    )}
                                    {st.label}
                                  </span>
                                  <span className="text-[10px] font-bold tabular-nums opacity-85">
                                    {item.timeRange}
                                  </span>
                                </div>

                                {item.isNightSession ? (
                                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    🌙 Chạy đêm
                                  </span>
                                ) : null}

                                <p className="mt-1.5 flex items-start gap-1 font-bold leading-snug">
                                  {item.kind !== "THEORY" ? (
                                    <User className="mt-0.5 size-3 shrink-0 opacity-70" aria-hidden="true" />
                                  ) : null}
                                  <span className="break-words">{item.title}</span>
                                </p>

                                <p className={`mt-0.5 text-[11px] font-semibold ${st.badgeText}`}>
                                  {item.locationOrVehicle}
                                </p>

                                {item.meetingUrl ? (
                                  <a
                                    href={item.meetingUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 underline"
                                  >
                                    Vào lớp online
                                    <ExternalLink className="size-2.5" aria-hidden="true" />
                                  </a>
                                ) : null}

                                {item.note ? (
                                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug opacity-80" title={item.note}>
                                    {item.note}
                                  </p>
                                ) : null}

                                {(() => {
                                  const pendingReq = pendingRescheduleMap.get(item.key);
                                  if (pendingReq) {
                                    const newDate = ngayVietNam(pendingReq.newStartsAt).split("-").reverse().join("/");
                                    const newTime = `${gioPhutVietNam(pendingReq.newStartsAt).text}–${gioPhutVietNam(pendingReq.newEndsAt).text}`;
                                    return (
                                      <div className="mt-2 space-y-1 border-t border-black/10 pt-1.5">
                                        <span className="block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                          Chờ duyệt dời → {newDate.slice(0, 5)} {newTime}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={cancellingId === pendingReq.id}
                                          onClick={async () => {
                                            if (!window.confirm("Xác nhận rút đơn xin hủy / dời lịch này?")) return;
                                            setCancellingId(pendingReq.id);
                                            const res = await call(`teacher/reschedule-requests/${pendingReq.id}/cancel`, undefined, "POST");
                                            setCancellingId(null);
                                            if (res.error !== null) {
                                              setToast({ type: "err", text: res.error });
                                            } else {
                                              setToast({ type: "ok", text: "Đã rút đơn xin hủy / dời lịch." });
                                              phatTinHieuDongBo("reschedule-cancelled");
                                              router.refresh();
                                            }
                                          }}
                                          className="w-full cursor-pointer rounded border border-amber-300 bg-white px-1.5 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-50"
                                        >
                                          {cancellingId === pendingReq.id ? "Đang rút..." : "Rút đơn dời lịch"}
                                        </button>
                                      </div>
                                    );
                                  }
                                  return (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRescheduleTarget({
                                          scheduleKind: item.kind === "THEORY" ? "THEORY" : "PRACTICE",
                                          scheduleId: item.scheduleId,
                                          label: st.label,
                                          title: item.title,
                                          oldDateYmd: item.dateYmd,
                                          oldTimeRange: item.timeRange,
                                          oldStartsAt: item.startsAt,
                                          oldEndsAt: item.endsAt,
                                          locationOrVehicle: item.locationOrVehicle,
                                        })
                                      }
                                      className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded border border-rose-300 bg-white px-1.5 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-50"
                                    >
                                      <CalendarSync className="size-3 shrink-0" aria-hidden="true" />
                                      Hủy / dời lịch
                                    </button>
                                  );
                                })()}
                              </article>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex h-20 items-center justify-center text-[11px] text-slate-300">—</div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Lịch sử đơn xin hủy / dời lịch để giáo viên xem trạng thái & lý do từ Admin */}
      {rescheduleRequests.length > 0 ? (
        <div id="lich-su-doi-lich" className="mt-5 scroll-mt-24 border-t border-slate-100 pt-4">
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <CalendarSync className="size-4 text-indigo-600" aria-hidden="true" />
            Lịch sử xin hủy / dời lịch ({rescheduleRequests.length})
          </h3>
          <ul className="mt-2.5 space-y-2">
            {rescheduleRequests.map((r) => {
              const oldDate = ngayVietNam(r.oldStartsAt).split("-").reverse().join("/");
              const oldTime = `${gioPhutVietNam(r.oldStartsAt).text}–${gioPhutVietNam(r.oldEndsAt).text}`;
              const newDate = ngayVietNam(r.newStartsAt).split("-").reverse().join("/");
              const newTime = `${gioPhutVietNam(r.newStartsAt).text}–${gioPhutVietNam(r.newEndsAt).text}`;
              const statusLabel =
                r.status === "APPROVED"
                  ? "Đã duyệt"
                  : r.status === "REJECTED"
                    ? "Từ chối"
                    : r.status === "CANCELLED"
                      ? "Đã rút đơn"
                      : "Chờ duyệt";
              const statusCls =
                r.status === "APPROVED"
                  ? "bg-emerald-100 text-emerald-800"
                  : r.status === "REJECTED"
                    ? "bg-red-100 text-red-700"
                    : r.status === "CANCELLED"
                      ? "bg-slate-200 text-slate-700"
                      : "bg-amber-100 text-amber-800";
              return (
                <li
                  key={r.id}
                  id={`doi-lich-${r.id}`}
                  className="scroll-mt-24 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs target:ring-2 target:ring-indigo-500"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900">Đơn #{r.id}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusCls}`}>
                        {statusLabel}
                      </span>
                      <span className="text-slate-600 line-through">
                        {oldDate} ({oldTime})
                      </span>
                      <span className="font-bold text-indigo-700">→ {newDate} ({newTime})</span>
                    </div>
                  </div>
                  <p className="mt-1 text-slate-600">Lý do: {r.reason}</p>
                  {r.reviewNote ? (
                    <p className={`mt-0.5 font-semibold ${r.status === "REJECTED" ? "text-red-700" : "text-emerald-800"}`}>
                      Phản hồi Admin: {r.reviewNote}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {/* Chỉ mount đúng 1 modal khi giáo viên bấm "Xin hủy / dời lịch" (tối ưu render) */}
      {rescheduleTarget ? (
        <RescheduleModal
          target={rescheduleTarget}
          todayYmd={initialTodayYmd}
          existingSchedules={existingSchedules}
          onClose={() => setRescheduleTarget(null)}
          onSubmitted={(msg) => {
            setRescheduleTarget(null);
            setToast({ type: "ok", text: msg });
            router.refresh();
          }}
        />
      ) : null}
    </section>
  );
}
