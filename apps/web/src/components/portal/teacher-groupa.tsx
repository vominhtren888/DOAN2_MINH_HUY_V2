"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertCircle, CalendarOff, CheckCircle2, Clock, Info, Trash2 } from "lucide-react";
import { button, input } from "@/components/portal/form";
import { type Availability, type DangKyThi } from "@/lib/groupa";
import { send } from "@/lib/send";
import { ghepGioVietNam, gioPhutVietNam, ngayVietNam } from "@/lib/teaching-schedule-requests";

const field = `${input} font-normal`;

type OffType = "BUSY" | "LEAVE";
type OffShift = "MORNING" | "NOON" | "EVENING" | "FULL_DAY";

const OFF_SHIFTS: { key: OffShift; label: string; range: string; start: string; end: string }[] = [
  { key: "MORNING", label: "Buổi sáng", range: "08:00 – 11:00", start: "08:00", end: "11:00" },
  { key: "NOON", label: "Buổi trưa", range: "13:30 – 16:30", start: "13:30", end: "16:30" },
  { key: "EVENING", label: "Buổi tối", range: "18:30 – 21:00", start: "18:30", end: "21:00" },
  { key: "FULL_DAY", label: "Cả ngày", range: "07:00 – 22:00", start: "07:00", end: "22:00" },
];

const THU_LABELS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"] as const;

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

function formatDdMmYyyy(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return y && m && d ? `${d}/${m}/${y}` : ymd;
}

function formatDdMm(ymd: string): string {
  const [, m, d] = ymd.split("-");
  return m && d ? `${d}/${m}` : ymd;
}

function layThuTuYmd(ymd: string): string {
  if (!ymd || ymd.length < 10) return "";
  return THU_LABELS[parseYmdUtc(ymd).getUTCDay()] ?? "";
}

/** Sinh 7 ngày của tuần tới (Thứ 2 -> Chủ nhật) tính từ ngày gốc để giáo viên bấm chọn nhanh */
function layTuanSau(baseYmd: string): { ymd: string; shortThu: string; fullThu: string; ddMm: string }[] {
  const base = parseYmdUtc(baseYmd);
  const dow = base.getUTCDay(); // 0=CN, 1=T2..6=T7
  const diffToCurrentMonday = dow === 0 ? -6 : 1 - dow;
  const nextMonday = new Date(base.getTime());
  nextMonday.setUTCDate(base.getUTCDate() + diffToCurrentMonday + 7);
  const shorts = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  return shorts.map((shortThu, idx) => {
    const d = new Date(nextMonday.getTime());
    d.setUTCDate(nextMonday.getUTCDate() + idx);
    const ymd = formatYmdUtc(d);
    return {
      ymd,
      shortThu,
      fullThu: THU_LABELS[d.getUTCDay()],
      ddMm: formatDdMm(ymd),
    };
  });
}

function moTaBuoiNghi(startsAt: string, endsAt: string): { thu: string; ngay: string; buoi: string; gio: string } {
  const ymd = ngayVietNam(startsAt);
  const d = parseYmdUtc(ymd);
  const s = gioPhutVietNam(startsAt);
  const e = gioPhutVietNam(endsAt);
  const startMin = s.hour * 60 + s.minute;
  const endMin = e.hour * 60 + e.minute;
  const buoi =
    endMin - startMin >= 8 * 60
      ? "Cả ngày"
      : startMin < 12 * 60
        ? "Buổi sáng"
        : startMin < 17 * 60
          ? "Buổi trưa"
          : "Buổi tối";
  return {
    thu: THU_LABELS[d.getUTCDay()] ?? "",
    ngay: formatDdMmYyyy(ymd),
    buoi,
    gio: `${s.text} – ${e.text}`,
  };
}

const MAX_OFF_SESSIONS_PER_WEEK = 3;

function getIsoWeekMondayYmd(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0=CN, 1=T2..6=T7
  const diff = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return dt.toISOString().slice(0, 10);
}

function demSoBuoiNghi(startsAt: string, endsAt: string): number {
  const diffMs = new Date(endsAt).getTime() - new Date(startsAt).getTime();
  return diffMs >= 8 * 3600 * 1000 ? 3 : 1;
}

// Giáo viên báo lịch bận / xin nghỉ (quy định nộp trước Chủ nhật; tối đa 3 buổi/tuần; bắt buộc lý do)
export function BangLichRanh({ rows, defaultDateYmd }: { rows: Availability[]; defaultDateYmd?: string }) {
  const router = useRouter();
  const baseYmd = useMemo(() => defaultDateYmd || ngayVietNam(new Date()), [defaultDateYmd]);
  const nextWeekDays = useMemo(() => layTuanSau(baseYmd), [baseYmd]);

  const [offType, setOffType] = useState<OffType>("LEAVE");
  const [selectedDate, setSelectedDate] = useState<string>(() => nextWeekDays[0]?.ymd ?? baseYmd);
  const [shift, setShift] = useState<OffShift>("MORNING");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const offRows = useMemo(() => rows.filter((a) => a.type === "BUSY" || a.type === "LEAVE"), [rows]);

  const selectedShift = OFF_SHIFTS.find((s) => s.key === shift) ?? OFF_SHIFTS[0];
  const dayLabel = layThuTuYmd(selectedDate);
  const typeLabel = offType === "LEAVE" ? "Xin nghỉ" : "Báo bận";

  const selectedWeekMonday = useMemo(() => getIsoWeekMondayYmd(selectedDate), [selectedDate]);
  const usedSessionsInWeek = useMemo(() => {
    let total = 0;
    for (const a of offRows) {
      const ymd = ngayVietNam(a.startsAt);
      if (getIsoWeekMondayYmd(ymd) === selectedWeekMonday) {
        total += demSoBuoiNghi(a.startsAt, a.endsAt);
      }
    }
    return total;
  }, [offRows, selectedWeekMonday]);

  const selectedShiftSessions = shift === "FULL_DAY" ? 3 : 1;
  const exceedsWeeklyLimit = usedSessionsInWeek + selectedShiftSessions > MAX_OFF_SESSIONS_PER_WEEK;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!selectedDate) {
      setError("Vui lòng chọn ngày báo bận hoặc xin nghỉ.");
      return;
    }
    if (exceedsWeeklyLimit) {
      setError(
        `Không được nghỉ/báo bận quá ${MAX_OFF_SESSIONS_PER_WEEK} buổi trong 1 tuần (tuần này bạn đã khai báo ${usedSessionsInWeek}/${MAX_OFF_SESSIONS_PER_WEEK} buổi, không thể thêm ${selectedShiftSessions} buổi).`,
      );
      return;
    }
    const cleanReason = reason.trim();
    if (!cleanReason) {
      setError("Vui lòng nhập lý do báo bận hoặc xin nghỉ.");
      return;
    }

    const startsAt = ghepGioVietNam(selectedDate, selectedShift.start);
    const endsAt = ghepGioVietNam(selectedDate, selectedShift.end);

    setPending(true);
    const err = await send("teacher/availabilities", {
      type: offType,
      startsAt,
      endsAt,
      note: cleanReason,
    });
    setPending(false);

    if (err) {
      setError(err);
      return;
    }

    setReason("");
    setSuccess(
      `Đã lưu ${typeLabel.toLowerCase()} (${selectedShift.label}, ${dayLabel} ${formatDdMmYyyy(selectedDate)}) và gửi thông báo tới Admin. Hệ thống sẽ tự tránh xếp lịch trùng buổi này.`,
    );
    router.refresh();
  }

  return (
    <div className="mt-4 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-950">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 size-4 shrink-0 text-[#0279b8]" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Quy định khai báo:</strong> Giáo viên phải báo bận hoặc xin nghỉ của <strong>tuần sau</strong>{" "}
            <strong>trước khi Admin xếp thời khóa biểu vào Chủ nhật hàng tuần</strong>. <strong>Không được nghỉ quá 3 buổi trong 1 tuần</strong>{" "}
            (chọn <em>Cả ngày</em> được tính là 3 buổi).
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
            usedSessionsInWeek >= MAX_OFF_SESSIONS_PER_WEEK
              ? "bg-rose-100 text-rose-800"
              : "bg-white text-sky-900 ring-1 ring-sky-200"
          }`}
        >
          Tuần chọn: {usedSessionsInWeek}/{MAX_OFF_SESSIONS_PER_WEEK} buổi
        </span>
      </div>

      <form
        method="post"
        className="max-w-2xl space-y-4 rounded-xl border border-amber-200/80 bg-amber-50/30 p-4 sm:p-5"
        onSubmit={handleSubmit}
      >
        {/* 1. Loại khai báo: Xin nghỉ / Báo bận */}
        <fieldset>
          <legend className="text-sm font-bold text-slate-800">
            1. Loại khai báo <span className="text-red-600">*</span>
          </legend>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {([
              ["LEAVE", "Xin nghỉ phép", "Nghỉ buổi / cả ngày có lý do"],
              ["BUSY", "Báo bận", "Bận việc riêng, không nhận lịch buổi này"],
            ] as const).map(([key, label, desc]) => {
              const active = offType === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setOffType(key);
                    setError(null);
                  }}
                  className={`flex cursor-pointer flex-col items-start rounded-xl border-2 px-4 py-2.5 text-left transition-colors ${
                    active
                      ? key === "LEAVE"
                        ? "border-rose-500 bg-rose-50 text-rose-950 shadow-2xs"
                        : "border-amber-500 bg-amber-50 text-amber-950 shadow-2xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <span className="text-sm font-bold">{label}</span>
                  <span className="mt-0.5 text-[11px] opacity-80">{desc}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 2. Chọn ngày cụ thể (gợi ý nhanh 7 ngày tuần sau + ô chọn bất kỳ ngày nào) */}
        <div className="space-y-2">
          <span className="block text-sm font-bold text-slate-800">
            2. Chọn ngày ({dayLabel ? `${dayLabel}, ngày ${formatDdMmYyyy(selectedDate)}` : "chọn ngày"}) <span className="text-red-600">*</span>
          </span>
          <p className="text-xs text-slate-500">Chọn nhanh ngày trong tuần sau hoặc chọn bất kỳ ngày nào ở ô bên dưới:</p>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
            {nextWeekDays.map((d) => {
              const active = selectedDate === d.ymd;
              return (
                <button
                  key={d.ymd}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d.ymd);
                    setError(null);
                  }}
                  className={`flex cursor-pointer flex-col items-center rounded-lg border px-2 py-1.5 text-xs transition ${
                    active
                      ? "border-[#0279b8] bg-[#0279b8] font-bold text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-sky-300"
                  }`}
                >
                  <span>{d.shortThu}</span>
                  <span className="text-[11px] opacity-90">{d.ddMm}</span>
                </button>
              );
            })}
          </div>
          <input
            type="date"
            required
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setError(null);
            }}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#0279b8] focus:outline-none sm:max-w-xs"
          />
        </div>

        {/* 3. Chọn Buổi cụ thể (Sáng / Trưa / Tối / Cả ngày) */}
        <fieldset>
          <legend className="text-sm font-bold text-slate-800">
            3. Chọn buổi cụ thể <span className="text-red-600">*</span>
          </legend>
          <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {OFF_SHIFTS.map((s) => {
              const active = shift === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    setShift(s.key);
                    setError(null);
                  }}
                  className={`flex cursor-pointer flex-col items-center rounded-xl border-2 px-3 py-2.5 text-center transition-colors ${
                    active
                      ? "border-amber-500 bg-amber-50 text-amber-950 shadow-2xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-amber-300"
                  }`}
                >
                  <span className="text-sm font-bold">{s.label}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                    <Clock className="size-3" aria-hidden="true" />
                    {s.range}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 4. Lý do (bắt buộc) */}
        <label className="block text-sm font-bold text-slate-800">
          4. Lý do <span className="text-red-600">*</span>
          <textarea
            required
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Nhập lý do cụ thể (VD: Khám sức khỏe, bận việc gia đình, đi công tác...)"
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-[#0279b8] focus:outline-none"
          />
        </label>

        {error ? (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {success ? (
          <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
        ) : null}

        {exceedsWeeklyLimit ? (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Vượt giới hạn tối đa {MAX_OFF_SESSIONS_PER_WEEK} buổi/tuần: tuần này bạn đã khai báo {usedSessionsInWeek}/{MAX_OFF_SESSIONS_PER_WEEK} buổi,
              không thể thêm {selectedShift.label.toLowerCase()} ({selectedShiftSessions} buổi).
            </span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={pending || exceedsWeeklyLimit}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0279b8] px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          <CalendarOff className="size-4" aria-hidden="true" />
          {pending
            ? "Đang gửi..."
            : `Lưu ${typeLabel.toLowerCase()} (${selectedShift.label}, ${dayLabel} ${formatDdMmYyyy(selectedDate)})`}
        </button>
      </form>

      {/* Danh sách các buổi báo bận / xin nghỉ đã khai báo */}
      <div>
        <h4 className="text-sm font-extrabold text-slate-900">
          Danh sách lịch bận &amp; xin nghỉ đã khai báo ({offRows.length})
        </h4>
        {offRows.length ? (
          <ul className="mt-2.5 space-y-2">
            {offRows.map((a) => {
              const info = moTaBuoiNghi(a.startsAt, a.endsAt);
              const isLeave = a.type === "LEAVE";
              return (
                <li
                  key={a.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-l-4 bg-white px-4 py-3 shadow-2xs ${
                    isLeave ? "border-rose-200 border-l-rose-500" : "border-amber-200 border-l-amber-500"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          isLeave ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {isLeave ? "Xin nghỉ" : "Báo bận"}
                      </span>
                      <p className="text-sm font-bold text-slate-900">
                        {info.buoi} — {info.thu}, ngày {info.ngay}{" "}
                        <span className="font-semibold text-slate-600">({info.gio})</span>
                      </p>
                    </div>
                    {a.note ? <p className="mt-1 text-xs text-slate-600">Lý do: {a.note}</p> : null}
                  </div>
                  <button
                    type="button"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
                    onClick={async () => {
                      setError(null);
                      const err = await send(`teacher/availabilities/${a.id}`, undefined, "DELETE");
                      if (err) setError(err);
                      else router.refresh();
                    }}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Xóa
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-500">Chưa có lịch bận hoặc đơn xin nghỉ nào.</p>
        )}
      </div>
    </div>
  );
}

// Xác nhận đủ tay lái dự thi + nhận xét kỹ năng cần bổ túc (chỉ khi đăng ký còn chờ duyệt)
export function FormSanSang({ reg }: { reg: DangKyThi }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (reg.status !== "PENDING")
    return <p className="mt-2 text-sm">Đăng ký đã được Admin xử lý, không đổi xác nhận được.</p>;
  async function save(ready: boolean, comment: string) {
    setPending(true);
    setError(null);
    const err = await send(`teacher/exam-registrations/${reg.id}/readiness`, { ready, ...(comment ? { comment } : {}) });
    setPending(false);
    if (err) setError(err);
    else router.refresh();
  }
  return (
    <form
      method="post"
      className="mt-3 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void save(f.get("ready") === "on", String(f.get("comment") ?? "").trim());
      }}
    >
      <label className="flex items-center gap-3 rounded-md border-2 border-marking bg-white px-4 py-3 font-semibold">
        <input type="checkbox" name="ready" defaultChecked={reg.teacherReadinessConfirmed} className="size-5" />
        Xác nhận học viên đủ tay lái dự thi
      </label>
      <label className="block font-semibold">
        Nhận xét kỹ năng (kỹ năng còn yếu cần bổ túc)
        <textarea name="comment" rows={3} maxLength={1000} defaultValue={reg.teacherComment ?? ""} className={field} />
      </label>
      <p role="alert" className="text-stop empty:hidden">{error}</p>
      <button type="submit" disabled={pending} className={`${button} w-full py-3 sm:w-auto`}>Lưu xác nhận</button>
    </form>
  );
}
