"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertCircle, CalendarOff, CheckCircle2, Clock, Info, Trash2, XCircle } from "lucide-react";
import { button, input } from "@/components/portal/form";
import { type Availability, type DangKyThi, tenTrangThaiNghiPhep } from "@/lib/groupa";
import { phatTinHieuDongBo } from "@/lib/live-sync";
import { send } from "@/lib/send";
import { ghepGioVietNam, gioPhutVietNam, ngayVietNam } from "@/lib/teaching-schedule-requests";

const field = `${input} font-normal`;

type OffShift = "MORNING" | "AFTERNOON" | "EVENING" | "FULL_DAY";

const OFF_SHIFTS: { key: OffShift; label: string; range: string; start: string; end: string }[] = [
  { key: "MORNING", label: "Buổi sáng", range: "08:00 – 11:00", start: "08:00", end: "11:00" },
  { key: "AFTERNOON", label: "Buổi chiều", range: "13:30 – 16:30", start: "13:30", end: "16:30" },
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
          ? "Buổi chiều"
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

// Giáo viên gửi đơn xin nghỉ phép trước Chủ nhật cho tuần sau (tối đa 3 buổi/tuần, bắt buộc Admin duyệt)
export function BangLichRanh({ rows, defaultDateYmd }: { rows: Availability[]; defaultDateYmd?: string }) {
  const router = useRouter();
  const baseYmd = useMemo(() => defaultDateYmd || ngayVietNam(new Date()), [defaultDateYmd]);
  const nextWeekDays = useMemo(() => layTuanSau(baseYmd), [baseYmd]);
  const isSundayToday = useMemo(() => parseYmdUtc(baseYmd).getUTCDay() === 0, [baseYmd]);
  const nextMondayYmd = nextWeekDays[0]?.ymd ?? baseYmd;

  const [selectedDate, setSelectedDate] = useState<string>(() => nextMondayYmd);
  const [shift, setShift] = useState<OffShift>("MORNING");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const leaveRows = useMemo(() => rows.filter((a) => a.type === "LEAVE"), [rows]);

  const selectedShift = OFF_SHIFTS.find((s) => s.key === shift) ?? OFF_SHIFTS[0];
  const dayLabel = layThuTuYmd(selectedDate);

  const selectedWeekMonday = useMemo(() => getIsoWeekMondayYmd(selectedDate), [selectedDate]);
  const usedSessionsInWeek = useMemo(() => {
    let total = 0;
    for (const a of leaveRows) {
      const st = a.status ?? "PENDING";
      if (st === "REJECTED") continue;
      if (getIsoWeekMondayYmd(ngayVietNam(a.startsAt)) === selectedWeekMonday) {
        total += demSoBuoiNghi(a.startsAt, a.endsAt);
      }
    }
    return total;
  }, [leaveRows, selectedWeekMonday]);

  const selectedShiftSessions = shift === "FULL_DAY" ? 3 : 1;
  const exceedsWeeklyLimit = usedSessionsInWeek + selectedShiftSessions > MAX_OFF_SESSIONS_PER_WEEK;
  const nextSundayYmd = nextWeekDays[6]?.ymd ?? nextMondayYmd;
  const pastSundayCutoffForNextWeek = isSundayToday && selectedDate >= nextMondayYmd && selectedDate <= nextSundayYmd;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!selectedDate) {
      setError("Vui lòng chọn ngày xin nghỉ phép.");
      return;
    }
    if (selectedDate < nextMondayYmd) {
      setError("Chỉ được xin nghỉ phép cho tuần sau trở đi. Với buổi đã có lịch, hãy dùng nút “Xin hủy / dời lịch” trên Thời khóa biểu.");
      return;
    }
    if (pastSundayCutoffForNextWeek) {
      setError("Hôm nay là Chủ nhật — đã hết hạn gửi đơn xin nghỉ phép cho tuần sau (phải gửi trước Chủ nhật).");
      return;
    }
    if (exceedsWeeklyLimit) {
      setError(
        `Không được xin nghỉ phép quá ${MAX_OFF_SESSIONS_PER_WEEK} buổi trong 1 tuần (tuần này bạn đã dùng ${usedSessionsInWeek}/${MAX_OFF_SESSIONS_PER_WEEK} buổi, không thể thêm ${selectedShiftSessions} buổi).`,
      );
      return;
    }
    const cleanReason = reason.trim();
    if (!cleanReason) {
      setError("Vui lòng nhập lý do xin nghỉ phép.");
      return;
    }

    const startsAt = ghepGioVietNam(selectedDate, selectedShift.start);
    const endsAt = ghepGioVietNam(selectedDate, selectedShift.end);

    setPending(true);
    const err = await send("teacher/availabilities", {
      type: "LEAVE",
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
      `Đã gửi đơn xin nghỉ phép (${selectedShift.label}, ${dayLabel} ${formatDdMmYyyy(selectedDate)}) ở trạng thái Chờ duyệt và báo Admin. Chỉ sau khi Admin duyệt hệ thống mới khóa xếp lịch ngày này.`,
    );
    phatTinHieuDongBo("leave-created");
    router.refresh();
  }

  return (
    <div className="mt-4 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-950">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 size-4 shrink-0 text-sign" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Quy định xin nghỉ phép:</strong> Giáo viên gửi đơn cho <strong>tuần sau</strong>{" "}
            <strong>trước ngày Chủ nhật</strong> (hạn chót: hết Thứ 7 23:59). Tối đa <strong>3 buổi/tuần</strong>{" "}
            (<em>Cả ngày</em> = 3 buổi). Sau khi <strong>Admin duyệt</strong>, hệ thống khóa không cho xếp lịch vào buổi nghỉ.{" "}
            Nếu đã có lịch dạy cần đổi, dùng nút <strong>“Xin hủy / dời lịch”</strong> ngay trên Thời khóa biểu.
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
        className="max-w-2xl space-y-4 rounded-xl border border-rose-200/80 bg-rose-50/25 p-4 sm:p-5"
        onSubmit={handleSubmit}
      >
        {/* 1. Chọn ngày cụ thể */}
        <div className="space-y-2">
          <span className="block text-sm font-bold text-slate-800">
            1. Chọn ngày xin nghỉ ({dayLabel ? `${dayLabel}, ngày ${formatDdMmYyyy(selectedDate)}` : "chọn ngày"}) <span className="text-red-600">*</span>
          </span>
          <p className="text-xs text-slate-500">Chọn nhanh ngày trong tuần sau hoặc chọn ngày ở ô bên dưới (từ Thứ 2 tuần sau trở đi):</p>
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
                      ? "border-sign bg-sign font-bold text-white"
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
            min={nextMondayYmd}
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setError(null);
            }}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-sign focus:outline-none sm:max-w-xs"
          />
        </div>

        {/* 2. Chọn Buổi cụ thể */}
        <fieldset>
          <legend className="text-sm font-bold text-slate-800">
            2. Chọn buổi cụ thể <span className="text-red-600">*</span>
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
                      ? "border-rose-500 bg-rose-50 text-rose-950 shadow-2xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-rose-300"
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

        {/* 3. Lý do */}
        <label className="block text-sm font-bold text-slate-800">
          3. Lý do xin nghỉ phép <span className="text-red-600">*</span>
          <textarea
            required
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Nhập lý do cụ thể (VD: Khám sức khỏe, bận việc gia đình, đi công tác...)"
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-sign focus:outline-none"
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

        {pastSundayCutoffForNextWeek ? (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-900">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>Hôm nay là Chủ nhật — đã hết hạn xin nghỉ phép cho tuần sau (phải nộp trước Chủ nhật). Bạn vẫn có thể chọn từ tuần sau nữa hoặc dùng “Xin hủy / dời lịch” trên Thời khóa biểu.</span>
          </div>
        ) : null}

        {exceedsWeeklyLimit ? (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Vượt giới hạn tối đa {MAX_OFF_SESSIONS_PER_WEEK} buổi/tuần: tuần này bạn đã dùng {usedSessionsInWeek}/{MAX_OFF_SESSIONS_PER_WEEK} buổi,
              không thể thêm {selectedShift.label.toLowerCase()} ({selectedShiftSessions} buổi).
            </span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={pending || exceedsWeeklyLimit || pastSundayCutoffForNextWeek}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-sign px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          <CalendarOff className="size-4" aria-hidden="true" />
          {pending
            ? "Đang gửi đơn..."
            : `Gửi đơn xin nghỉ phép (${selectedShift.label}, ${dayLabel} ${formatDdMmYyyy(selectedDate)})`}
        </button>
      </form>

      {/* Danh sách đơn xin nghỉ phép */}
      <div id="danh-sach-nghi-phep" className="scroll-mt-24">
        <h4 className="text-sm font-extrabold text-slate-900">
          Danh sách đơn xin nghỉ phép ({leaveRows.length})
        </h4>
        {leaveRows.length ? (
          <ul className="mt-2.5 space-y-2">
            {leaveRows.map((a) => {
              const info = moTaBuoiNghi(a.startsAt, a.endsAt);
              const status = a.status ?? "PENDING";
              const badgeCls =
                status === "APPROVED"
                  ? "bg-emerald-100 text-emerald-800"
                  : status === "REJECTED"
                    ? "bg-red-100 text-red-700"
                    : "bg-amber-100 text-amber-800";
              const borderCls =
                status === "APPROVED"
                  ? "border-emerald-200 border-l-emerald-500"
                  : status === "REJECTED"
                    ? "border-red-200 border-l-red-500"
                    : "border-amber-200 border-l-amber-500";
              return (
                <li
                  key={a.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-l-4 bg-white px-4 py-3 shadow-2xs ${borderCls}`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${badgeCls}`}>
                        {status === "APPROVED" ? (
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                        ) : status === "REJECTED" ? (
                          <XCircle className="size-3" aria-hidden="true" />
                        ) : (
                          <Clock className="size-3" aria-hidden="true" />
                        )}
                        {tenTrangThaiNghiPhep[status]}
                      </span>
                      <p className="text-sm font-bold text-slate-900">
                        {info.buoi} — {info.thu}, ngày {info.ngay}{" "}
                        <span className="font-semibold text-slate-600">({info.gio})</span>
                      </p>
                    </div>
                    {a.note ? <p className="mt-1 text-xs text-slate-600">Lý do: {a.note}</p> : null}
                    {a.reviewNote ? (
                      <p className={`mt-1 text-xs font-medium ${status === "REJECTED" ? "text-red-700" : "text-emerald-800"}`}>
                        Phản hồi Admin: {a.reviewNote}
                      </p>
                    ) : null}
                  </div>
                  {status === "PENDING" ? (
                    <button
                      type="button"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
                      onClick={async () => {
                        if (!window.confirm(`Xác nhận rút đơn xin nghỉ phép ${info.buoi} — ${info.thu}, ${info.ngay}?`)) return;
                        setError(null);
                        const err = await send(`teacher/availabilities/${a.id}`, undefined, "DELETE");
                        if (err) setError(err);
                        else {
                          phatTinHieuDongBo("leave-cancelled");
                          router.refresh();
                        }
                      }}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Rút đơn
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-500">Chưa có đơn xin nghỉ phép nào.</p>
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
