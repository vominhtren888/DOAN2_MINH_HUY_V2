"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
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
import { dangKyDongBo } from "@/lib/live-sync";
import type { BuoiLyThuyet, Schedule } from "@/lib/practice";
import { gioPhutVietNam, laKhungGioChayDemIso, ngayVietNam } from "@/lib/teaching-schedule-requests";

type ShiftKey = "MORNING" | "AFTERNOON" | "EVENING";
type CardKind = "THEORY" | "PRACTICE" | "SA_HINH" | "DAT";

type StudentGridItem = {
  key: string;
  kind: CardKind;
  dateYmd: string;
  shift: ShiftKey;
  startMinutes: number;
  timeRange: string;
  primaryTitle: string;
  teacherName: string;
  locationOrVehicle: string;
  meetingUrl: string | null;
  note: string | null;
  isNightSession: boolean;
  status: "SCHEDULED" | "CONFIRMED" | "CANCELLED";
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
  const dow = d.getUTCDay();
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

function classifyPractice(s: Schedule): "DAT" | "SA_HINH" | "PRACTICE" {
  const text = s.content ?? "";
  if (s.isNightSession || /\bdat\b/i.test(text)) return "DAT";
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

export function ThoiKhoaBieuHocVien({
  practiceSchedules,
  theorySchedules,
  initialTodayYmd,
  focusDateYmd = null,
}: {
  practiceSchedules: Schedule[];
  theorySchedules: BuoiLyThuyet[];
  initialTodayYmd: string;
  focusDateYmd?: string | null;
}) {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  // Tự động cập nhật ngay khi Admin duyệt dời lịch (~150ms Realtime)
  useEffect(() => {
    return dangKyDongBo(() => {
      router.refresh();
    });
  }, [router]);

  const items = useMemo<StudentGridItem[]>(() => {
    const out: StudentGridItem[] = [];

    for (const t of theorySchedules) {
      const start = gioPhutVietNam(t.startsAt);
      const end = gioPhutVietNam(t.endsAt);
      out.push({
        key: `lt-${t.id}`,
        kind: "THEORY",
        dateYmd: ngayVietNam(t.startsAt),
        shift: shiftOf(start.hour, start.minute),
        startMinutes: start.hour * 60 + start.minute,
        timeRange: `${start.text} – ${end.text}`,
        primaryTitle: t.class.code,
        teacherName: t.teacher.user.name,
        locationOrVehicle: t.room || (t.meetingUrl ? "Học trực tuyến" : "Chưa gán phòng"),
        meetingUrl: t.status !== "CANCELLED" ? t.meetingUrl : null,
        note: t.content,
        isNightSession: false,
        status: t.status,
      });
    }

    for (const s of practiceSchedules) {
      const start = gioPhutVietNam(s.startsAt);
      const end = gioPhutVietNam(s.endsAt);
      const kind = classifyPractice(s);
      const isNight =
        kind === "DAT" && (Boolean(s.isNightSession) || laKhungGioChayDemIso(s.startsAt, s.endsAt));
      out.push({
        key: `th-${s.id}`,
        kind,
        dateYmd: ngayVietNam(s.startsAt),
        shift: shiftOf(start.hour, start.minute),
        startMinutes: start.hour * 60 + start.minute,
        timeRange: `${start.text} – ${end.text}`,
        primaryTitle: s.teacher.user.name,
        teacherName: s.teacher.user.name,
        locationOrVehicle: s.vehicle?.plate ? `Xe ${s.vehicle.plate}` : "Chưa gán xe",
        meetingUrl: null,
        note: s.content,
        isNightSession: isNight,
        status: s.status,
      });
    }

    return out.sort((a, b) => a.startMinutes - b.startMinutes);
  }, [practiceSchedules, theorySchedules]);

  const defaultMonday = useMemo(() => {
    const currentMonday = getMondayYmd(initialTodayYmd);
    if (initialTodayYmd >= "2026-12-21" && initialTodayYmd <= "2027-01-03") {
      return DEMO_WEEK_MONDAY;
    }
    const currentEnd = addDaysYmd(currentMonday, 6);
    const hasCurrentWeek = items.some((i) => i.status !== "CANCELLED" && i.dateYmd >= currentMonday && i.dateYmd <= currentEnd);
    if (hasCurrentWeek) return currentMonday;
    const demoEnd = addDaysYmd(DEMO_WEEK_MONDAY, 6);
    const hasDemoWeek = items.some((i) => i.status !== "CANCELLED" && i.dateYmd >= DEMO_WEEK_MONDAY && i.dateYmd <= demoEnd);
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
    const map = new Map<string, StudentGridItem[]>();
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
      if (item.status === "CANCELLED") continue;
      if (item.kind === "THEORY") theory += 1;
      else if (item.kind === "DAT") dat += 1;
      else practice += 1;
    }
    return { theory, practice, dat, total: theory + practice + dat };
  }, [weekItems]);

  return (
    <section
      id="thoi-khoa-bieu-tuan"
      aria-label="Thời khóa biểu tuần học viên"
      className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5"
    >
      {/* Thanh tiêu đề + thống kê + điều hướng tuần giống hệt Thời khóa biểu Giáo viên */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Calendar className="size-5 text-sign" aria-hidden="true" />
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">Thời khóa biểu tuần</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
              {formatDdMmYyyy(weekMonday)} – {formatDdMmYyyy(weekSunday)}
            </span>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-800 ring-1 ring-sky-200">
              {counts.total} buổi trong tuần
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-sky-600" />
              Lý thuyết ({counts.theory})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-emerald-600" />
              Thực hành / Sa hình ({counts.practice})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-violet-600" />
              Chạy DAT ({counts.dat})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setWeekMonday((m) => addDaysYmd(m, -7))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white hover:shadow-2xs"
            >
              <ChevronLeft className="size-3.5" aria-hidden="true" />
              Tuần trước
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday(defaultMonday)}
              className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-bold text-sign hover:bg-white hover:shadow-2xs"
            >
              Tuần này
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday((m) => addDaysYmd(m, 7))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white hover:shadow-2xs"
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
            title="Tải lại lịch học mới nhất"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            Làm mới
          </button>
        </div>
      </div>

      {/* Bảng lưới thời khóa biểu 7 cột x 3 ca */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[980px] table-fixed border-collapse text-left">
          <thead>
            <tr>
              <th
                scope="col"
                className="w-36 rounded-tl-lg border border-slate-200 bg-slate-100/90 px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                Ca học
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
                            const isCancelled = item.status === "CANCELLED";
                            return (
                              <article
                                key={item.key}
                                className={`rounded-lg border p-2 text-xs shadow-2xs transition-colors ${
                                  isCancelled
                                    ? "border-red-200 bg-red-50/60 text-slate-500 opacity-80"
                                    : st.box
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                      isCancelled ? "bg-red-600 text-white" : st.badge
                                    }`}
                                  >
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

                                {item.isNightSession && !isCancelled ? (
                                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    🌙 Chạy đêm
                                  </span>
                                ) : null}

                                <p
                                  className={`mt-1.5 flex items-start gap-1 font-bold leading-snug ${
                                    isCancelled ? "line-through" : ""
                                  }`}
                                >
                                  <User className="mt-0.5 size-3 shrink-0 opacity-70" aria-hidden="true" />
                                  <span className="break-words">
                                    {item.kind === "THEORY"
                                      ? `${item.primaryTitle} · GV ${item.teacherName}`
                                      : `GV: ${item.teacherName}`}
                                  </span>
                                </p>

                                <p
                                  className={`mt-0.5 text-[11px] font-semibold ${
                                    isCancelled ? "text-slate-500" : st.badgeText
                                  }`}
                                >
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

                                {isCancelled ? (
                                  <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-red-700">
                                    <XCircle className="size-3" aria-hidden="true" />
                                    Đã hủy
                                  </p>
                                ) : item.status === "CONFIRMED" ? (
                                  <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                                    <CheckCircle2 className="size-3" aria-hidden="true" />
                                    GV đã xác nhận
                                  </p>
                                ) : (
                                  <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold opacity-75">
                                    <CheckCircle2 className="size-3" aria-hidden="true" />
                                    Đã lên lịch
                                  </p>
                                )}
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
    </section>
  );
}
