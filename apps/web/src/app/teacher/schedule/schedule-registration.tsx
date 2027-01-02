"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarOff,
  CalendarPlus,
  Car,
  CheckCircle2,
  Clock,
  Route,
  Send,
  XCircle,
} from "lucide-react";
import { BangLichRanh } from "@/components/portal/teacher-groupa";
import { gearbox } from "@/lib/format";
import type { Availability } from "@/lib/groupa";
import { slot } from "@/lib/practice";
import { send } from "@/lib/send";
import {
  CA_NHANH_DANG_KY,
  chuanHoaMaPhong,
  ghepGioVietNam,
  laKhungGioChayDemIso,
  laLinkHttpsHopLe,
  layLinkPhongOnline,
  ngayVietNam,
  PHONG_HOC_ONLINE,
  PHONG_LY_THUYET_CO_DINH,
  type LoaiBuoiDay,
  type TeacherScheduleOptions,
  type TeachingScheduleRequest,
  tenLoaiBuoiDay,
  tenTrangThaiDangKyLich,
  tinhPhutChayDem,
  type TrangThaiDangKyLich,
  xacDinhBuoi,
} from "@/lib/teaching-schedule-requests";

const SESSION_TYPES: { value: LoaiBuoiDay; label: string; desc: string }[] = [
  { value: "THEORY", label: "Lý thuyết", desc: "Dạy theo lớp + phòng học" },
  { value: "PRACTICE", label: "Thực hành", desc: "Kèm 1-1 học viên + xe tập lái" },
  { value: "SA_HINH", label: "Sa hình", desc: "Tập bài sa hình + xe tập lái" },
  { value: "DAT", label: "Chạy DAT", desc: "Chạy đường trường / ban đêm DAT" },
];

const STATUS_STYLE: Record<TrangThaiDangKyLich, string> = {
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-700 ring-red-200",
};

const TYPE_BADGE: Record<LoaiBuoiDay, string> = {
  THEORY: "bg-sky-50 text-sky-800 ring-sky-200",
  PRACTICE: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  SA_HINH: "bg-teal-50 text-teal-800 ring-teal-200",
  DAT: "bg-violet-50 text-violet-800 ring-violet-200",
};

export function KhuVucDangKyLichDay({
  options,
  requests,
  availabilities,
  defaultDateYmd,
  defaultSlot,
  initialTab,
}: {
  options: TeacherScheduleOptions;
  requests: TeachingScheduleRequest[];
  availabilities: Availability[];
  defaultDateYmd: string;
  defaultSlot?: { date: string; startTime: string; endTime: string };
  initialTab?: "register" | "busy";
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"register" | "busy">(initialTab ?? "register");
  const [prevInitialTab, setPrevInitialTab] = useState<"register" | "busy" | undefined>(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab) setActiveTab(initialTab);
  }

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const el = document.getElementById(hash);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeTab]);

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

  const [sessionType, setSessionType] = useState<LoaiBuoiDay>("PRACTICE");
  const [classId, setClassId] = useState<string>(() => String(options.classes[0]?.id ?? ""));

  // Danh sách khóa học đang hoạt động có học viên phụ trách (cho Thực hành / Sa hình / DAT)
  const practiceCourses = useMemo(() => {
    const map = new Map<number, { id: number; code: string; name: string; startDate?: string | null; endDate?: string | null }>();
    for (const en of options.enrollments) {
      if (en.classId && en.classCode && !map.has(en.classId)) {
        map.set(en.classId, {
          id: en.classId,
          code: en.classCode,
          name: en.className ?? en.classCode,
          startDate: en.courseStartDate,
          endDate: en.courseEndDate,
        });
      }
    }
    return [...map.values()];
  }, [options.enrollments]);

  const [practiceCourseId, setPracticeCourseId] = useState<string>(() =>
    practiceCourses[0] ? String(practiceCourses[0].id) : "",
  );

  const courseEnrollments = useMemo(() => {
    if (!practiceCourseId) return options.enrollments;
    return options.enrollments.filter((e) => String(e.classId ?? "") === practiceCourseId);
  }, [options.enrollments, practiceCourseId]);

  const [enrollmentId, setEnrollmentId] = useState<string>(() => String(courseEnrollments[0]?.id ?? ""));
  const [requestedRoom, setRequestedRoom] = useState<string>("");
  const [onlineMeetingUrl, setOnlineMeetingUrl] = useState<string>(
    layLinkPhongOnline(PHONG_HOC_ONLINE) ?? "https://meet.google.com/minhhuy-online",
  );
  const [requestedVehicleId, setRequestedVehicleId] = useState<string>("");
  const [date, setDate] = useState<string>(defaultSlot?.date ?? defaultDateYmd);
  const [startTime, setStartTime] = useState<string>(defaultSlot?.startTime ?? "08:00");
  const [endTime, setEndTime] = useState<string>(defaultSlot?.endTime ?? "10:30");
  const [teacherNote, setTeacherNote] = useState<string>("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"ALL" | TrangThaiDangKyLich>("ALL");

  const selectedEnrollment = useMemo(
    () => courseEnrollments.find((e) => String(e.id) === enrollmentId) ?? courseEnrollments[0] ?? null,
    [courseEnrollments, enrollmentId],
  );

  const selectedTheoryClass = useMemo(
    () => options.classes.find((c) => String(c.id) === classId) ?? null,
    [options.classes, classId],
  );

  const selectedPracticeCourse = useMemo(
    () => practiceCourses.find((c) => String(c.id) === practiceCourseId) ?? practiceCourses[0] ?? null,
    [practiceCourses, practiceCourseId],
  );

  const activeCourseBounds = useMemo(() => {
    if (sessionType === "THEORY") {
      return {
        startDate: selectedTheoryClass?.startDate ?? null,
        endDate: selectedTheoryClass?.endDate ?? null,
      };
    }
    return {
      startDate: selectedPracticeCourse?.startDate ?? selectedEnrollment?.courseStartDate ?? null,
      endDate: selectedPracticeCourse?.endDate ?? selectedEnrollment?.courseEndDate ?? null,
    };
  }, [sessionType, selectedTheoryClass, selectedPracticeCourse, selectedEnrollment]);

  const minDate = useMemo(() => {
    if (activeCourseBounds.startDate && activeCourseBounds.startDate > defaultDateYmd) {
      return activeCourseBounds.startDate;
    }
    return defaultDateYmd;
  }, [activeCourseBounds.startDate, defaultDateYmd]);

  const maxDate = activeCourseBounds.endDate ?? undefined;

  const slotWarning = useMemo(() => {
    if (!date || !startTime || !endTime) return null;
    const startMs = Date.parse(ghepGioVietNam(date, startTime));
    const endMs = Date.parse(ghepGioVietNam(date, endTime));
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
      return "Giờ kết thúc phải sau giờ bắt đầu.";
    }
    if (date < defaultDateYmd || (nowMs !== null && Number.isFinite(startMs) && startMs < nowMs)) {
      return "Khung giờ này đã qua thời điểm hiện tại. Vui lòng chọn ngày/giờ trong tương lai.";
    }
    if (activeCourseBounds.startDate && date < activeCourseBounds.startDate) {
      return `Ngày dạy trước ngày khai giảng khóa (${activeCourseBounds.startDate}).`;
    }
    if (activeCourseBounds.endDate && date > activeCourseBounds.endDate) {
      return `Ngày dạy vượt quá ngày kết thúc khóa (${activeCourseBounds.endDate}).`;
    }
    return null;
  }, [date, startTime, endTime, defaultDateYmd, nowMs, activeCourseBounds]);

  const nightMinutes = useMemo(
    () => (sessionType === "DAT" ? tinhPhutChayDem(startTime, endTime) : 0),
    [sessionType, startTime, endTime],
  );

  const roomList = useMemo(
    () => (options.rooms.length ? options.rooms : [...PHONG_LY_THUYET_CO_DINH]),
    [options.rooms],
  );

  const currentBuoi = useMemo(() => xacDinhBuoi(startTime), [startTime]);

  const buoiLabel =
    currentBuoi === "MORNING"
      ? "Buổi sáng"
      : currentBuoi === "AFTERNOON"
        ? "Buổi chiều"
        : "Buổi tối";

  // Map mã phòng (101/102/103) -> lý do đã bị đăng ký trong ngày + buổi hiện tại
  const bookedRoomMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!date) return map;
    for (const sl of options.bookedTheorySlots ?? []) {
      if (sl.date === date && sl.session === currentBuoi) {
        const key = chuanHoaMaPhong(sl.room);
        if (!map.has(key)) {
          map.set(
            key,
            sl.source === "SCHEDULED"
              ? "Đã có lịch dạy chính thức"
              : sl.isMine
                ? "Bạn đã gửi đơn chờ duyệt"
                : "Đã có GV đăng ký chờ duyệt",
          );
        }
      }
    }
    // Dự phòng nếu API cũ chưa trả bookedTheorySlots: vẫn khóa phòng từ chính các đơn PENDING của GV hiện tại
    for (const r of requests) {
      if (r.sessionType !== "THEORY" || r.status !== "PENDING" || !r.requestedRoom) continue;
      const rDate = ngayVietNam(new Date(r.startsAt));
      const rTime = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(r.startsAt));
      if (rDate === date && xacDinhBuoi(rTime) === currentBuoi) {
        const key = chuanHoaMaPhong(r.requestedRoom);
        if (!map.has(key)) map.set(key, "Đã đăng ký chờ duyệt");
      }
    }
    return map;
  }, [options.bookedTheorySlots, requests, date, currentBuoi]);

  const freeRooms = useMemo(
    () => roomList.filter((rm) => !bookedRoomMap.has(chuanHoaMaPhong(rm))),
    [roomList, bookedRoomMap],
  );

  const selectedRoomBusyReason =
    requestedRoom ? bookedRoomMap.get(chuanHoaMaPhong(requestedRoom)) ?? null : null;

  const matchingVehicles = useMemo(() => {
    if (!selectedEnrollment) return [];
    return options.vehicles.filter(
      (v) =>
        v.licenseClassCode === selectedEnrollment.licenseClassCode &&
        v.transmission === selectedEnrollment.transmission,
    );
  }, [options.vehicles, selectedEnrollment]);

  const pendingCount = useMemo(() => requests.filter((r) => r.status === "PENDING").length, [requests]);
  const busyCount = useMemo(() => availabilities.filter((a) => a.type === "LEAVE").length, [availabilities]);

  const filteredRequests = useMemo(
    () => (statusFilter === "ALL" ? requests : requests.filter((r) => r.status === statusFilter)),
    [requests, statusFilter],
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!date || !startTime || !endTime) {
      setError("Vui lòng chọn đầy đủ ngày, giờ bắt đầu và giờ kết thúc.");
      return;
    }

    const startsAt = ghepGioVietNam(date, startTime);
    const endsAt = ghepGioVietNam(date, endTime);
    if (+new Date(endsAt) <= +new Date(startsAt)) {
      setError("Giờ kết thúc phải sau giờ bắt đầu.");
      return;
    }
    if (+new Date(startsAt) < Date.now()) {
      setError("Không thể đăng ký lịch dạy cho ngày/giờ đã qua thời điểm hiện tại.");
      return;
    }
    if (
      (activeCourseBounds.startDate && date < activeCourseBounds.startDate) ||
      (activeCourseBounds.endDate && date > activeCourseBounds.endDate)
    ) {
      setError(
        `Ngày dạy phải nằm trong thời gian hoạt động của khóa (${activeCourseBounds.startDate ?? "—"} → ${activeCourseBounds.endDate ?? "—"}).`,
      );
      return;
    }

    const payload: Record<string, unknown> = {
      sessionType,
      startsAt,
      endsAt,
      teacherNote: teacherNote.trim() || null,
    };

    if (sessionType === "THEORY") {
      if (!classId) {
        setError("Vui lòng chọn lớp học cho buổi lý thuyết.");
        return;
      }
      const allRoomsFull = freeRooms.length === 0;
      const effectiveRoom = allRoomsFull
        ? PHONG_HOC_ONLINE
        : selectedRoomBusyReason
          ? ""
          : requestedRoom;
      payload.classId = Number(classId);
      payload.requestedRoom = effectiveRoom || null;
      if (allRoomsFull) {
        const meetLink = onlineMeetingUrl.trim();
        if (!laLinkHttpsHopLe(meetLink)) {
          setError("Link phòng Học Online không hợp lệ (cần bắt đầu bằng https:// và có tên miền hợp lệ).");
          return;
        }
        const baseNote = teacherNote.trim();
        payload.teacherNote = baseNote
          ? `${baseNote} | Link Online: ${meetLink}`
          : `Tạo phòng Học Online (hết 3 phòng 101/102/103): ${meetLink}`;
      }
    } else {
      const targetEnrId = selectedEnrollment?.id ?? (enrollmentId ? Number(enrollmentId) : null);
      if (!targetEnrId) {
        setError("Vui lòng chọn khóa đang hoạt động và học viên bạn đang phụ trách.");
        return;
      }
      payload.enrollmentId = targetEnrId;
      payload.requestedVehicleId = requestedVehicleId ? Number(requestedVehicleId) : null;
    }

    setPending(true);
    const err = await send<TeachingScheduleRequest>("teacher/schedule-requests", payload, "POST", (created) => {
      setSuccessMsg(
        `Đã gửi yêu cầu đăng ký lịch dạy #${created.id} (${tenLoaiBuoiDay[created.sessionType]}) ở trạng thái Chờ duyệt và gửi thông báo tới Admin.`,
      );
    });
    setPending(false);

    if (err) {
      setError(err);
      return;
    }

    setTeacherNote("");
    setRequestedRoom("");
    setRequestedVehicleId("");
    router.refresh();
  }

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      {/* Thanh tab: ưu tiên tab mặc định Đăng ký lịch dạy, tách rõ tab phụ Báo bận / Nghỉ phép */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div role="tablist" aria-label="Chức năng lịch giáo viên" className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "register"}
            onClick={() => setActiveTab("register")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-bold transition-colors ${
              activeTab === "register"
                ? "bg-white text-navy shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <CalendarPlus className="size-4 text-sign" aria-hidden="true" />
            Đăng ký lịch dạy
            {pendingCount > 0 ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {pendingCount} chờ duyệt
              </span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "busy"}
            onClick={() => setActiveTab("busy")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
              activeTab === "busy"
                ? "bg-white text-navy shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <CalendarOff className="size-4 text-rose-600" aria-hidden="true" />
            Xin nghỉ phép
            {busyCount > 0 ? (
              <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                {busyCount}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {activeTab === "register" ? (
        <div className="mt-5 space-y-8">
          {/* Form Đăng ký lịch dạy */}
          <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Gửi yêu cầu đăng ký lịch dạy</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Chọn loại buổi, lớp/học viên và khung giờ dạy. Yêu cầu sẽ được chuyển tới Admin kiểm tra phòng/xe và phê duyệt.
                </p>
              </div>
            </div>

            {/* Chọn loại buổi */}
            <fieldset className="mt-4">
              <legend className="text-xs font-bold uppercase tracking-wide text-slate-600">1. Loại buổi dạy</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {SESSION_TYPES.map((t) => {
                  const active = sessionType === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => {
                        setSessionType(t.value);
                        setError(null);
                      }}
                      className={`flex cursor-pointer flex-col items-start rounded-xl border-2 px-3 py-2.5 text-left transition-all ${
                        active
                          ? "border-sign bg-sky-50/90 text-navy shadow-2xs"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-sm font-bold">
                        {t.value === "THEORY" ? (
                          <BookOpen className="size-4 text-sky-600" aria-hidden="true" />
                        ) : t.value === "DAT" ? (
                          <Route className="size-4 text-violet-600" aria-hidden="true" />
                        ) : (
                          <Car className="size-4 text-emerald-600" aria-hidden="true" />
                        )}
                        {t.label}
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-500">{t.desc}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Chọn đối tượng theo Khóa đang hoạt động (Lớp hoặc Học viên) + Phòng/Xe dự kiến */}
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {sessionType === "THEORY" ? (
                <>
                  <label className="block text-sm font-semibold text-slate-800">
                    2. Khóa học / Lớp đang hoạt động <span className="text-red-600">*</span>
                    <select
                      required
                      value={classId}
                      onChange={(e) => setClassId(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
                    >
                      {options.classes.length ? (
                        options.classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.name} (Hạng {c.licenseClassCode})
                            {c.hasMyStudents ? " ★ Có học viên phụ trách" : ""}
                          </option>
                        ))
                      ) : (
                        <option value="">Chưa có khóa đang hoạt động nào</option>
                      )}
                    </select>
                    {selectedTheoryClass ? (
                      <span className="mt-1 block text-[11px] font-normal text-slate-500">
                        Phạm vi khóa: {selectedTheoryClass.startDate} → {selectedTheoryClass.endDate ?? "—"} (chỉ xếp trong thời gian hoạt động của khóa)
                      </span>
                    ) : null}
                  </label>
                  <div className="block text-sm font-semibold text-slate-800">
                    <label className="block">
                      Phòng học dự kiến (mỗi phòng 1 GV / buổi)
                      <select
                        value={
                          freeRooms.length === 0
                            ? PHONG_HOC_ONLINE
                            : selectedRoomBusyReason
                              ? ""
                              : requestedRoom
                        }
                        onChange={(e) => setRequestedRoom(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
                      >
                        {freeRooms.length > 0 ? (
                          <option value="">
                            Để Admin xếp trong {freeRooms.length} phòng trống còn lại
                          </option>
                        ) : null}
                        {roomList.map((room) => {
                          const busyReason = bookedRoomMap.get(chuanHoaMaPhong(room));
                          return (
                            <option key={room} value={room} disabled={Boolean(busyReason)}>
                              {busyReason ? `${room} — Đã kín (${busyReason})` : `${room} (Trống)`}
                            </option>
                          );
                        })}
                        <option value={PHONG_HOC_ONLINE} disabled={freeRooms.length > 0}>
                          {freeRooms.length === 0
                            ? `${PHONG_HOC_ONLINE} (Bắt buộc — hết cả 3 phòng)`
                            : `${PHONG_HOC_ONLINE} (Chỉ mở khi hết cả 3 phòng)`}
                        </option>
                      </select>
                    </label>
                    {freeRooms.length === 0 ? (
                      <div className="mt-2 rounded-lg border border-sky-300 bg-sky-50 p-2.5 text-xs font-normal text-sky-950">
                        <p className="font-bold text-sky-900">
                          Cả 3 phòng (101, 102, 103) đều đã kín trong {buoiLabel} ngày {date} — Bắt buộc tạo phòng Học Online.
                        </p>
                        <label className="mt-1.5 block font-semibold text-sky-900">
                          Link phòng Học Online (Google Meet / Zoom)
                          <input
                            type="url"
                            required
                            value={onlineMeetingUrl}
                            onChange={(e) => setOnlineMeetingUrl(e.target.value)}
                            placeholder="https://meet.google.com/..."
                            className="mt-1 block w-full rounded-md border border-sky-300 bg-white px-2.5 py-1.5 font-mono text-xs font-normal text-slate-900 focus:border-sign focus:outline-none"
                          />
                        </label>
                        {!laLinkHttpsHopLe(onlineMeetingUrl) ? (
                          <p className="mt-1 text-[11px] font-semibold text-red-700">
                            Link phòng Học Online phải bắt đầu bằng https:// và có tên miền hợp lệ.
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <span className="mt-1 block text-[11px] font-normal text-slate-500">
                        {bookedRoomMap.size > 0
                          ? `${buoiLabel}: còn ${freeRooms.length}/${roomList.length} phòng trống (${freeRooms.join(", ")}). Đã kín không được đăng ký lại.`
                          : `${buoiLabel}: cả ${roomList.length} phòng đều đang trống.`}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <label className="block text-sm font-semibold text-slate-800">
                    2. Khóa học đang hoạt động <span className="text-red-600">*</span>
                    <select
                      required
                      value={practiceCourseId}
                      onChange={(e) => {
                        const nextCid = e.target.value;
                        setPracticeCourseId(nextCid);
                        const firstInCourse = options.enrollments.find((en) => String(en.classId ?? "") === nextCid);
                        setEnrollmentId(firstInCourse ? String(firstInCourse.id) : "");
                        setRequestedVehicleId("");
                      }}
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
                    >
                      {practiceCourses.length ? (
                        practiceCourses.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.code} — {c.name} ({c.startDate ?? ""} → {c.endDate ?? ""})
                          </option>
                        ))
                      ) : (
                        <option value="">Chưa có khóa đang hoạt động nào có học viên phụ trách</option>
                      )}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold text-slate-800">
                    Học viên phụ trách thuộc khóa (đã kích hoạt học phí) <span className="text-red-600">*</span>
                    <select
                      required
                      value={selectedEnrollment ? String(selectedEnrollment.id) : ""}
                      onChange={(e) => {
                        setEnrollmentId(e.target.value);
                        setRequestedVehicleId("");
                      }}
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
                    >
                      {courseEnrollments.length ? (
                        courseEnrollments.map((en) => (
                          <option key={en.id} value={en.id}>
                            {en.studentName} — Hạng {en.licenseClassCode} ({gearbox[en.transmission]})
                          </option>
                        ))
                      ) : (
                        <option value="">Không có học viên đủ điều kiện trong khóa này</option>
                      )}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold text-slate-800 md:col-span-2">
                    Xe tập lái dự kiến (tùy chọn, khớp hạng &amp; hộp số)
                    <select
                      value={requestedVehicleId}
                      onChange={(e) => setRequestedVehicleId(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
                    >
                      <option value="">Để Admin kiểm tra và chọn xe rảnh</option>
                      {matchingVehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.plate} — Hạng {v.licenseClassCode} ({gearbox[v.transmission]})
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
            </div>

            {sessionType === "DAT" && nightMinutes > 0 ? (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white shadow-xs">
                🌙 Tự động gắn nhãn Chạy đêm (+{(nightMinutes / 60).toFixed(1)} giờ tính vào chỉ tiêu 2h chạy đêm)
              </div>
            ) : null}

            {/* Ngày & Khung giờ */}
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-800">
                  3. Ngày &amp; khung giờ dạy <span className="text-red-600">*</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CA_NHANH_DANG_KY.map((qs) => (
                    <button
                      key={qs.label}
                      type="button"
                      onClick={() => {
                        setStartTime(qs.start);
                        setEndTime(qs.end);
                      }}
                      className="cursor-pointer rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
                    >
                      {qs.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-slate-600">
                  Ngày dạy
                  <input
                    type="date"
                    required
                    min={minDate}
                    max={maxDate}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sign focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Giờ bắt đầu
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sign focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Giờ kết thúc
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sign focus:outline-none"
                  />
                </label>
              </div>
              {slotWarning ? (
                <div role="status" className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>{slotWarning}</span>
                </div>
              ) : null}
            </div>

            {/* Ghi chú giáo viên */}
            <label className="mt-4 block text-sm font-semibold text-slate-800">
              4. Nội dung buổi dạy / Ghi chú giáo viên
              <textarea
                rows={2}
                maxLength={1000}
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
                placeholder={
                  sessionType === "THEORY"
                    ? "Ví dụ: Ôn tập 60 câu điểm liệt & hệ thống biển báo..."
                    : sessionType === "DAT"
                      ? "Ví dụ: Chạy DAT tuyến QL1A Bạc Liêu – Giá Rai (90 km)..."
                      : "Ví dụ: Luyện đề-pa lên dốc, ghép dọc và ghép ngang..."
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
              />
            </label>

            {error ? (
              <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            {successMsg ? (
              <div role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
              <button
                type="submit"
                disabled={pending || (sessionType === "THEORY" ? !options.classes.length : !options.enrollments.length)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-sign px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="size-4" aria-hidden="true" />
                {pending ? "Đang gửi đăng ký..." : "Lưu đăng ký lịch dạy"}
              </button>
            </div>
          </form>

          {/* Bảng lịch sử đăng ký lịch dạy */}
          <div id="lich-su-dang-ky" className="scroll-mt-24">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Lịch sử đăng ký lịch dạy ({requests.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Theo dõi trạng thái Chờ duyệt / Đã duyệt / Không duyệt, phòng/xe được xếp hoặc lý do từ chối từ Admin.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(["ALL", "PENDING", "APPROVED", "REJECTED"] as const).map((st) => {
                  const active = statusFilter === st;
                  const count = st === "ALL" ? requests.length : requests.filter((r) => r.status === st).length;
                  const label = st === "ALL" ? "Tất cả" : tenTrangThaiDangKyLich[st];
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-navy text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                      }`}
                    >
                      {label} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredRequests.length ? (
              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
                    <tr>
                      <th scope="col" className="px-3 py-2.5">Mã &amp; Khung giờ</th>
                      <th scope="col" className="px-3 py-2.5">Loại buổi</th>
                      <th scope="col" className="px-3 py-2.5">Lớp / Học viên</th>
                      <th scope="col" className="px-3 py-2.5">Phòng / Xe</th>
                      <th scope="col" className="px-3 py-2.5">Trạng thái</th>
                      <th scope="col" className="px-3 py-2.5">Kết quả / Lý do từ Admin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredRequests.map((r) => (
                      <tr key={r.id} className="align-top hover:bg-slate-50/60">
                        <td className="px-3 py-3">
                          <p className="font-bold text-slate-900">#{r.id}</p>
                          <p className="mt-0.5 text-xs font-medium text-slate-700">{slot(r.startsAt, r.endsAt)}</p>
                          {r.teacherNote ? (
                            <p className="mt-1 text-xs text-slate-500">Ghi chú: {r.teacherNote}</p>
                          ) : null}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${TYPE_BADGE[r.sessionType]}`}>
                              {tenLoaiBuoiDay[r.sessionType]}
                            </span>
                            {r.sessionType === "DAT" && (r.isNightSession || laKhungGioChayDemIso(r.startsAt, r.endsAt)) ? (
                              <span className="inline-block rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-bold text-white">
                                🌙 Chạy đêm
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-800">
                          {r.sessionType === "THEORY" && r.class ? (
                            <>
                              <p className="font-bold">{r.class.code}</p>
                              <p className="text-slate-500">{r.class.name}</p>
                            </>
                          ) : r.enrollment ? (
                            <>
                              <p className="font-bold">{r.enrollment.student.user.name}</p>
                              <p className="text-slate-500">
                                Hạng {r.enrollment.registration.course.licenseClassCode} ·{" "}
                                {gearbox[r.enrollment.registration.course.transmission]}
                              </p>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-3 text-xs">
                          {r.status === "APPROVED" ? (
                            r.approvedRoom ? (
                              <span className="font-bold text-emerald-700">Phòng duyệt: {r.approvedRoom}</span>
                            ) : r.approvedVehicle ? (
                              <span className="font-bold text-emerald-700">Xe duyệt: {r.approvedVehicle.plate}</span>
                            ) : (
                              "—"
                            )
                          ) : r.requestedRoom ? (
                            <span className="text-slate-600">Dự kiến: {r.requestedRoom}</span>
                          ) : r.requestedVehicle ? (
                            <span className="text-slate-600">Dự kiến: {r.requestedVehicle.plate}</span>
                          ) : (
                            <span className="text-slate-400">Admin xếp</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${STATUS_STYLE[r.status]}`}>
                            {r.status === "PENDING" ? (
                              <Clock className="size-3" aria-hidden="true" />
                            ) : r.status === "APPROVED" ? (
                              <CheckCircle2 className="size-3" aria-hidden="true" />
                            ) : (
                              <XCircle className="size-3" aria-hidden="true" />
                            )}
                            {tenTrangThaiDangKyLich[r.status]}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          {r.status === "PENDING" ? (
                            <span className="text-slate-500">Đang chờ Admin kiểm tra điều kiện...</span>
                          ) : r.status === "APPROVED" ? (
                            <div className="space-y-0.5 text-emerald-800">
                              <p className="font-semibold">
                                Đã tạo lịch chính thức
                                {r.createdTheoryScheduleId
                                  ? ` (LT #${r.createdTheoryScheduleId})`
                                  : r.createdPracticeScheduleId
                                    ? ` (TH #${r.createdPracticeScheduleId})`
                                    : ""}
                              </p>
                              {r.reviewedBy ? <p className="text-slate-500">Người duyệt: {r.reviewedBy.name}</p> : null}
                              {r.reviewNote ? <p className="text-slate-600">Ghi chú: {r.reviewNote}</p> : null}
                            </div>
                          ) : (
                            <div className="space-y-0.5 text-red-700">
                              <p className="font-semibold">Lý do: {r.reviewNote || "Không có ghi chú"}</p>
                              {r.reviewedBy ? <p className="text-slate-500">Người xử lý: {r.reviewedBy.name}</p> : null}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center text-sm text-slate-500">
                Chưa có đơn đăng ký lịch dạy nào trong mục này.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-5">
          <h3 className="text-base font-bold text-slate-900">Xin nghỉ phép (nộp trước Chủ nhật cho tuần sau)</h3>
          <p className="mt-1 text-xs text-slate-500">
            Tối đa 3 buổi/tuần, bắt buộc Admin duyệt mới khóa xếp lịch. Nếu muốn đổi buổi dạy đã có trên Thời khóa biểu, hãy bấm nút “Xin hủy / dời lịch” trực tiếp trên Thời khóa biểu.
          </p>
          <BangLichRanh rows={availabilities} defaultDateYmd={defaultDateYmd} />
        </div>
      )}
    </section>
  );
}
