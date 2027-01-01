"use client";

import { useMemo, useState } from "react";
import {
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Loader2,
  Lock,
  MapPin,
  XCircle,
} from "lucide-react";
import { formatLicenseRankLabel, tinhTrangThaiThi } from "@/lib/exam-progression";
import { type DangKyThi, type LoaiKyThi, tenLoaiKyThi } from "@/lib/groupa";
import { phatTinHieuDongBo } from "@/lib/live-sync";
import { gioPhutVietNam, ngayVietNam } from "@/lib/teaching-schedule-requests";

const DAY_LABELS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"] as const;
const DEMO_WEEK_MONDAY = "2026-12-28";

const EXAM_ROWS: {
  kind: LoaiKyThi;
  label: string;
  subLabel: string;
  dot: string;
  card: string;
  badge: string;
}[] = [
  {
    kind: "GRADUATION",
    label: "Thi tốt nghiệp",
    subLabel: "Đạt cả Lý thuyết & Sa hình mới đậu (Admin xác nhận)",
    dot: "bg-sky-600",
    card: "border-sky-200 bg-sky-50/95 text-sky-950",
    badge: "bg-sky-600 text-white",
  },
  {
    kind: "LICENSING",
    label: "Thi sát hạch",
    subLabel: "Cách Tốt nghiệp 14 ngày · Cần đậu Tốt nghiệp",
    dot: "bg-amber-600",
    card: "border-amber-200 bg-amber-50/95 text-amber-950",
    badge: "bg-amber-600 text-white",
  },
];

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

function diffDaysYmd(fromYmd: string, toYmd: string): number {
  const ms = parseYmdUtc(toYmd).getTime() - parseYmdUtc(fromYmd).getTime();
  return Math.round(ms / 86400000);
}

function formatDdMm(ymd: string): string {
  const [, m, d] = ymd.split("-");
  return `${d}/${m}`;
}

function formatDdMmYyyy(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

function examDateYmd(iso: string): string {
  return iso.slice(0, 10);
}

function formatConfirmedAtVn(iso: string | null | undefined): string {
  if (!iso) return "";
  const normalized = iso.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return "";
  return `${gioPhutVietNam(normalized).text} ${formatDdMmYyyy(ngayVietNam(d))}`;
}

export function ThoiKhoaBieuLichThi({
  exams,
  initialTodayYmd,
  focusDateYmd = null,
  enrollmentMeta = {},
}: {
  exams: DangKyThi[];
  initialTodayYmd: string;
  focusDateYmd?: string | null;
  enrollmentMeta?: Record<
    number,
    {
      status: string;
      retakeClassCode: string | null;
      retakeReason?: "FAILED" | "INELIGIBLE" | null;
      licenseClassCode?: string | null;
      transmission?: "MANUAL" | "AUTO" | null;
    }
  >;
}) {
  const [prevExamsProp, setPrevExamsProp] = useState(exams);
  const [examList, setExamList] = useState<DangKyThi[]>(exams);
  if (exams !== prevExamsProp) {
    setPrevExamsProp(exams);
    setExamList(exams);
  }
  const [confirmTarget, setConfirmTarget] = useState<DangKyThi | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const sortedExams = useMemo(
    () =>
      [...examList].sort((a, b) =>
        examDateYmd(a.session.examDate).localeCompare(examDateYmd(b.session.examDate)),
      ),
    [examList],
  );

  async function handleConfirmAttended() {
    if (!confirmTarget) return;
    setConfirming(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/student/exam-attended", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...(confirmTarget.id > 0 ? { registrationId: confirmTarget.id } : {}),
          sessionId: confirmTarget.session.id,
          enrollmentId: confirmTarget.enrollmentId,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data?.message ?? "Không thể xác nhận đã thi xong lúc này.",
        });
      } else {
        const nextId = Number(data?.registrationId ?? confirmTarget.id);
        const confirmedAt = data?.studentConfirmedAt ? String(data.studentConfirmedAt) : new Date().toISOString();
        setExamList((prev) =>
          prev.map((item) =>
            item.id === confirmTarget.id ||
            (item.session.id === confirmTarget.session.id && item.enrollmentId === confirmTarget.enrollmentId)
              ? {
                  ...item,
                  id: nextId,
                  attended: true,
                  studentConfirmedAt: item.studentConfirmedAt ?? confirmedAt,
                }
              : item,
          ),
        );
        phatTinHieuDongBo("student/exam-attended");
        setFeedback({
          type: "ok",
          text: data?.alreadyConfirmed
            ? `Bạn đã xác nhận thi xong kỳ ${tenLoaiKyThi[confirmTarget.session.kind]} trước đó. Vui lòng chờ Admin xác nhận kết quả.`
            : `Đã xác nhận thi xong kỳ ${tenLoaiKyThi[confirmTarget.session.kind]} và gửi tín hiệu cho Admin! Vui lòng chờ Admin nhập kết quả và cập nhật lịch tiếp theo.`,
        });
        setConfirmTarget(null);
      }
    } catch {
      setFeedback({ type: "err", text: "Không thể kết nối máy chủ khi gửi xác nhận đã thi." });
    } finally {
      setConfirming(false);
    }
  }

  // Tổng hợp trạng thái tiến trình (Đậu TN + lịch Sát hạch / Đậu cả 2 cấp bằng / Trượt / Chưa đủ 4 ĐK dời khóa sau)
  const progressionSummaries = useMemo(() => {
    const byEnr = new Map<number, DangKyThi[]>();
    for (const e of sortedExams) {
      const list = byEnr.get(e.enrollmentId) ?? [];
      list.push(e);
      byEnr.set(e.enrollmentId, list);
    }
    for (const idStr of Object.keys(enrollmentMeta)) {
      const id = Number(idStr);
      if (!byEnr.has(id) && enrollmentMeta[id]?.retakeReason === "INELIGIBLE") {
        byEnr.set(id, []);
      }
    }
    return [...byEnr.entries()].map(([enrollmentId, list]) => {
      const meta = enrollmentMeta[enrollmentId];
      const rankLabel = formatLicenseRankLabel(
        meta?.licenseClassCode ?? list[0]?.session.licenseClassCode,
        meta?.transmission,
      );
      const prog = tinhTrangThaiThi(
        list.map((x) => ({
          id: x.id,
          kind: x.session.kind,
          examDate: x.session.examDate,
          status: x.status,
          result: x.result,
          theoryResult: x.theoryResult ?? null,
          saHinhResult: x.saHinhResult ?? null,
        })),
        meta?.status,
        meta?.retakeClassCode ? { id: 0, code: meta.retakeClassCode } : null,
        meta?.retakeReason ?? null,
        rankLabel,
      );
      return { enrollmentId, prog };
    });
  }, [sortedExams, enrollmentMeta]);

  // Nhắc nhở lịch thi trước 1 tuần (0 <= số ngày còn lại <= 7 ngày)
  const remindersWithin7Days = useMemo(() => {
    return sortedExams
      .map((e) => {
        const ymd = examDateYmd(e.session.examDate);
        const daysLeft = diffDaysYmd(initialTodayYmd, ymd);
        return { exam: e, ymd, daysLeft };
      })
      .filter((x) => !x.exam.result && x.daysLeft >= 0 && x.daysLeft <= 7);
  }, [sortedExams, initialTodayYmd]);

  const passedGradEnrollIds = useMemo(() => {
    const set = new Set<number>();
    for (const e of sortedExams) {
      if (e.session.kind === "GRADUATION" && e.result === "PASSED") {
        set.add(e.enrollmentId);
      }
    }
    return set;
  }, [sortedExams]);

  const defaultMonday = useMemo(() => {
    if (sortedExams.length > 0) {
      const nextUpcoming = sortedExams.find((e) => examDateYmd(e.session.examDate) >= initialTodayYmd);
      const target = nextUpcoming ?? sortedExams[0];
      return getMondayYmd(examDateYmd(target.session.examDate));
    }
    if (initialTodayYmd >= "2026-12-21" && initialTodayYmd <= "2027-01-03") {
      return DEMO_WEEK_MONDAY;
    }
    return getMondayYmd(initialTodayYmd);
  }, [sortedExams, initialTodayYmd]);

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

  const weekExams = useMemo(
    () =>
      sortedExams.filter((e) => {
        const d = examDateYmd(e.session.examDate);
        return d >= weekMonday && d <= weekSunday;
      }),
    [sortedExams, weekMonday, weekSunday],
  );

  const cellMap = useMemo(() => {
    const map = new Map<string, DangKyThi[]>();
    for (const e of weekExams) {
      const key = `${examDateYmd(e.session.examDate)}|${e.session.kind}`;
      const list = map.get(key);
      if (list) list.push(e);
      else map.set(key, [e]);
    }
    return map;
  }, [weekExams]);

  return (
    <div className="space-y-5">
      {/* Nhắc nhở lịch thi trước 1 tuần */}
      {remindersWithin7Days.length > 0 ? (
        <section
          aria-label="Nhắc nhở lịch thi sắp tới"
          className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <BellRing className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="text-sm font-extrabold text-amber-950">
                Nhắc nhở lịch thi trong 1 tuần tới ({remindersWithin7Days.length})
              </h2>
              <ul className="space-y-1 text-xs font-medium text-amber-900">
                {remindersWithin7Days.map(({ exam, ymd, daysLeft }) => (
                  <li key={exam.id}>
                    <strong>
                      {daysLeft === 0 ? "Hôm nay là ngày thi!" : `Còn ${daysLeft} ngày nữa:`}
                    </strong>{" "}
                    {tenLoaiKyThi[exam.session.kind]} (Hạng {exam.session.licenseClassCode}) — ngày{" "}
                    <strong>{formatDdMmYyyy(ymd)}</strong>
                    {exam.session.location ? ` tại ${exam.session.location}` : ""}. Hãy mang theo CCCD bản gốc và đến đúng giờ!
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      {/* Danh sách lịch thi & kết quả do Admin xác nhận (chỉ xem) */}
      <section
        id="ket-qua-thi"
        className="scroll-mt-20 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm target:ring-2 target:ring-[#0279b8]/50"
        aria-labelledby="ds-lich-thi"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="size-5 text-[#0279b8]" aria-hidden="true" />
            <h2 id="ds-lich-thi" className="text-base font-extrabold text-slate-900">
              Lịch thi &amp; Kết quả từ trung tâm ({sortedExams.length})
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Đúng ngày thi bấm &ldquo;Tôi đã thi xong&rdquo; · Kết quả Đậu/Trượt do Admin xác nhận
          </span>
        </div>

        {feedback ? (
          <div
            role={feedback.type === "err" ? "alert" : "status"}
            className={`mt-4 rounded-xl border px-4 py-3 text-xs font-bold ${
              feedback.type === "ok"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-rose-300 bg-rose-50 text-rose-800"
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        {progressionSummaries
          .filter(({ prog }) => prog.stage !== "NONE" && prog.stage !== "SCHEDULED_GRADUATION")
          .map(({ enrollmentId, prog }) => (
            <div
              key={`prog-${enrollmentId}`}
              className={`mt-4 rounded-xl border-2 px-4 py-3 text-sm ${
                prog.tone === "emerald"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                  : prog.tone === "sky"
                    ? "border-sky-300 bg-sky-50 text-sky-950"
                    : prog.tone === "amber"
                      ? "border-amber-300 bg-amber-50 text-amber-950"
                      : "border-rose-300 bg-rose-50 text-rose-950"
              }`}
            >
              <p className="font-extrabold">{prog.badgeLabel}</p>
              <p className="mt-0.5 text-xs font-medium">{prog.detail}</p>
            </div>
          ))}

        {sortedExams.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {sortedExams.map((e) => {
              const ymd = examDateYmd(e.session.examDate);
              const daysLeft = diffDaysYmd(initialTodayYmd, ymd);
              const isLicensingBlocked =
                e.session.kind === "LICENSING" && !passedGradEnrollIds.has(e.enrollmentId);
              return (
                <div
                  key={e.id}
                  className={`rounded-xl border p-4 ${
                    e.result === "PASSED"
                      ? "border-emerald-200 bg-emerald-50/40"
                      : e.result === "RETAKE"
                        ? "border-rose-200 bg-rose-50/40"
                        : "border-slate-200 bg-slate-50/50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        e.session.kind === "LICENSING"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-sky-100 text-sky-900"
                      }`}
                    >
                      {tenLoaiKyThi[e.session.kind]} · Hạng {e.session.licenseClassCode}
                    </span>
                    <span className="font-mono text-xs font-extrabold text-slate-800">
                      {formatDdMmYyyy(ymd)}
                    </span>
                  </div>

                  {e.session.location ? (
                    <p className="mt-2 flex items-center gap-1 text-xs text-slate-600">
                      <MapPin className="size-3.5 shrink-0 text-slate-400" />
                      <span>{e.session.location}</span>
                    </p>
                  ) : null}

                  {!e.result && daysLeft >= 0 && daysLeft <= 7 ? (
                    <p className="mt-2 inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                      <BellRing className="size-3" />
                      {daysLeft === 0 ? "Thi hôm nay!" : `Nhắc lịch: còn ${daysLeft} ngày nữa`}
                    </p>
                  ) : null}

                  {/* Kết quả từng phần (cả Thi tốt nghiệp & Thi sát hạch) */}
                  {e.theoryResult || e.saHinhResult ? (
                    <div className="mt-2.5 flex flex-wrap gap-2 text-xs font-semibold">
                      <span
                        className={`rounded px-2 py-0.5 ${
                          e.theoryResult === "PASSED"
                            ? "bg-emerald-100 text-emerald-800"
                            : e.theoryResult === "RETAKE"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        Lý thuyết: {e.theoryResult === "PASSED" ? "Đạt" : e.theoryResult === "RETAKE" ? "Trượt" : "Chưa có"}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 ${
                          e.saHinhResult === "PASSED"
                            ? "bg-emerald-100 text-emerald-800"
                            : e.saHinhResult === "RETAKE"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {e.session.kind === "GRADUATION" ? "Thực hành (Sa hình)" : "Thực hành"}:{" "}
                        {e.saHinhResult === "PASSED" ? "Đạt" : e.saHinhResult === "RETAKE" ? "Trượt" : "Chưa có"}
                      </span>
                    </div>
                  ) : null}

                  {/* Kết luận từ Admin */}
                  <div className="mt-3 border-t border-slate-200/70 pt-2.5 text-xs">
                    {e.result === "PASSED" ? (
                      <p className="inline-flex items-start gap-1.5 font-bold text-emerald-800">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                        <span>
                          {e.session.kind === "LICENSING"
                            ? (() => {
                                const meta = enrollmentMeta[e.enrollmentId];
                                const rankLabel =
                                  formatLicenseRankLabel(
                                    meta?.licenseClassCode ?? e.session.licenseClassCode,
                                    meta?.transmission,
                                  ) ?? `Hạng ${e.session.licenseClassCode}`;
                                return `Admin xác nhận: ĐẬU cả 2 kỳ thi (Tốt nghiệp & Sát hạch) — Bạn đã được cấp bằng lái xe ${rankLabel}!`;
                              })()
                            : (() => {
                                const realLic = sortedExams.find(
                                  (x) =>
                                    x.enrollmentId === e.enrollmentId &&
                                    x.session.kind === "LICENSING" &&
                                    examDateYmd(x.session.examDate) > ymd,
                                );
                                const licYmd = realLic ? examDateYmd(realLic.session.examDate) : addDaysYmd(ymd, 14);
                                const gap = diffDaysYmd(ymd, licYmd);
                                return `Admin xác nhận: ĐẬU Thi tốt nghiệp — Kỳ Thi sát hạch tiếp theo (${realLic ? "đã xếp lịch" : "dự kiến"} ngày ${formatDdMmYyyy(licYmd)}, cách ${gap} ngày). Đậu cả 2 kỳ bạn sẽ được cấp bằng!`;
                              })()}
                        </span>
                      </p>
                    ) : e.result === "RETAKE" ? (
                      <p className="inline-flex items-start gap-1.5 font-bold text-rose-800">
                        <XCircle className="mt-0.5 size-4 shrink-0" />
                        <span>
                          Admin xác nhận: TRƯỢT —{" "}
                          {enrollmentMeta[e.enrollmentId]?.retakeClassCode
                            ? `đã được Admin thêm vào khóa ${enrollmentMeta[e.enrollmentId]?.retakeClassCode} để thi chung (không cần học lại).`
                            : e.session.kind === "GRADUATION"
                              ? "không được dự Thi sát hạch đợt này, chờ Admin mở khóa mới & thêm vào thi chung kỳ Thi tốt nghiệp (không cần học lại)."
                              : "giữ kết quả Đậu Tốt nghiệp, chờ Admin mở khóa mới & thêm vào thi chung kỳ Thi sát hạch (không cần học lại)."}
                        </span>
                      </p>
                    ) : isLicensingBlocked ? (
                      <p className="inline-flex items-center gap-1.5 font-semibold text-slate-500">
                        <Lock className="size-3.5" />
                        Chưa mở khóa: cần đậu cả Lý thuyết &amp; Sa hình Thi tốt nghiệp trước.
                      </p>
                    ) : e.studentConfirmedAt || e.attended ? (
                      <div className="space-y-1">
                        <p className="inline-flex items-start gap-1.5 font-bold text-indigo-800">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-indigo-600" />
                          <span>
                            {e.studentConfirmedAt
                              ? `Bạn đã xác nhận thi xong lúc ${formatConfirmedAtVn(e.studentConfirmedAt)} — Đã gửi tín hiệu cho Admin, chờ Admin nhập kết quả.`
                              : "Admin đã ghi nhận bạn đã thi — Chờ Admin nhập kết quả."}
                          </span>
                        </p>
                      </div>
                    ) : ymd === initialTodayYmd ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-amber-900">
                          Hôm nay là ngày thi — thi xong hãy bấm xác nhận để báo Admin.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setFeedback(null);
                            setConfirmTarget(e);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition hover:opacity-95"
                        >
                          <CheckCircle2 className="size-4" />
                          Tôi đã thi xong
                        </button>
                      </div>
                    ) : ymd > initialTodayYmd ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="inline-flex items-center gap-1.5 font-semibold text-slate-500">
                          <Clock className="size-3.5 shrink-0" />
                          Chưa đến ngày thi — nút xác nhận mở đúng ngày {formatDdMmYyyy(ymd)}.
                        </p>
                        <button
                          type="button"
                          disabled
                          className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-400"
                        >
                          <Lock className="size-3" />
                          Tôi đã thi xong
                        </button>
                      </div>
                    ) : (
                      <p className="font-semibold text-slate-500">
                        Đã qua ngày thi {formatDdMmYyyy(ymd)} — vui lòng liên hệ Admin nếu bạn đã tham dự.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">
            Bạn chưa có lịch thi chính thức nào. Khi trung tâm tạo lịch thi cho khóa học của bạn, lịch sẽ hiển thị tại đây và tự nhắc trước 1 tuần.
          </p>
        )}
      </section>

      {/* Lưới Thời khóa biểu lịch thi 7 ngày */}
      <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Calendar className="size-4 text-[#0279b8]" />
            <span>
              Lịch thi tuần {formatDdMm(weekMonday)} – {formatDdMm(weekSunday)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWeekMonday((w) => addDaysYmd(w, -7))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ChevronLeft className="size-3.5" />
              Tuần trước
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday(defaultMonday)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Tuần thi gần nhất
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday((w) => addDaysYmd(w, 7))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Tuần sau
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] table-fixed border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="w-40 border-r border-slate-200 p-2.5 font-extrabold uppercase text-slate-600">
                  Kỳ thi
                </th>
                {weekDays.map((d) => (
                  <th
                    key={d.ymd}
                    className={`border-r border-slate-200 p-2 text-center last:border-r-0 ${
                      d.isToday ? "bg-sky-50" : ""
                    }`}
                  >
                    <div className={`font-extrabold ${d.isToday ? "text-[#0279b8]" : "text-slate-800"}`}>
                      {d.label}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">{d.ddMm}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {EXAM_ROWS.map((row) => (
                <tr key={row.kind} className="border-b border-slate-100 last:border-b-0">
                  <td className="border-r border-slate-200 bg-slate-50/40 p-2.5 align-top">
                    <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                      <span className={`size-2 rounded-full ${row.dot}`} />
                      {row.label}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">{row.subLabel}</p>
                  </td>
                  {weekDays.map((d) => {
                    const list = cellMap.get(`${d.ymd}|${row.kind}`) ?? [];
                    return (
                      <td
                        key={d.ymd}
                        className="border-r border-slate-100 p-2 align-top last:border-r-0"
                      >
                        {list.length > 0 ? (
                          <div className="space-y-1.5">
                            {list.map((ex) => (
                              <div key={ex.id} className={`rounded-lg border p-2 ${row.card}`}>
                                <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${row.badge}`}>
                                  Hạng {ex.session.licenseClassCode}
                                </span>
                                {ex.session.location ? (
                                  <p className="mt-1 line-clamp-2 text-[11px]">{ex.session.location}</p>
                                ) : null}
                                <p className="mt-1 text-[10px] font-bold">
                                  {ex.result === "PASSED"
                                    ? row.kind === "LICENSING"
                                      ? "✓ Đậu · Cấp bằng"
                                      : "✓ Đậu"
                                    : ex.result === "RETAKE"
                                      ? "✕ Trượt · Thi lại"
                                      : ex.studentConfirmedAt || ex.attended
                                        ? "HV đã báo thi · Chờ KQ"
                                        : d.isToday
                                          ? "Thi hôm nay"
                                          : "Chờ ngày thi"}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-300">—</span>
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

      {/* Hộp thoại xác nhận đã thi xong */}
      {confirmTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-exam-attended-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <h3 id="modal-exam-attended-title" className="text-base font-extrabold text-slate-900">
              Xác nhận đã thi xong {tenLoaiKyThi[confirmTarget.session.kind]}?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Bạn xác nhận đã hoàn thành bài thi <strong>{tenLoaiKyThi[confirmTarget.session.kind]}</strong> hạng{" "}
              <strong>{confirmTarget.session.licenseClassCode}</strong> ngày{" "}
              <strong>{formatDdMmYyyy(examDateYmd(confirmTarget.session.examDate))}</strong>?
            </p>
            <p className="mt-2 rounded-lg bg-sky-50 p-2.5 text-xs text-sky-900">
              Sau khi xác nhận, tín hiệu sẽ được gửi ngay về <strong>Admin</strong> để Admin nhập kết quả chính thức (Đậu/Trượt) và cập nhật lịch tiếp theo cho bạn. Bạn không thể tự chấm kết quả Đậu/Trượt.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={confirming}
                onClick={() => setConfirmTarget(null)}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={confirming}
                onClick={() => void handleConfirmAttended()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-extrabold text-white hover:opacity-95 disabled:opacity-50"
              >
                {confirming ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                {confirming ? "Đang gửi tín hiệu..." : "Xác nhận đã thi xong"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
