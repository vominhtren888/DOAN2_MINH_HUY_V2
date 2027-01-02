"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  GripVertical,
  Loader2,
  Lock,
  Moon,
  Plus,
  Route,
  Search,
  Trash2,
  User,
  Video,
  X,
} from "lucide-react";
import type { ActiveCourseOption, SmartStudentOption } from "@/lib/admin-scheduling-data";
import { gearbox } from "@/lib/format";
import type { AdminAvailability } from "@/lib/groupa";
import { phatTinHieuDongBo } from "@/lib/live-sync";
import { type BuoiLyThuyet, type Schedule, tenTrangThaiLich } from "@/lib/practice";
import type { RescheduleRequest } from "@/lib/reschedule-requests";
import { call, send } from "@/lib/send";
import {
  ghepGioVietNam,
  gioPhutVietNam,
  ngayVietNam,
  PHONG_HOC_ONLINE,
  PHONG_LY_THUYET_CO_DINH,
  layLinkPhongOnline,
  type PracticeAvailabilityCheckResult,
  type TheoryWeekCheckResult,
  tinhPhutChayDem,
} from "@/lib/teaching-schedule-requests";

export type ActiveTeacherOption = {
  id: number;
  name: string;
  email: string;
};

type ShiftKey = "MORNING" | "AFTERNOON" | "EVENING";
type BacklogTab = "THEORY" | "SA_HINH" | "DAT";

type DragPayload =
  | { kind: "THEORY"; courseId: number }
  | { kind: "SA_HINH"; enrollmentId: number }
  | { kind: "DAT"; enrollmentId: number };

type GridCard = {
  key: string;
  scheduleId: number;
  sourceTable: "THEORY" | "PRACTICE";
  kind: "THEORY" | "SA_HINH" | "DAT";
  dateYmd: string;
  shift: ShiftKey;
  startMinutes: number;
  timeRange: string;
  title: string;
  subtitle: string;
  resourceLabel: string;
  meetingUrl: string | null;
  content: string | null;
  isNightSession: boolean;
  statusLabel: string;
  hasSession: boolean;
};

type ModalDraft = {
  payload: DragPayload;
  dateYmd: string;
  shift: ShiftKey;
  startTime: string;
  endTime: string;
  allowChangeSlot: boolean;
};

type CancelTarget = {
  scheduleId: number;
  sourceTable: "THEORY" | "PRACTICE";
  title: string;
  timeRange: string;
  dateYmd: string;
};

const SHIFTS: {
  key: ShiftKey;
  label: string;
  subLabel: string;
  defaultStart: string;
  defaultEnd: string;
}[] = [
  { key: "MORNING", label: "Ca Sáng", subLabel: "08:00 – 11:00", defaultStart: "08:00", defaultEnd: "11:00" },
  { key: "AFTERNOON", label: "Ca Chiều", subLabel: "13:30 – 16:30", defaultStart: "13:30", defaultEnd: "16:30" },
  {
    key: "EVENING",
    label: "Ca Tối / Chạy đêm",
    subLabel: "18:00 – 22:00",
    defaultStart: "18:30",
    defaultEnd: "21:00",
  },
];

const DAY_LABELS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"] as const;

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

function formatDdMmYyyy(ymd: string | null): string {
  if (!ymd) return "—";
  const clean = ymd.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function shiftOf(hour: number, minute: number): ShiftKey {
  const total = hour * 60 + minute;
  if (total < 12 * 60) return "MORNING";
  if (total < 18 * 60) return "AFTERNOON";
  return "EVENING";
}

function normalizeSearch(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

function isDatSchedule(s: Schedule): boolean {
  return Boolean(s.isNightSession) || /\bdat\b/i.test(s.content ?? "");
}

function normalizeRoomOption(r: string): string {
  const low = r.toLowerCase();
  if (low.includes("101")) return "Phòng học 101";
  if (low.includes("102")) return "Phòng học 102";
  if (low.includes("103")) return "Phòng học 103";
  if (low.includes("online")) return PHONG_HOC_ONLINE;
  return r;
}

const GRID_CARD_STYLES: Record<
  GridCard["kind"],
  { card: string; badge: string; label: string }
> = {
  THEORY: {
    card: "border-sky-300 bg-sky-50/95 text-sky-950",
    badge: "bg-sky-600 text-white",
    label: "Lý thuyết",
  },
  SA_HINH: {
    card: "border-orange-300 bg-orange-50/95 text-orange-950",
    badge: "bg-orange-600 text-white",
    label: "Sa hình",
  },
  DAT: {
    card: "border-purple-300 bg-purple-50/95 text-purple-950",
    badge: "bg-purple-600 text-white",
    label: "Chạy DAT",
  },
};

type WeeklyCountsByTarget = {
  theoryByClass: Map<number, number>;
  saHinhByEnroll: Map<number, number>;
  datByEnroll: Map<number, number>;
};

type CellAvailabilityMap = Map<
  string,
  { leaves: AdminAvailability[]; busies: AdminAvailability[]; rescheduleLocks: RescheduleRequest[] }
>;

const BacklogCardList = memo(function BacklogCardList({
  backlogTab,
  theoryBacklog,
  saHinhBacklog,
  datBacklog,
  weeklyCountsByTarget,
  selectedTeacherId,
  cellAvailabilityMap,
  onDragStart,
  onDragEnd,
  findFirstUnlockedSlot,
  onOpenDraft,
}: {
  backlogTab: BacklogTab;
  theoryBacklog: ActiveCourseOption[];
  saHinhBacklog: SmartStudentOption[];
  datBacklog: SmartStudentOption[];
  weeklyCountsByTarget: WeeklyCountsByTarget;
  selectedTeacherId: number | null;
  cellAvailabilityMap: CellAvailabilityMap;
  onDragStart: (e: React.DragEvent, payload: DragPayload) => void;
  onDragEnd: () => void;
  findFirstUnlockedSlot: () => { dateYmd: string; shift: ShiftKey };
  onOpenDraft: (payload: DragPayload, dateYmd: string, shift: ShiftKey, allowChangeSlot: boolean) => void;
}) {
  if (backlogTab === "THEORY") {
    return theoryBacklog.length > 0 ? (
      theoryBacklog.map((c) => {
        const payload: DragPayload = { kind: "THEORY", courseId: c.id };
        const weekSessions = weeklyCountsByTarget.theoryByClass.get(c.id) ?? 0;
        return (
          <div
            key={c.id}
            draggable
            onDragStart={(e) => onDragStart(e, payload)}
            onDragEnd={onDragEnd}
            className="group cursor-grab rounded-xl border-2 border-sky-200 bg-sky-50/75 p-3 transition hover:border-sky-400 hover:shadow-sm active:cursor-grabbing"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-1.5">
                <GripVertical className="mt-0.5 size-4 shrink-0 text-sky-500" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                      {c.code}
                    </span>
                    <span className="text-[11px] font-bold text-sky-900">
                      Hạng {c.licenseClassCode} · {gearbox[c.transmission]}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-bold text-slate-900">{c.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Khung khóa: {formatDdMmYyyy(c.startDate)} → {formatDdMmYyyy(c.endDate)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                title="Xếp nhanh buổi Lý thuyết cho khóa này"
                onClick={() => {
                  const slot = findFirstUnlockedSlot();
                  onOpenDraft(payload, slot.dateYmd, slot.shift, true);
                }}
                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-sky-600 text-white hover:bg-sky-700"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-sky-200/70 pt-1.5 text-[11px]">
              <span className="font-semibold text-sky-800">
                {c.status === "IN_PROGRESS" ? "Đang đào tạo" : "Đang mở lớp"}
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 font-bold text-sky-700 ring-1 ring-sky-200">
                {weekSessions} buổi tuần này
              </span>
            </div>
          </div>
        );
      })
    ) : (
      <p className="py-6 text-center text-xs text-slate-500">
        Không có khóa học đang hoạt động nào khớp bộ lọc.
      </p>
    );
  }

  if (backlogTab === "SA_HINH") {
    return saHinhBacklog.length > 0 ? (
      saHinhBacklog.map((st) => {
        const payload: DragPayload = { kind: "SA_HINH", enrollmentId: st.enrollmentId };
        const isMine = st.assignedTeacherId === selectedTeacherId;
        const lacking = st.saHinhHours < st.saHinhMinHours;
        const weekSessions = weeklyCountsByTarget.saHinhByEnroll.get(st.enrollmentId) ?? 0;
        return (
          <div
            key={st.enrollmentId}
            draggable
            onDragStart={(e) => onDragStart(e, payload)}
            onDragEnd={onDragEnd}
            className="group cursor-grab rounded-xl border-2 border-orange-200 bg-orange-50/70 p-3 transition hover:border-orange-400 hover:shadow-sm active:cursor-grabbing"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-1.5">
                <GripVertical className="mt-0.5 size-4 shrink-0 text-orange-500" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-slate-900">{st.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    {st.classCode} · Hạng {st.licenseClassCode} ({gearbox[st.transmission]})
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {isMine ? (
                      <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        GV phụ trách
                      </span>
                    ) : st.assignedTeacherName ? (
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        GV: {st.assignedTeacherName}
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Chưa phân công GV
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        lacking ? "bg-orange-600 text-white" : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      Sa hình: {st.saHinhHours.toFixed(1)}/{st.saHinhMinHours}h
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                title="Xếp nhanh buổi Sa hình cho học viên này"
                onClick={() => {
                  const slot = findFirstUnlockedSlot();
                  onOpenDraft(payload, slot.dateYmd, slot.shift, true);
                }}
                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-orange-600 text-white hover:bg-orange-700"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-orange-200/70 pt-1.5 text-[11px]">
              <span className={lacking ? "font-bold text-orange-800" : "font-semibold text-emerald-700"}>
                {lacking
                  ? `Thiếu ${(st.saHinhMinHours - st.saHinhHours).toFixed(1)} giờ`
                  : "Đủ chỉ tiêu sa hình"}
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 font-bold text-orange-700 ring-1 ring-orange-200">
                {weekSessions} buổi tuần này
              </span>
            </div>
          </div>
        );
      })
    ) : (
      <p className="py-6 text-center text-xs text-slate-500">
        Không có học viên đang học (đã đóng học phí) nào khớp bộ lọc.
      </p>
    );
  }

  return datBacklog.length > 0 ? (
    datBacklog.map((st) => {
      const payload: DragPayload = { kind: "DAT", enrollmentId: st.enrollmentId };
      const isMine = st.assignedTeacherId === selectedTeacherId;
      const lackingNight = st.datNightHours < st.datMinNightHours;
      const lackingKm = st.datKm < st.datMinKm;
      const weekSessions = weeklyCountsByTarget.datByEnroll.get(st.enrollmentId) ?? 0;
      return (
        <div
          key={st.enrollmentId}
          draggable
          onDragStart={(e) => onDragStart(e, payload)}
          onDragEnd={onDragEnd}
          className="group cursor-grab rounded-xl border-2 border-purple-200 bg-purple-50/70 p-3 transition hover:border-purple-400 hover:shadow-sm active:cursor-grabbing"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-1.5">
              <GripVertical className="mt-0.5 size-4 shrink-0 text-purple-500" />
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-slate-900">{st.name}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {st.classCode} · Hạng {st.licenseClassCode} ({gearbox[st.transmission]})
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  {isMine ? (
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      GV phụ trách
                    </span>
                  ) : null}
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      lackingNight ? "bg-indigo-600 text-white" : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    <Moon className="size-2.5" />
                    Đêm: {st.datNightHours.toFixed(1)}/{st.datMinNightHours}h
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      lackingKm ? "bg-purple-600 text-white" : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {Math.round(st.datKm)}/{st.datMinKm} km
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              title="Xếp nhanh buổi Chạy DAT cho học viên này"
              onClick={() => {
                const slot = findFirstUnlockedSlot();
                // Nếu thiếu giờ đêm ưu tiên gợi ý Ca Tối
                const preferredShift: ShiftKey = lackingNight ? "EVENING" : slot.shift;
                const av = cellAvailabilityMap.get(`${slot.dateYmd}__${preferredShift}`);
                const prefLocked = Boolean(av && (av.leaves.length > 0 || av.rescheduleLocks.length > 0));
                onOpenDraft(
                  payload,
                  slot.dateYmd,
                  prefLocked ? slot.shift : preferredShift,
                  true,
                );
              }}
              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-purple-600 text-white hover:bg-purple-700"
            >
              <Plus className="size-4" />
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-purple-200/70 pt-1.5 text-[11px]">
            <span
              className={
                lackingNight
                  ? "font-bold text-indigo-700"
                  : lackingKm
                    ? "font-bold text-purple-800"
                    : "font-semibold text-emerald-700"
              }
            >
              {lackingNight
                ? `Ưu tiên: thiếu ${(st.datMinNightHours - st.datNightHours).toFixed(1)}h đêm`
                : lackingKm
                  ? `Thiếu ${Math.ceil(st.datMinKm - st.datKm)} km`
                  : "Đủ định mức DAT"}
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 font-bold text-purple-700 ring-1 ring-purple-200">
              {weekSessions} buổi tuần này
            </span>
          </div>
        </div>
      );
    })
  ) : (
    <p className="py-6 text-center text-xs text-slate-500">
      Không có học viên đang học (đã đóng học phí) nào khớp bộ lọc.
    </p>
  );
});

export function BangXepLichTrello({
  teachers,
  activeCourses,
  inactiveCourseCount,
  students,
  theorySchedules,
  practiceSchedules,
  availabilities,
  approvedReschedules = [],
  initialWeek,
  initialTeacherId,
}: {
  teachers: ActiveTeacherOption[];
  activeCourses: ActiveCourseOption[];
  inactiveCourseCount: number;
  students: SmartStudentOption[];
  theorySchedules: BuoiLyThuyet[];
  practiceSchedules: Schedule[];
  availabilities: AdminAvailability[];
  approvedReschedules?: RescheduleRequest[];
  initialWeek: string;
  initialTeacherId: number | null;
}) {
  const todayYmd = useMemo(() => ngayVietNam(new Date()), []);
  // Đồng bộ dữ liệu từ Server Component vào state cục bộ để cập nhật tức thì sau khi Lưu/Hủy (không chờ router.refresh())
  const [prevTheoryProp, setPrevTheoryProp] = useState(theorySchedules);
  const [theoryList, setTheoryList] = useState<BuoiLyThuyet[]>(theorySchedules);
  if (theorySchedules !== prevTheoryProp) {
    setPrevTheoryProp(theorySchedules);
    setTheoryList(theorySchedules);
  }
  const [prevPracticeProp, setPrevPracticeProp] = useState(practiceSchedules);
  const [practiceList, setPracticeList] = useState<Schedule[]>(practiceSchedules);
  if (practiceSchedules !== prevPracticeProp) {
    setPrevPracticeProp(practiceSchedules);
    setPracticeList(practiceSchedules);
  }

  const checkAbortRef = useRef<AbortController | null>(null);
  const checkCacheRef = useRef<
    Map<
      string,
      {
        ts: number;
        theory?: TheoryWeekCheckResult;
        practice?: PracticeAvailabilityCheckResult;
      }
    >
  >(new Map());

  useEffect(() => {
    return () => {
      checkAbortRef.current?.abort();
    };
  }, []);

  const [weekMonday, setWeekMonday] = useState<string>(() => getMondayYmd(initialWeek));
  const [prevInitialWeek, setPrevInitialWeek] = useState(initialWeek);
  if (initialWeek !== prevInitialWeek) {
    setPrevInitialWeek(initialWeek);
    setWeekMonday(getMondayYmd(initialWeek));
  }
  const [selectedTeacherId, setSelectedTeacherId] = useState<number | null>(initialTeacherId);
  const [prevInitialTeacherId, setPrevInitialTeacherId] = useState(initialTeacherId);
  if (initialTeacherId !== prevInitialTeacherId) {
    setPrevInitialTeacherId(initialTeacherId);
    setSelectedTeacherId(initialTeacherId);
  }
  const [selectedCourseId, setSelectedCourseId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [backlogTab, setBacklogTab] = useState<BacklogTab>("THEORY");

  // Drag state
  const [draggingPayload, setDraggingPayload] = useState<DragPayload | null>(null);
  const [dragOverCell, setDragOverCell] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Drop/Confirm modal state
  const [draft, setDraft] = useState<ModalDraft | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [theoryCheck, setTheoryCheck] = useState<TheoryWeekCheckResult | null>(null);
  const [practiceCheck, setPracticeCheck] = useState<PracticeAvailabilityCheckResult | null>(null);

  // Modal resource fields (100% phòng Lý thuyết là Online: 101, 102, 103)
  const [selectedRoom, setSelectedRoom] = useState<string>(PHONG_LY_THUYET_CO_DINH[0]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("");
  const [noteContent, setNoteContent] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Cancel modal state
  const [cancelTarget, setCancelTarget] = useState<CancelTarget | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Publish weekly timetable state
  const [publishPending, setPublishPending] = useState(false);
  const [publishResult, setPublishResult] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysYmd(weekMonday, i)),
    [weekMonday],
  );
  const weekDaySet = useMemo(() => new Set(weekDays), [weekDays]);

  // Đồng bộ URL ?week=YYYY-MM-DD&teacherId=...
  const syncUrlParams = useCallback((nextMonday: string, nextTeacherId: number | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("week", nextMonday);
    if (nextTeacherId) url.searchParams.set("teacherId", String(nextTeacherId));
    else url.searchParams.delete("teacherId");
    window.history.replaceState({}, "", `${url.pathname}?${url.searchParams.toString()}`);
  }, []);

  const changeWeek = (nextMonday: string) => {
    setWeekMonday(nextMonday);
    syncUrlParams(nextMonday, selectedTeacherId);
  };

  const changeTeacher = (tid: number) => {
    setSelectedTeacherId(tid);
    syncUrlParams(weekMonday, tid);
  };

  const selectedTeacher = useMemo(
    () => teachers.find((t) => t.id === selectedTeacherId) ?? null,
    [teachers, selectedTeacherId],
  );

  // Tiền xử lý ngày/giờ/timestamp một lần để không gọi Intl.DateTimeFormat và Date.parse lặp lại
  const indexedAvailabilities = useMemo(
    () =>
      availabilities.map((a) => ({
        raw: a,
        startMs: Date.parse(a.startsAt),
        endMs: Date.parse(a.endsAt),
      })),
    [availabilities],
  );

  // Tiền xử lý các khung giờ cũ đã dời lịch (APPROVED) để khóa xếp lịch cho giáo viên
  const indexedRescheduleLocks = useMemo(
    () =>
      approvedReschedules
        .filter((r) => r.status === "APPROVED")
        .map((r) => ({
          raw: r,
          startMs: Date.parse(r.oldStartsAt),
          endMs: Date.parse(r.oldEndsAt),
        })),
    [approvedReschedules],
  );

  const indexedTheory = useMemo(
    () =>
      theoryList.map((b) => {
        const dateYmd = ngayVietNam(b.startsAt);
        const start = gioPhutVietNam(b.startsAt);
        const end = gioPhutVietNam(b.endsAt);
        return { raw: b, dateYmd, start, end, shift: shiftOf(start.hour, start.minute) };
      }),
    [theoryList],
  );

  const indexedPractice = useMemo(
    () =>
      practiceList.map((s) => {
        const dateYmd = ngayVietNam(s.startsAt);
        const start = gioPhutVietNam(s.startsAt);
        const end = gioPhutVietNam(s.endsAt);
        const isDat = isDatSchedule(s);
        const isNight =
          Boolean(s.isNightSession) ||
          (isDat &&
            Math.min(end.hour * 60 + end.minute, 22 * 60) >
              Math.max(start.hour * 60 + start.minute, 18 * 60));
        return {
          raw: s,
          dateYmd,
          start,
          end,
          shift: shiftOf(start.hour, start.minute),
          isDat,
          isNight,
        };
      }),
    [practiceList],
  );

  // Đếm số buổi đã xếp trong tuần đang xem cho từng Giáo viên (gộp cả Lý thuyết & Thực hành)
  const teacherWeekCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const t of teachers) counts.set(t.id, 0);
    for (const it of indexedTheory) {
      if (it.raw.status === "CANCELLED") continue;
      if (weekDaySet.has(it.dateYmd)) {
        counts.set(it.raw.teacher.id, (counts.get(it.raw.teacher.id) ?? 0) + 1);
      }
    }
    for (const it of indexedPractice) {
      if (it.raw.status === "CANCELLED") continue;
      if (weekDaySet.has(it.dateYmd)) {
        counts.set(it.raw.teacher.id, (counts.get(it.raw.teacher.id) ?? 0) + 1);
      }
    }
    return counts;
  }, [teachers, indexedTheory, indexedPractice, weekDaySet]);

  // Đếm số buổi tuần này theo lớp (Lý thuyết) và theo học viên (Sa hình / DAT) để hiển thị tiến độ trên thẻ Backlog
  const weeklyCountsByTarget = useMemo(() => {
    const theoryByClass = new Map<number, number>();
    const saHinhByEnroll = new Map<number, number>();
    const datByEnroll = new Map<number, number>();

    for (const it of indexedTheory) {
      if (it.raw.status === "CANCELLED" || !weekDaySet.has(it.dateYmd)) continue;
      theoryByClass.set(it.raw.class.id, (theoryByClass.get(it.raw.class.id) ?? 0) + 1);
    }
    for (const it of indexedPractice) {
      if (it.raw.status === "CANCELLED" || !weekDaySet.has(it.dateYmd)) continue;
      if (it.isDat) {
        datByEnroll.set(it.raw.enrollment.id, (datByEnroll.get(it.raw.enrollment.id) ?? 0) + 1);
      } else {
        saHinhByEnroll.set(it.raw.enrollment.id, (saHinhByEnroll.get(it.raw.enrollment.id) ?? 0) + 1);
      }
    }
    return { theoryByClass, saHinhByEnroll, datByEnroll };
  }, [indexedTheory, indexedPractice, weekDaySet]);

  // Kiểm tra trạng thái LEAVE / PENDING / Đã dời lịch (khóa ngày cũ) cho từng ô (dateYmd, shift) của giáo viên đang chọn
  const cellAvailabilityMap = useMemo(() => {
    const map: CellAvailabilityMap = new Map();
    if (!selectedTeacherId) return map;
    const teacherAvails = indexedAvailabilities.filter(
      (a) => a.raw.teacher.id === selectedTeacherId && a.raw.type === "LEAVE" && (a.raw.status ?? "PENDING") !== "REJECTED",
    );
    const teacherRescheduleLocks = indexedRescheduleLocks.filter(
      (r) => r.raw.teacher.id === selectedTeacherId,
    );

    for (const dayYmd of weekDays) {
      for (const sh of SHIFTS) {
        const cellStart = Date.parse(ghepGioVietNam(dayYmd, sh.defaultStart));
        const cellEnd = Date.parse(ghepGioVietNam(dayYmd, sh.defaultEnd));
        const leaves: AdminAvailability[] = [];
        const busies: AdminAvailability[] = [];
        const rescheduleLocks: RescheduleRequest[] = [];
        for (const a of teacherAvails) {
          if (a.startMs < cellEnd && a.endMs > cellStart) {
            const st = a.raw.status ?? "PENDING";
            if (st === "APPROVED") leaves.push(a.raw);
            else if (st === "PENDING") busies.push(a.raw);
          }
        }
        for (const r of teacherRescheduleLocks) {
          if (r.startMs < cellEnd && r.endMs > cellStart) {
            rescheduleLocks.push(r.raw);
          }
        }
        map.set(`${dayYmd}__${sh.key}`, { leaves, busies, rescheduleLocks });
      }
    }
    return map;
  }, [indexedAvailabilities, indexedRescheduleLocks, selectedTeacherId, weekDays]);

  // Gộp lịch từ cả 2 bảng (lich_ly_thuyet + lich_thuc_hanh) vào lưới tuần của Giáo viên đang chọn
  const gridMap = useMemo(() => {
    const map = new Map<string, GridCard[]>();
    if (!selectedTeacherId) return map;

    for (const it of indexedTheory) {
      const b = it.raw;
      if (b.status === "CANCELLED" || b.teacher.id !== selectedTeacherId) continue;
      if (!weekDaySet.has(it.dateYmd)) continue;
      const key = `${it.dateYmd}__${it.shift}`;
      const list = map.get(key) ?? [];
      list.push({
        key: `T-${b.id}`,
        scheduleId: b.id,
        sourceTable: "THEORY",
        kind: "THEORY",
        dateYmd: it.dateYmd,
        shift: it.shift,
        startMinutes: it.start.hour * 60 + it.start.minute,
        timeRange: `${it.start.text}–${it.end.text}`,
        title: b.class.code,
        subtitle: b.class.name,
        resourceLabel: b.room ?? (b.meetingUrl ? "Học Online" : "Chưa gán phòng"),
        meetingUrl: b.meetingUrl,
        content: b.content,
        isNightSession: false,
        statusLabel: tenTrangThaiLich[b.status],
        hasSession: false,
      });
      map.set(key, list);
    }

    for (const it of indexedPractice) {
      const s = it.raw;
      if (s.status === "CANCELLED" || s.teacher.id !== selectedTeacherId) continue;
      if (!weekDaySet.has(it.dateYmd)) continue;
      const key = `${it.dateYmd}__${it.shift}`;
      const list = map.get(key) ?? [];
      list.push({
        key: `P-${s.id}`,
        scheduleId: s.id,
        sourceTable: "PRACTICE",
        kind: it.isDat ? "DAT" : "SA_HINH",
        dateYmd: it.dateYmd,
        shift: it.shift,
        startMinutes: it.start.hour * 60 + it.start.minute,
        timeRange: `${it.start.text}–${it.end.text}`,
        title: s.enrollment.student.user.name,
        subtitle: s.enrollment.class?.code ?? `HV #${s.enrollment.id}`,
        resourceLabel: s.vehicle?.plate ?? "Chưa gán xe",
        meetingUrl: null,
        content: s.content,
        isNightSession: it.isNight,
        statusLabel: s.session ? "Đã ghi nhận buổi học" : tenTrangThaiLich[s.status],
        hasSession: Boolean(s.session),
      });
      map.set(key, list);
    }

    for (const list of map.values()) {
      list.sort((a, b) => a.startMinutes - b.startMinutes);
    }
    return map;
  }, [indexedTheory, indexedPractice, selectedTeacherId, weekDaySet]);

  // Danh sách thẻ Backlog đã lọc và sắp xếp ưu tiên theo yêu cầu
  const qNorm = useMemo(() => normalizeSearch(deferredSearchQuery), [deferredSearchQuery]);

  const coursesWithSearch = useMemo(
    () =>
      activeCourses.map((c) => ({
        item: c,
        search: normalizeSearch(`${c.code} ${c.name} ${c.licenseClassCode} ${gearbox[c.transmission]}`),
      })),
    [activeCourses],
  );

  const studentsWithSearch = useMemo(
    () =>
      students.map((st) => ({
        item: st,
        search: normalizeSearch(
          `${st.name} ${st.classCode} ${st.licenseClassCode} ${gearbox[st.transmission]} ${st.assignedTeacherName ?? ""}`,
        ),
      })),
    [students],
  );

  const theoryBacklog = useMemo(() => {
    const out: ActiveCourseOption[] = [];
    for (const { item: c, search } of coursesWithSearch) {
      if (selectedCourseId !== "ALL" && String(c.id) !== selectedCourseId) continue;
      if (qNorm && !search.includes(qNorm)) continue;
      out.push(c);
    }
    return out;
  }, [coursesWithSearch, selectedCourseId, qNorm]);

  const filteredStudents = useMemo(() => {
    const out: SmartStudentOption[] = [];
    for (const { item: st, search } of studentsWithSearch) {
      if (selectedCourseId !== "ALL" && String(st.classId) !== selectedCourseId) continue;
      if (qNorm && !search.includes(qNorm)) continue;
      out.push(st);
    }
    return out;
  }, [studentsWithSearch, selectedCourseId, qNorm]);

  const saHinhBacklog = useMemo(() => {
    return [...filteredStudents].sort((a, b) => {
      // Ưu tiên 1: học viên do giáo viên đang chọn phụ trách
      const aMine = a.assignedTeacherId === selectedTeacherId ? 1 : 0;
      const bMine = b.assignedTeacherId === selectedTeacherId ? 1 : 0;
      if (aMine !== bMine) return bMine - aMine;
      // Ưu tiên 2: còn thiếu chỉ tiêu 2 giờ sa hình (thiếu nhiều lên trước)
      const aDeficit = Math.max(0, a.saHinhMinHours - a.saHinhHours);
      const bDeficit = Math.max(0, b.saHinhMinHours - b.saHinhHours);
      if ((aDeficit > 0) !== (bDeficit > 0)) return aDeficit > 0 ? -1 : 1;
      if (aDeficit !== bDeficit) return bDeficit - aDeficit;
      return a.name.localeCompare(b.name, "vi");
    });
  }, [filteredStudents, selectedTeacherId]);

  const datBacklog = useMemo(() => {
    return [...filteredStudents].sort((a, b) => {
      // Ưu tiên 1: thiếu 2 giờ chạy đêm trước
      const aNightDeficit = Math.max(0, a.datMinNightHours - a.datNightHours);
      const bNightDeficit = Math.max(0, b.datMinNightHours - b.datNightHours);
      if ((aNightDeficit > 0) !== (bNightDeficit > 0)) return aNightDeficit > 0 ? -1 : 1;
      if (aNightDeficit > 0 && bNightDeficit > 0) {
        const aMine = a.assignedTeacherId === selectedTeacherId ? 1 : 0;
        const bMine = b.assignedTeacherId === selectedTeacherId ? 1 : 0;
        if (aMine !== bMine) return bMine - aMine;
        if (aNightDeficit !== bNightDeficit) return bNightDeficit - aNightDeficit;
      }
      // Ưu tiên 2: thiếu định mức km (810 km B / 825 km C1)
      const aKmDeficit = Math.max(0, a.datMinKm - a.datKm);
      const bKmDeficit = Math.max(0, b.datMinKm - b.datKm);
      if ((aKmDeficit > 0) !== (bKmDeficit > 0)) return aKmDeficit > 0 ? -1 : 1;
      if (aKmDeficit > 0 && bKmDeficit > 0) {
        const aMine = a.assignedTeacherId === selectedTeacherId ? 1 : 0;
        const bMine = b.assignedTeacherId === selectedTeacherId ? 1 : 0;
        if (aMine !== bMine) return bMine - aMine;
        if (aKmDeficit !== bKmDeficit) return bKmDeficit - aKmDeficit;
      }
      const aMine = a.assignedTeacherId === selectedTeacherId ? 1 : 0;
      const bMine = b.assignedTeacherId === selectedTeacherId ? 1 : 0;
      if (aMine !== bMine) return bMine - aMine;
      return a.name.localeCompare(b.name, "vi");
    });
  }, [filteredStudents, selectedTeacherId]);

  const courseById = useMemo(() => new Map(activeCourses.map((c) => [c.id, c])), [activeCourses]);
  const studentById = useMemo(() => new Map(students.map((s) => [s.enrollmentId, s])), [students]);

  // Chạy API kiểm tra khả dụng 4 chiều thời gian thực (có AbortController + cache ngắn 15s chống giật/race condition)
  const runFourWayCheck = useCallback(
    async (target: ModalDraft, forceFresh = false) => {
      if (!selectedTeacherId) return;
      checkAbortRef.current?.abort();
      if (!target.dateYmd || !target.startTime || !target.endTime || target.endTime <= target.startTime) {
        setChecking(false);
        setCheckError(null);
        return;
      }

      const targetId = target.payload.kind === "THEORY" ? target.payload.courseId : target.payload.enrollmentId;
      const cacheKey = `${target.payload.kind}:${targetId}:${target.dateYmd}:${target.startTime}:${target.endTime}`;
      const cached = !forceFresh ? checkCacheRef.current.get(cacheKey) : undefined;
      if (cached && Date.now() - cached.ts < 15_000) {
        setChecking(false);
        setCheckError(null);
        setSaveError(null);
        if (target.payload.kind === "THEORY" && cached.theory) {
          setPracticeCheck(null);
          setTheoryCheck(cached.theory);
          const availNorm = cached.theory.availableRooms.map(normalizeRoomOption);
          setSelectedRoom((prev) => (prev && availNorm.includes(prev) ? prev : availNorm[0] ?? ""));
        } else if (target.payload.kind !== "THEORY" && cached.practice) {
          setTheoryCheck(null);
          setPracticeCheck(cached.practice);
          setSelectedVehicleId((prev) =>
            prev && cached.practice!.availableVehicles.some((v) => String(v.id) === prev)
              ? prev
              : cached.practice!.availableVehicles[0]
                ? String(cached.practice!.availableVehicles[0].id)
                : "",
          );
        }
        return;
      }

      const controller = new AbortController();
      checkAbortRef.current = controller;
      setChecking(true);
      setCheckError(null);
      setSaveError(null);

      const startsAt = ghepGioVietNam(target.dateYmd, target.startTime);
      const endsAt = ghepGioVietNam(target.dateYmd, target.endTime);

      if (target.payload.kind === "THEORY") {
        setPracticeCheck(null);
        const res = await call<TheoryWeekCheckResult>(
          "admin/theory-schedules/check-week",
          {
            classId: target.payload.courseId,
            slots: [
              {
                label: `${formatDdMm(target.dateYmd)} (${target.startTime}–${target.endTime})`,
                startsAt,
                endsAt,
              },
            ],
          },
          "POST",
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setChecking(false);
        if (res.error !== null) {
          setCheckError(res.error);
          setTheoryCheck(null);
          return;
        }
        checkCacheRef.current.set(cacheKey, { ts: Date.now(), theory: res.data });
        setTheoryCheck(res.data);
        const firstAvailRoom = res.data.availableRooms[0] ? normalizeRoomOption(res.data.availableRooms[0]) : "";
        setSelectedRoom((prev) => {
          const availNorm = res.data.availableRooms.map(normalizeRoomOption);
          if (prev && availNorm.includes(prev)) return prev;
          return firstAvailRoom;
        });
      } else {
        setTheoryCheck(null);
        const res = await call<PracticeAvailabilityCheckResult>(
          "admin/practice/check",
          {
            enrollmentId: target.payload.enrollmentId,
            startsAt,
            endsAt,
            isDat: target.payload.kind === "DAT",
          },
          "POST",
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setChecking(false);
        if (res.error !== null) {
          setCheckError(res.error);
          setPracticeCheck(null);
          return;
        }
        checkCacheRef.current.set(cacheKey, { ts: Date.now(), practice: res.data });
        setPracticeCheck(res.data);
        setSelectedVehicleId((prev) =>
          prev && res.data.availableVehicles.some((v) => String(v.id) === prev)
            ? prev
            : res.data.availableVehicles[0]
              ? String(res.data.availableVehicles[0].id)
              : "",
        );
      }
    },
    [selectedTeacherId],
  );

  const closeDraftModal = useCallback(() => {
    checkAbortRef.current?.abort();
    setDraft(null);
  }, []);

  const updateDraftSlot = useCallback(
    (patch: Partial<Pick<ModalDraft, "dateYmd" | "shift" | "startTime" | "endTime">>) => {
      setDraft((prev) => {
        if (!prev) return null;
        const next = { ...prev, ...patch };
        void runFourWayCheck(next);
        return next;
      });
    },
    [runFourWayCheck],
  );

  // Mở hộp thoại xác nhận khi thả thẻ vào ô hoặc bấm nút "+" trên thẻ (gọi kiểm tra ngay, không chờ effect/microtask)
  const openDraftModal = useCallback(
    (payload: DragPayload, dateYmd: string, shift: ShiftKey, allowChangeSlot: boolean) => {
      if (!selectedTeacherId) {
        setToast({ type: "err", text: "Chưa có giáo viên đang hoạt động để xếp lịch." });
        return;
      }
      const sh = SHIFTS.find((x) => x.key === shift) ?? SHIFTS[0];
      const nextDraft: ModalDraft = {
        payload,
        dateYmd,
        shift,
        startTime: sh.defaultStart,
        endTime: sh.defaultEnd,
        allowChangeSlot,
      };
      setDraft(nextDraft);
      setTheoryCheck(null);
      setPracticeCheck(null);
      setCheckError(null);
      setSaveError(null);
      setSelectedVehicleId("");

      if (payload.kind === "THEORY") {
        const cls = courseById.get(payload.courseId);
        setNoteContent(cls ? `Lý thuyết ${cls.code}` : "Học lý thuyết");
      } else if (payload.kind === "SA_HINH") {
        setNoteContent("Thực hành Sa hình (1 kèm 1)");
      } else {
        const isNight = tinhPhutChayDem(sh.defaultStart, sh.defaultEnd) > 0;
        setNoteContent(isNight ? "Chạy DAT ban đêm (18:00–22:00)" : "Chạy DAT đường trường");
      }
      void runFourWayCheck(nextDraft);
    },
    [selectedTeacherId, courseById, runFourWayCheck],
  );

  // Tính toán trạng thái hợp lệ & cảnh báo cho Modal đang mở
  const modalValidation = useMemo(() => {
    if (!draft || !selectedTeacherId) {
      return {
        blockErrors: [] as string[],
        softWarnings: [] as string[],
        canSave: false,
        isDatNight: false,
        nightMinutes: 0,
      };
    }

    const blockErrors: string[] = [];
    const softWarnings: string[] = [];

    if (draft.endTime <= draft.startTime) {
      blockErrors.push("Giờ kết thúc phải sau giờ bắt đầu.");
    }

    // Kiểm tra LEAVE / PENDING / Đã dời lịch (khóa ngày cũ) trực tiếp với khoảng giờ đang chọn
    const startMs = Date.parse(ghepGioVietNam(draft.dateYmd, draft.startTime));
    const endMs = Date.parse(ghepGioVietNam(draft.dateYmd, draft.endTime));
    for (const { raw: a, startMs: aStart, endMs: aEnd } of indexedAvailabilities) {
      if (a.teacher.id !== selectedTeacherId) continue;
      if (aStart < endMs && aEnd > startMs) {
        const leaveStatus = a.status ?? "PENDING";
        if (a.type === "LEAVE" && leaveStatus === "APPROVED") {
          blockErrors.push(
            `Giáo viên đã được duyệt nghỉ phép khung giờ này${a.note ? ` (${a.note})` : ""}.`,
          );
        } else if (a.type === "LEAVE" && leaveStatus === "PENDING") {
          softWarnings.push(
            `Giáo viên có đơn xin nghỉ phép CHỜ DUYỆT khung giờ này${a.note ? ` (${a.note})` : ""}. Hãy duyệt hoặc từ chối đơn trước.`,
          );
        }
      }
    }
    for (const { raw: r, startMs: rStart, endMs: rEnd } of indexedRescheduleLocks) {
      if (r.teacher.id !== selectedTeacherId) continue;
      if (rStart < endMs && rEnd > startMs) {
        blockErrors.push(
          `Giáo viên đã báo bận / dời lịch cũ khỏi khung giờ này${r.reason ? ` (${r.reason})` : ""}.`,
        );
      }
    }

    if (draft.payload.kind === "THEORY") {
      if (theoryCheck) {
        blockErrors.push(...theoryCheck.dateErrors, ...theoryCheck.classConflicts);
        const tRow = theoryCheck.teachers.find((t) => t.id === selectedTeacherId);
        if (tRow && !tRow.available) {
          blockErrors.push(
            `Giáo viên ${tRow.name} không rảnh: ${tRow.busyLabels.join(", ") || "trùng lịch hoặc nghỉ phép"}.`,
          );
        }
        if (tRow && tRow.warningLabels.length > 0 && softWarnings.length === 0) {
          softWarnings.push(`Giáo viên ${tRow.name}: ${tRow.warningLabels.join(", ")}.`);
        }

        if (theoryCheck.availableRooms.length === 0 && selectedRoom !== PHONG_HOC_ONLINE) {
          blockErrors.push("Hết 3 phòng học trực tiếp trong khung giờ này. Vui lòng chọn mở lớp Học Online.");
        } else if (!selectedRoom) {
          blockErrors.push("Vui lòng chọn 1 phòng học trống hoặc mở lớp Học Online.");
        }
      }
      const dedupBlocks = [...new Set(blockErrors)];
      const dedupWarns = [...new Set(softWarnings)];
      return {
        blockErrors: dedupBlocks,
        softWarnings: dedupWarns,
        canSave: Boolean(!checking && !checkError && theoryCheck && dedupBlocks.length === 0),
        isDatNight: false,
        nightMinutes: 0,
      };
    } else {
      const nightMinutes =
        draft.payload.kind === "DAT" ? tinhPhutChayDem(draft.startTime, draft.endTime) : 0;
      const isDatNight = draft.payload.kind === "DAT" && (Boolean(practiceCheck?.isNightSession) || nightMinutes > 0);

      if (practiceCheck) {
        blockErrors.push(...practiceCheck.blockReasons, ...practiceCheck.studentConflicts);
        const tRow = practiceCheck.teachers.find((t) => t.id === selectedTeacherId);
        if (tRow && !tRow.available) {
          blockErrors.push(`Giáo viên ${tRow.name}: ${tRow.busyReason ?? "bận lịch khác"}.`);
        }
        if (tRow && tRow.warningReason && softWarnings.length === 0) {
          softWarnings.push(`Giáo viên ${tRow.name}: ${tRow.warningReason}.`);
        }
        if (practiceCheck.availableVehicles.length === 0) {
          blockErrors.push(
            `Hết xe tập lái rảnh khớp hạng ${practiceCheck.licenseClassCode} (${gearbox[practiceCheck.transmission]}) trong khung giờ này.`,
          );
        } else if (!selectedVehicleId) {
          blockErrors.push("Vui lòng chọn 1 xe tập lái rảnh.");
        }
      }

      const dedupBlocks = [...new Set(blockErrors)];
      const dedupWarns = [...new Set(softWarnings)];
      return {
        blockErrors: dedupBlocks,
        softWarnings: dedupWarns,
        canSave: Boolean(!checking && !checkError && practiceCheck && dedupBlocks.length === 0),
        isDatNight,
        nightMinutes: practiceCheck?.nightMinutes ?? nightMinutes,
      };
    }
  }, [
    draft,
    selectedTeacherId,
    indexedAvailabilities,
    indexedRescheduleLocks,
    theoryCheck,
    practiceCheck,
    selectedRoom,
    selectedVehicleId,
    checking,
    checkError,
  ]);

  // Lưu lịch lên máy chủ (chạy lại kiểm tra 4 chiều nguyên tử chống tranh chấp)
  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !selectedTeacherId || !modalValidation.canSave) return;

    setSaving(true);
    setSaveError(null);

    const startsAt = ghepGioVietNam(draft.dateYmd, draft.startTime);
    const endsAt = ghepGioVietNam(draft.dateYmd, draft.endTime);

    if (draft.payload.kind === "THEORY") {
      const err = await send<BuoiLyThuyet>(
        "admin/theory-schedules",
        {
          classId: draft.payload.courseId,
          teacherId: selectedTeacherId,
          startsAt,
          endsAt,
          room: selectedRoom,
          meetingUrl: layLinkPhongOnline(selectedRoom),
          content: noteContent.trim() || "Học lý thuyết",
        },
        "POST",
        (data) => {
          if (data?.id) setTheoryList((prev) => [data, ...prev.filter((x) => x.id !== data.id)]);
        },
      );
      setSaving(false);
      if (err) {
        setSaveError(err);
        checkCacheRef.current.clear();
        void runFourWayCheck(draft, true);
        return;
      }
      checkCacheRef.current.clear();
      const cls = courseById.get(draft.payload.courseId);
      setToast({
        type: "ok",
        text: `Đã xếp buổi Lý thuyết lớp ${cls?.code ?? ""} (${formatDdMm(draft.dateYmd)} ${draft.startTime}–${draft.endTime}) và gửi thông báo tới GV & lớp.`,
      });
    } else {
      let finalContent = noteContent.trim();
      if (draft.payload.kind === "DAT") {
        if (!/\bdat\b/i.test(finalContent)) {
          finalContent = finalContent ? `Chạy DAT — ${finalContent}` : "Chạy DAT đường trường";
        }
      } else if (!finalContent) {
        finalContent = "Thực hành Sa hình (1 kèm 1)";
      }

      const err = await send<Schedule>(
        "admin/practice/schedules",
        {
          enrollmentId: draft.payload.enrollmentId,
          teacherId: selectedTeacherId,
          vehicleId: Number(selectedVehicleId),
          startsAt,
          endsAt,
          content: finalContent,
          sessionType: draft.payload.kind === "DAT" ? "DAT" : "SA_HINH",
        },
        "POST",
        (data) => {
          if (data?.id) setPracticeList((prev) => [data, ...prev.filter((x) => x.id !== data.id)]);
        },
      );
      setSaving(false);
      if (err) {
        setSaveError(err);
        checkCacheRef.current.clear();
        void runFourWayCheck(draft, true);
        return;
      }
      checkCacheRef.current.clear();
      const st = studentById.get(draft.payload.enrollmentId);
      setToast({
        type: "ok",
        text: `Đã xếp buổi ${draft.payload.kind === "DAT" ? "Chạy DAT" : "Sa hình"} cho ${st?.name ?? ""} (${formatDdMm(draft.dateYmd)} ${draft.startTime}–${draft.endTime}) và gửi thông báo tới GV & Học viên.`,
      });
    }

    closeDraftModal();
  }

  // Hủy lịch ngay trên thẻ ở lưới
  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelError(null);
    const endpoint =
      cancelTarget.sourceTable === "THEORY"
        ? `admin/theory-schedules/${cancelTarget.scheduleId}`
        : `admin/practice/schedules/${cancelTarget.scheduleId}`;
    const err = await send(endpoint, { status: "CANCELLED" }, "PATCH");
    setCancelling(false);
    if (err) {
      setCancelError(err);
      return;
    }
    if (cancelTarget.sourceTable === "THEORY") {
      setTheoryList((prev) =>
        prev.map((x) => (x.id === cancelTarget.scheduleId ? { ...x, status: "CANCELLED" } : x)),
      );
    } else {
      setPracticeList((prev) =>
        prev.map((x) => (x.id === cancelTarget.scheduleId ? { ...x, status: "CANCELLED" } : x)),
      );
    }
    checkCacheRef.current.clear();
    setToast({
      type: "ok",
      text: `Đã hủy lịch ${cancelTarget.title} (${formatDdMm(cancelTarget.dateYmd)} · ${cancelTarget.timeRange}).`,
    });
    setCancelTarget(null);
  }

  const handlePublishTimetable = async () => {
    if (!selectedTeacher) return;
    setPublishPending(true);
    setPublishResult(null);
    try {
      const res = await fetch("/api/admin/schedules/publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          teacherId: selectedTeacher.id,
          weekStart: weekDays[0],
          weekEnd: weekDays[6],
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setPublishResult({
          type: "err",
          text: data?.message ?? "Không thể xác nhận lưu thời khóa biểu tuần này.",
        });
      } else {
        phatTinHieuDongBo("admin/schedules/publish");
        setPublishResult({
          type: "ok",
          text: `Đã xác nhận lưu thời khóa biểu tuần ${data.weekLabel} (${data.total} buổi) — đã gửi thông báo và tải lịch lên phía Giáo viên & ${data.notifiedStudents} Học viên.`,
        });
      }
    } catch {
      setPublishResult({ type: "err", text: "Không thể kết nối máy chủ khi phát hành thời khóa biểu." });
    } finally {
      setPublishPending(false);
    }
  };

  // Drag handlers (CHỈ kéo từ Backlog -> nhân bản)
  const handleBacklogDragStart = useCallback((e: React.DragEvent, payload: DragPayload) => {
    setDraggingPayload(payload);
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData("application/json", JSON.stringify(payload));
  }, []);

  const handleBacklogDragEnd = useCallback(() => {
    setDraggingPayload(null);
    setDragOverCell(null);
  }, []);

  const handleCellDragOver = (e: React.DragEvent, cellKey: string, isLocked: boolean) => {
    if (isLocked) {
      e.dataTransfer.dropEffect = "none";
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    if (dragOverCell !== cellKey) setDragOverCell(cellKey);
  };

  const handleCellDrop = (e: React.DragEvent, dayYmd: string, shift: ShiftKey, isLocked: boolean) => {
    e.preventDefault();
    setDragOverCell(null);
    const raw = e.dataTransfer.getData("application/json");
    let payload: DragPayload | null = draggingPayload;
    if (!payload && raw) {
      try {
        payload = JSON.parse(raw) as DragPayload;
      } catch {
        payload = null;
      }
    }
    setDraggingPayload(null);
    if (!payload) return;
    if (isLocked) {
      setToast({
        type: "err",
        text: `Không thể thả thẻ vào ${formatDdMm(dayYmd)}: Giáo viên đã được duyệt nghỉ phép hoặc đã dời lịch (báo bận) ở ca này.`,
      });
      return;
    }
    openDraftModal(payload, dayYmd, shift, false);
  };

  // Tìm ngày + ca rảnh mặc định khi bấm nút "+" nhanh trên thẻ
  const findFirstUnlockedSlot = useCallback((): { dateYmd: string; shift: ShiftKey } => {
    const startDay = weekDaySet.has(todayYmd) ? todayYmd : weekDays[0];
    const orderedDays = [startDay, ...weekDays.filter((d) => d !== startDay)];
    for (const d of orderedDays) {
      for (const sh of SHIFTS) {
        const av = cellAvailabilityMap.get(`${d}__${sh.key}`);
        if (!av || (av.leaves.length === 0 && av.rescheduleLocks.length === 0)) {
          return { dateYmd: d, shift: sh.key };
        }
      }
    }
    return { dateYmd: weekDays[0], shift: "MORNING" };
  }, [weekDaySet, todayYmd, weekDays, cellAvailabilityMap]);

  const weekEndYmd = weekDays[6];
  const selectedTeacherTotal = selectedTeacherId ? teacherWeekCounts.get(selectedTeacherId) ?? 0 : 0;

  return (
    <div className="space-y-4">
      {/* Toast thông báo */}
      {toast ? (
        <div
          role={toast.type === "err" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold ${
            toast.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === "ok" ? <CheckCircle2 className="size-4 shrink-0" /> : <AlertTriangle className="size-4 shrink-0" />}
            {toast.text}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="cursor-pointer rounded p-1 hover:bg-black/5"
            aria-label="Đóng thông báo"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      {/* Thanh điều khiển trên cùng */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-12 lg:items-end">
          {/* 1. Chọn Giáo viên đang hoạt động */}
          <div className="lg:col-span-4">
            <label htmlFor="trello-teacher-select" className="block text-xs font-bold uppercase text-slate-600">
              Giáo viên giảng dạy ({teachers.length} đang hoạt động)
            </label>
            <select
              id="trello-teacher-select"
              value={selectedTeacherId ?? ""}
              onChange={(e) => changeTeacher(Number(e.target.value))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-sign focus:outline-none"
            >
              {teachers.length === 0 ? (
                <option value="">Chưa có giáo viên đang hoạt động</option>
              ) : (
                teachers.map((t) => {
                  const cnt = teacherWeekCounts.get(t.id) ?? 0;
                  return (
                    <option key={t.id} value={t.id}>
                      {t.name} — {cnt} buổi tuần này
                    </option>
                  );
                })
              )}
            </select>
          </div>

          {/* 2. Bộ chọn Tuần */}
          <div className="lg:col-span-4">
            <span className="block text-xs font-bold uppercase text-slate-600">
              Tuần làm việc ({formatDdMm(weekMonday)} – {formatDdMmYyyy(weekEndYmd)})
            </span>
            <div className="mt-1 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => changeWeek(addDaysYmd(weekMonday, -7))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <ChevronLeft className="size-3.5" />
                Tuần trước
              </button>
              <button
                type="button"
                onClick={() => changeWeek(getMondayYmd(todayYmd))}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-navy px-3 py-2 text-xs font-bold text-white hover:opacity-95"
              >
                <Calendar className="size-3.5" />
                Tuần này
              </button>
              <button
                type="button"
                onClick={() => changeWeek(addDaysYmd(weekMonday, 7))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Tuần sau
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>

          {/* 3. Lọc theo Khóa học đang hoạt động */}
          <div className="lg:col-span-2">
            <label htmlFor="trello-course-filter" className="block text-xs font-bold uppercase text-slate-600">
              Khóa học ({activeCourses.length})
            </label>
            <select
              id="trello-course-filter"
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800"
            >
              <option value="ALL">Tất cả khóa mở</option>
              {activeCourses.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.code} ({c.licenseClassCode})
                </option>
              ))}
            </select>
          </div>

          {/* 4. Tìm kiếm nhanh học viên / khóa */}
          <div className="lg:col-span-2">
            <label htmlFor="trello-search" className="block text-xs font-bold uppercase text-slate-600">
              Tìm học viên / khóa
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-slate-400" />
              <input
                id="trello-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tên HV, mã khóa..."
                className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-2.5 pl-8 text-sm text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Chú thích màu sắc nhanh */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-sky-800">
              <span className="size-2.5 rounded-full bg-sky-600" /> Lý thuyết
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-orange-800">
              <span className="size-2.5 rounded-full bg-orange-600" /> Sa hình
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-purple-800">
              <span className="size-2.5 rounded-full bg-purple-600" /> Chạy DAT
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
              <span className="size-2.5 rounded bg-red-200 ring-1 ring-red-400" /> Nghỉ phép (Khóa thả)
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
              <span className="size-2.5 rounded bg-amber-200 ring-1 ring-amber-400" /> Báo bận (Cảnh báo mềm)
            </span>
          </div>
          {inactiveCourseCount > 0 ? (
            <span className="text-[11px] text-slate-500">
              Đang ẩn {inactiveCourseCount} khóa đã kết thúc/đóng đăng ký.
            </span>
          ) : null}
        </div>
      </section>

      {/* Bố cục 2 cột song song: Cột trái Backlog Trello + Cột phải Lưới tuần 7 ngày × 3 ca */}
      <div className="grid gap-5 xl:grid-cols-[330px_minmax(0,1fr)] xl:items-start">
        {/* CỘT TRÁI: BACKLOG THẺ KÉO KIỂU TRELLO */}
        <aside className="rounded-xl border border-slate-200/90 bg-white shadow-sm xl:sticky xl:top-4">
          <div className="border-b border-slate-100 p-3.5">
            <h2 className="text-sm font-extrabold text-slate-900">Kho thẻ xếp lịch (Backlog)</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Kéo thẻ thả sang lưới tuần bên phải (<strong>nhân bản</strong> — thẻ gốc giữ nguyên) hoặc bấm <strong>+</strong>.
            </p>
            {/* 3 Tab màu rõ ràng */}
            <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setBacklogTab("THEORY")}
                className={`flex cursor-pointer flex-col items-center rounded-md px-1.5 py-1.5 text-[11px] font-bold transition ${
                  backlogTab === "THEORY"
                    ? "bg-sky-600 text-white shadow-xs"
                    : "text-slate-700 hover:bg-white/80"
                }`}
              >
                <span>Lý thuyết</span>
                <span className="text-[10px] opacity-90">({theoryBacklog.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setBacklogTab("SA_HINH")}
                className={`flex cursor-pointer flex-col items-center rounded-md px-1.5 py-1.5 text-[11px] font-bold transition ${
                  backlogTab === "SA_HINH"
                    ? "bg-orange-600 text-white shadow-xs"
                    : "text-slate-700 hover:bg-white/80"
                }`}
              >
                <span>Sa hình</span>
                <span className="text-[10px] opacity-90">({saHinhBacklog.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setBacklogTab("DAT")}
                className={`flex cursor-pointer flex-col items-center rounded-md px-1.5 py-1.5 text-[11px] font-bold transition ${
                  backlogTab === "DAT"
                    ? "bg-purple-600 text-white shadow-xs"
                    : "text-slate-700 hover:bg-white/80"
                }`}
              >
                <span>Chạy DAT</span>
                <span className="text-[10px] opacity-90">({datBacklog.length})</span>
              </button>
            </div>
            {/* Ô tìm kiếm nhanh thẻ trong kho Backlog */}
            <div className="relative mt-2.5">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  backlogTab === "THEORY"
                    ? "Tìm mã khóa, tên khóa, hạng..."
                    : "Tìm tên học viên, mã khóa, hạng..."
                }
                aria-label="Tìm kiếm thẻ xếp lịch"
                className="w-full rounded-lg border border-slate-300 bg-slate-50/70 py-1.5 pl-3 pr-7 text-xs text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-xs font-bold text-slate-400 hover:text-slate-700"
                >
                  ✕
                </button>
              ) : null}
            </div>
          </div>

          <div className="max-h-[680px] space-y-2.5 overflow-y-auto p-3">
            <BacklogCardList
              backlogTab={backlogTab}
              theoryBacklog={theoryBacklog}
              saHinhBacklog={saHinhBacklog}
              datBacklog={datBacklog}
              weeklyCountsByTarget={weeklyCountsByTarget}
              selectedTeacherId={selectedTeacherId}
              cellAvailabilityMap={cellAvailabilityMap}
              onDragStart={handleBacklogDragStart}
              onDragEnd={handleBacklogDragEnd}
              findFirstUnlockedSlot={findFirstUnlockedSlot}
              onOpenDraft={openDraftModal}
            />
          </div>
        </aside>

        {/* CỘT PHẢI: THỜI KHÓA BIỂU 7 NGÀY × 3 CA */}
        <section className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <User className="size-4 text-sign" />
                <span className="text-sm font-extrabold text-slate-900">
                  {selectedTeacher ? `Thời khóa biểu dạy & học — GV: ${selectedTeacher.name}` : "Chưa chọn giáo viên"}
                </span>
                <span className="rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {selectedTeacherTotal} buổi tuần này
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Xếp lịch chung cho cả Giáo viên và Học viên. Sau khi xếp xong, bấm <strong>Xác nhận lưu thời khóa biểu</strong> để gửi thông báo &amp; tải lịch lên bên họ.
              </p>
            </div>
            <button
              type="button"
              disabled={!selectedTeacher || selectedTeacherTotal === 0 || publishPending}
              onClick={() => void handlePublishTimetable()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="size-4" />
              {publishPending ? "Đang gửi lịch..." : "Xác nhận lưu thời khóa biểu"}
            </button>
          </div>

          {publishResult ? (
            <div
              role="status"
              className={`border-b px-4 py-2.5 text-xs font-semibold ${
                publishResult.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {publishResult.text}
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] table-fixed border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="w-28 border-r border-slate-200 p-2.5 text-left text-xs font-extrabold uppercase text-slate-600">
                    Ca dạy
                  </th>
                  {weekDays.map((dayYmd, idx) => {
                    const isToday = dayYmd === todayYmd;
                    return (
                      <th
                        key={dayYmd}
                        className={`border-r border-slate-200 p-2 text-center last:border-r-0 ${
                          isToday ? "bg-sky-50" : ""
                        }`}
                      >
                        <div className={`text-xs font-extrabold ${isToday ? "text-sign" : "text-slate-800"}`}>
                          {DAY_LABELS[idx]}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-slate-500">
                          {formatDdMm(dayYmd)}
                          {isToday ? (
                            <span className="ml-1 rounded bg-sign px-1 py-0.5 text-[9px] font-bold text-white">
                              Hôm nay
                            </span>
                          ) : null}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {SHIFTS.map((sh) => (
                  <tr key={sh.key} className="border-b border-slate-200 last:border-b-0">
                    <td className="border-r border-slate-200 bg-slate-50/70 p-2.5 align-top">
                      <div className="text-xs font-extrabold text-slate-900">{sh.label}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="size-3 shrink-0" />
                        <span>{sh.subLabel}</span>
                      </div>
                      {sh.key === "EVENING" ? (
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                          <Moon className="size-2.5" /> Chạy đêm
                        </span>
                      ) : null}
                    </td>

                    {weekDays.map((dayYmd) => {
                      const cellKey = `${dayYmd}__${sh.key}`;
                      const cards = gridMap.get(cellKey) ?? [];
                      const av = cellAvailabilityMap.get(cellKey) ?? {
                        leaves: [],
                        busies: [],
                        rescheduleLocks: [],
                      };
                      const hasLeave = av.leaves.length > 0;
                      const hasRescheduleLock = av.rescheduleLocks.length > 0;
                      const isLocked = hasLeave || hasRescheduleLock;
                      const hasBusy = !isLocked && av.busies.length > 0;
                      const isDragOver = dragOverCell === cellKey;

                      let cellBg = "bg-white";
                      if (isLocked) cellBg = "bg-red-50/90";
                      else if (isDragOver) cellBg = "bg-sky-100/80 ring-2 ring-inset ring-sky-500";
                      else if (hasBusy) cellBg = "bg-amber-50/80";
                      else if (draggingPayload) cellBg = "bg-slate-50/40 hover:bg-sky-50/50";

                      return (
                        <td
                          key={cellKey}
                          onDragOver={(e) => handleCellDragOver(e, cellKey, isLocked)}
                          onDragLeave={() => {
                            if (dragOverCell === cellKey) setDragOverCell(null);
                          }}
                          onDrop={(e) => handleCellDrop(e, dayYmd, sh.key, isLocked)}
                          className={`h-36 border-r border-slate-200 p-1.5 align-top transition last:border-r-0 ${cellBg}`}
                        >
                          <div className="flex h-full flex-col gap-1.5">
                            {/* Trạng thái Nghỉ phép (KHÓA) */}
                            {hasLeave ? (
                              <div className="rounded-lg border border-red-300 bg-red-100/80 px-2 py-1.5 text-[11px] text-red-900">
                                <div className="flex items-center gap-1 font-extrabold">
                                  <Lock className="size-3 shrink-0" />
                                  Nghỉ phép
                                </div>
                                {av.leaves[0]?.note ? (
                                  <p className="mt-0.5 line-clamp-2 text-[10px] text-red-800">{av.leaves[0].note}</p>
                                ) : null}
                                <p className="mt-0.5 text-[10px] font-semibold text-red-700">Đã khóa xếp lịch</p>
                              </div>
                            ) : null}

                            {/* Trạng thái Khóa lịch cũ sau khi GV dời lịch (Báo bận) */}
                            {hasRescheduleLock ? (
                              <div className="rounded-lg border border-red-300 bg-red-100/90 px-2 py-1.5 text-[11px] text-red-950">
                                <div className="flex items-center gap-1 font-extrabold">
                                  <Lock className="size-3 shrink-0 text-red-700" />
                                  Đã dời lịch (Báo bận)
                                </div>
                                <p className="mt-0.5 font-mono text-[10px] font-semibold text-red-800">
                                  {gioPhutVietNam(av.rescheduleLocks[0].oldStartsAt).text}–
                                  {gioPhutVietNam(av.rescheduleLocks[0].oldEndsAt).text}
                                </p>
                                {av.rescheduleLocks[0]?.reason ? (
                                  <p className="mt-0.5 line-clamp-2 text-[10px] text-red-800">
                                    {av.rescheduleLocks[0].reason}
                                  </p>
                                ) : null}
                                <p className="mt-0.5 text-[10px] font-semibold text-red-700">
                                  Đã khóa ngày cũ
                                </p>
                              </div>
                            ) : null}

                            {/* Trạng thái Đơn nghỉ chờ duyệt (Cảnh báo mềm) */}
                            {hasBusy ? (
                              <div className="rounded-lg border border-amber-300 bg-amber-100/80 px-2 py-1 text-[10px] text-amber-950">
                                <div className="flex items-center gap-1 font-extrabold">
                                  <AlertTriangle className="size-3 shrink-0 text-amber-700" />
                                  Nghỉ phép chờ duyệt
                                </div>
                                {av.busies[0]?.note ? (
                                  <p className="mt-0.5 line-clamp-1 text-[10px] text-amber-900">{av.busies[0].note}</p>
                                ) : null}
                              </div>
                            ) : null}

                            {/* Các thẻ lịch đã xếp (KHÔNG draggable) */}
                            {cards.map((card) => {
                              const st = GRID_CARD_STYLES[card.kind];
                              return (
                                <div
                                  key={card.key}
                                  className={`rounded-lg border p-2 text-[11px] shadow-2xs ${st.card}`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold ${st.badge}`}>
                                      {st.label}
                                    </span>
                                    <span className="font-mono text-[10px] font-bold">{card.timeRange}</span>
                                  </div>

                                  <p className="mt-1 truncate font-extrabold text-slate-900" title={card.title}>
                                    {card.title}
                                  </p>
                                  <p className="truncate text-[10px] text-slate-600" title={card.subtitle}>
                                    {card.subtitle}
                                  </p>

                                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] font-semibold">
                                    {card.sourceTable === "THEORY" ? (
                                      card.meetingUrl ? (
                                        <a
                                          href={card.meetingUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-0.5 text-sky-700 underline"
                                        >
                                          <Video className="size-2.5" />
                                          Online
                                          <ExternalLink className="size-2.5" />
                                        </a>
                                      ) : (
                                        <span className="inline-flex items-center gap-0.5 text-sky-900">
                                          <BookOpen className="size-2.5" />
                                          {card.resourceLabel}
                                        </span>
                                      )
                                    ) : (
                                      <span className="inline-flex items-center gap-0.5 font-mono text-slate-800">
                                        {card.kind === "DAT" ? (
                                          <Route className="size-2.5 text-purple-700" />
                                        ) : (
                                          <Car className="size-2.5 text-orange-700" />
                                        )}
                                        {card.resourceLabel}
                                      </span>
                                    )}

                                    {card.isNightSession ? (
                                      <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                        <Moon className="size-2.5" /> Chạy đêm
                                      </span>
                                    ) : null}
                                  </div>

                                  <div className="mt-1.5 flex items-center justify-between gap-1 border-t border-black/10 pt-1">
                                    <span className="truncate text-[9px] text-slate-600">{card.statusLabel}</span>
                                    {card.hasSession ? (
                                      <span
                                        title="Buổi học đã được ghi nhận, không thể hủy"
                                        className="inline-flex items-center gap-0.5 text-[9px] font-bold text-slate-500"
                                      >
                                        <Lock className="size-2.5" /> Đã ghi
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCancelError(null);
                                          setCancelTarget({
                                            scheduleId: card.scheduleId,
                                            sourceTable: card.sourceTable,
                                            title: card.title,
                                            timeRange: card.timeRange,
                                            dateYmd: card.dateYmd,
                                          });
                                        }}
                                        className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-bold text-red-700 hover:bg-red-100"
                                      >
                                        <Trash2 className="size-2.5" />
                                        Hủy lịch
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}

                            {/* Gợi ý vùng thả khi ô đang trống và không khóa */}
                            {cards.length === 0 && !hasLeave ? (
                              <div
                                className={`flex flex-1 items-center justify-center rounded-lg border border-dashed text-[10px] ${
                                  isDragOver
                                    ? "border-sky-500 bg-sky-50 font-bold text-sky-700"
                                    : draggingPayload
                                      ? "border-sky-300 text-sky-600"
                                      : "border-slate-200 text-slate-400"
                                }`}
                              >
                                {isDragOver ? "Thả để xếp lịch" : draggingPayload ? "Thả thẻ vào đây" : "Trống"}
                              </div>
                            ) : null}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* HỘP THOẠI XÁC NHẬN NHANH BƯỚC 2 (KIỂM TRA 4 CHIỀU -> CHỌN TÀI NGUYÊN -> LƯU) */}
      {draft ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-schedule-title"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold text-white ${
                      draft.payload.kind === "THEORY"
                        ? "bg-sky-600"
                        : draft.payload.kind === "SA_HINH"
                          ? "bg-orange-600"
                          : "bg-purple-600"
                    }`}
                  >
                    {draft.payload.kind === "THEORY"
                      ? "Lý thuyết"
                      : draft.payload.kind === "SA_HINH"
                        ? "Sa hình (1 kèm 1)"
                        : "Chạy DAT (1 kèm 1)"}
                  </span>
                  {modalValidation.isDatNight ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                      <Moon className="size-3" /> Tự bật cờ Chạy đêm ({modalValidation.nightMinutes} phút)
                    </span>
                  ) : null}
                </div>
                <h3 id="modal-schedule-title" className="mt-1.5 text-lg font-extrabold text-slate-900">
                  {draft.payload.kind === "THEORY"
                    ? (() => {
                        const c = courseById.get(draft.payload.courseId);
                        return c ? `${c.code} — ${c.name}` : "Xếp buổi Lý thuyết";
                      })()
                    : (() => {
                        const st = studentById.get(draft.payload.enrollmentId);
                        return st ? `${st.name} (${st.classCode})` : "Xếp buổi Thực hành";
                      })()}
                </h3>
                <p className="text-xs text-slate-600">
                  Giáo viên phụ trách buổi: <strong>{selectedTeacher?.name}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={closeDraftModal}
                className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Đóng hộp thoại"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSchedule} className="space-y-4 p-5">
              {/* Ngày, Ca và khung giờ */}
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
                  Ngày học
                  <select
                    value={draft.dateYmd}
                    onChange={(e) => updateDraftSlot({ dateYmd: e.target.value })}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal"
                  >
                    {weekDays.map((d, idx) => (
                      <option key={d} value={d}>
                        {DAY_LABELS[idx]} ({formatDdMmYyyy(d)})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-bold text-slate-700">
                  Từ giờ
                  <input
                    type="time"
                    required
                    value={draft.startTime}
                    onChange={(e) => updateDraftSlot({ startTime: e.target.value })}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal"
                  />
                </label>

                <label className="block text-xs font-bold text-slate-700">
                  Đến giờ
                  <input
                    type="time"
                    required
                    value={draft.endTime}
                    onChange={(e) => updateDraftSlot({ endTime: e.target.value })}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal"
                  />
                </label>
              </div>

              {/* Chọn nhanh ca nếu mở qua nút "+" */}
              {draft.allowChangeSlot ? (
                <div className="flex flex-wrap gap-1.5">
                  {SHIFTS.map((sh) => (
                    <button
                      key={sh.key}
                      type="button"
                      onClick={() =>
                        updateDraftSlot({
                          shift: sh.key,
                          startTime: sh.defaultStart,
                          endTime: sh.defaultEnd,
                        })
                      }
                      className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold ${
                        draft.shift === sh.key
                          ? "border-navy bg-navy text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {sh.label} ({sh.defaultStart}–{sh.defaultEnd})
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Trạng thái kiểm tra 4 chiều */}
              {checking ? (
                <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-xs font-semibold text-sky-900">
                  <Loader2 className="size-4 animate-spin" />
                  Đang kiểm tra khả dụng 4 chiều (Khóa học · Giáo viên · Học viên/Lớp · Phòng/Xe)...
                </div>
              ) : null}

              {checkError ? (
                <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-bold text-red-800">
                  Lỗi kiểm tra khả dụng: {checkError}
                </div>
              ) : null}

              {/* Cảnh báo đỏ chặn lưu */}
              {!checking && modalValidation.blockErrors.length > 0 ? (
                <div role="alert" className="rounded-xl border-2 border-red-300 bg-red-50 p-3.5 text-xs text-red-900">
                  <p className="flex items-center gap-1.5 font-extrabold text-red-800">
                    <AlertTriangle className="size-4 shrink-0" />
                    Không thể lưu lịch (nút Lưu đã bị khóa):
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5">
                    {modalValidation.blockErrors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Cảnh báo mềm nếu GV báo bận BUSY */}
              {!checking && modalValidation.softWarnings.length > 0 ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <p className="flex items-center gap-1.5 font-extrabold text-amber-800">
                    <AlertTriangle className="size-4 shrink-0" />
                    Lưu ý mềm (vẫn có thể lưu nếu đã xác nhận với giáo viên):
                  </p>
                  <ul className="mt-1 list-disc pl-5">
                    {modalValidation.softWarnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Chọn tài nguyên: 3 PHÒNG HỌC THẬT 101, 102, 103 + Học Online khi hết phòng */}
              {draft.payload.kind === "THEORY" && theoryCheck ? (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-800">
                      Chọn phòng học trực tiếp ({theoryCheck.availableRooms.length}/{theoryCheck.rooms.length} phòng trống)
                    </span>
                    <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                      Hết 3 phòng có thể mở Học Online
                    </span>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3">
                    {theoryCheck.rooms.map((r) => {
                      const normName = normalizeRoomOption(r.room);
                      return (
                        <label
                          key={r.room}
                          className={`flex flex-col rounded-lg border-2 p-2.5 text-xs transition ${
                            !r.available
                              ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                              : selectedRoom === normName
                                ? "cursor-pointer border-sky-600 bg-sky-50 text-sky-950"
                                : "cursor-pointer border-slate-200 bg-white text-slate-800"
                          }`}
                        >
                          <span className="flex items-center gap-1.5 font-bold">
                            <input
                              type="radio"
                              name="trello-room"
                              disabled={!r.available}
                              checked={selectedRoom === normName}
                              onChange={() => setSelectedRoom(normName)}
                            />
                            {normName}
                          </span>
                          <span className={`mt-0.5 text-[11px] ${r.available ? "text-emerald-700" : "text-red-600"}`}>
                            {r.available ? "Phòng trống" : r.busyLabels.join(", ") || "Đang bận"}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  {theoryCheck.availableRooms.length === 0 ? (
                    <label
                      className={`flex cursor-pointer flex-col rounded-lg border-2 p-2.5 text-xs transition ${
                        selectedRoom === PHONG_HOC_ONLINE
                          ? "border-sky-600 bg-sky-50 text-sky-950"
                          : "border-slate-200 bg-white text-slate-800 hover:border-sky-300"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2 font-bold">
                        <span className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name="trello-room"
                            checked={selectedRoom === PHONG_HOC_ONLINE}
                            onChange={() => setSelectedRoom(PHONG_HOC_ONLINE)}
                          />
                          Mở lớp Học Online (Google Meet)
                        </span>
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                          Hết phòng trực tiếp
                        </span>
                      </span>
                      <span className="mt-1 font-mono text-[10px] text-sky-700">
                        {layLinkPhongOnline(PHONG_HOC_ONLINE)}
                      </span>
                    </label>
                  ) : null}
                </div>
              ) : null}

              {/* Chọn tài nguyên: XE TẬP LÁI RẢNH ĐÚNG HẠNG / HỘP SỐ (Sa hình & DAT) */}
              {draft.payload.kind !== "THEORY" && practiceCheck ? (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                    <Car className="size-4 text-emerald-700" />
                    Chọn xe tập lái rảnh khớp hạng {practiceCheck.licenseClassCode} (
                    {gearbox[practiceCheck.transmission]}) — {practiceCheck.availableVehicles.length}/
                    {practiceCheck.vehicles.length} xe rảnh:
                  </p>
                  {practiceCheck.vehicles.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {practiceCheck.vehicles.map((v) => (
                        <label
                          key={v.id}
                          className={`flex flex-col rounded-lg border-2 p-2.5 text-xs transition ${
                            !v.available
                              ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                              : selectedVehicleId === String(v.id)
                                ? "cursor-pointer border-emerald-600 bg-emerald-50 text-emerald-950"
                                : "cursor-pointer border-slate-200 bg-white text-slate-800"
                          }`}
                        >
                          <span className="flex items-center gap-1.5 font-mono font-bold">
                            <input
                              type="radio"
                              name="trello-vehicle"
                              disabled={!v.available}
                              checked={selectedVehicleId === String(v.id)}
                              onChange={() => setSelectedVehicleId(String(v.id))}
                            />
                            {v.plate}
                          </span>
                          <span className={`mt-0.5 text-[11px] ${v.available ? "text-emerald-700" : "text-red-600"}`}>
                            {v.available ? "Xe rảnh" : v.busyReason ?? "Đang bận"}
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-red-700">
                      Chưa có xe tập lái nào đang hoạt động cho hạng {practiceCheck.licenseClassCode} (
                      {gearbox[practiceCheck.transmission]}).
                    </p>
                  )}
                </div>
              ) : null}

              {/* Nội dung / ghi chú buổi học */}
              <label className="block text-xs font-bold text-slate-700">
                Nội dung / Ghi chú buổi học
                <input
                  type="text"
                  maxLength={500}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Nhập nội dung buổi học..."
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                />
              </label>

              {saveError ? (
                <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs font-bold text-red-800">
                  {saveError}
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={closeDraftModal}
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={saving || !modalValidation.canSave}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-navy px-5 py-2 text-xs font-bold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {saving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  {saving ? "Đang lưu lịch..." : "Xác nhận & Lưu lịch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* HỘP THOẠI XÁC NHẬN HỦY LỊCH */}
      {cancelTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-cancel-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <h3 id="modal-cancel-title" className="text-base font-extrabold text-slate-900">
              Xác nhận hủy lịch học?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Bạn chắc chắn muốn hủy buổi <strong>{cancelTarget.title}</strong> ngày{" "}
              <strong>{formatDdMmYyyy(cancelTarget.dateYmd)}</strong> ({cancelTarget.timeRange})?
            </p>
            <p className="mt-1.5 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
              Lịch sẽ chuyển sang trạng thái <strong>Đã hủy (CANCELLED)</strong> và không thể mở lại. Nếu là buổi thực hành đã ghi nhận điểm danh/kết quả, hệ thống sẽ tự động chặn hủy.
            </p>
            {cancelError ? (
              <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-xs font-bold text-red-700">
                {cancelError}
              </p>
            ) : null}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void handleConfirmCancel()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelling ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                {cancelling ? "Đang hủy..." : "Xác nhận hủy lịch"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
