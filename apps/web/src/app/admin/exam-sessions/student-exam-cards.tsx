"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, CheckCircle2, ClipboardCheck, Lock, MapPin, Search, User, XCircle } from "lucide-react";
import { addDaysYmd, formatLicenseRankLabel } from "@/lib/exam-progression";
import { day, type KetQuaThi, type LoaiKyThi, tenLoaiKyThi } from "@/lib/groupa";
import { phatTinHieuDongBo } from "@/lib/live-sync";
import { gioPhutVietNam, ngayVietNam } from "@/lib/teaching-schedule-requests";

function formatShortConfirmedVn(iso: string | null | undefined): string {
  if (!iso) return "";
  const normalized = iso.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return "";
  const ymd = ngayVietNam(d);
  const [, m, dd] = ymd.split("-");
  return `${gioPhutVietNam(normalized).text} ${dd}/${m}`;
}

const DIA_DIEM_SAT_HACH_MAC_DINH = "Trung tâm sát hạch lái xe Khang Minh Cà Mau";

function diffDaysYmd(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.slice(0, 10).split("-").map(Number);
  const [y2, m2, d2] = toIso.slice(0, 10).split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export type ExamCourseOption = {
  id: number;
  code: string;
  name: string;
  licenseClassCode: string;
  transmission: string;
  status: string;
};

function boDau(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export type StudentExamSquareItem = {
  registrationId: number;
  enrollmentId: number;
  studentName: string;
  studentEmail: string;
  classId?: number | null;
  classCode: string;
  transmission?: string | null;
  sessionId: number;
  kind: LoaiKyThi;
  licenseClassCode: string;
  examDate: string;
  location: string | null;
  status: string;
  attended: boolean;
  studentConfirmedAt?: string | null;
  result: KetQuaThi | null;
  theoryResult: KetQuaThi | null;
  saHinhResult: KetQuaThi | null;
  hasPassedGraduation: boolean;
  allMet?: boolean;
  missingLabels?: string[];
  existingLicensingDate?: string | null;
  existingLicensingLocation?: string | null;
};

export function LichThiHocVienGrid({
  items,
  courses = [],
}: {
  items: StudentExamSquareItem[];
  courses?: ExamCourseOption[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [kindFilter, setKindFilter] = useState<"ALL" | LoaiKyThi>("ALL");
  const [studentFilter, setStudentFilter] = useState<string>("ALL");
  const [attendedFilter, setAttendedFilter] = useState<"ALL" | "STUDENT_CONFIRMED" | "ATTENDED" | "NOT_ATTENDED">("ALL");
  const initialSelected = useMemo(
    () =>
      items.find((i) => Boolean(i.studentConfirmedAt) && i.result === null && i.status === "APPROVED") ??
      items[0] ??
      null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [selectedId, setSelectedId] = useState<number | null>(initialSelected?.registrationId ?? null);

  const [theoryVal, setTheoryVal] = useState<KetQuaThi>(initialSelected?.theoryResult ?? "PASSED");
  const [saHinhVal, setSaHinhVal] = useState<KetQuaThi>(initialSelected?.saHinhResult ?? "PASSED");
  const [nextLicDate, setNextLicDate] = useState(() =>
    initialSelected ? (initialSelected.existingLicensingDate ?? addDaysYmd(initialSelected.examDate, 14)) : "",
  );
  const [nextLicLocation, setNextLicLocation] = useState(
    () => initialSelected?.existingLicensingLocation ?? DIA_DIEM_SAT_HACH_MAC_DINH,
  );
  const [deferClassId, setDeferClassId] = useState("");
  const [deferNote, setDeferNote] = useState("");
  const [deferring, setDeferring] = useState(false);
  const [resultNote, setResultNote] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [editReason, setEditReason] = useState("");
  const [pending, setPending] = useState(false);
  const [markingAttended, setMarkingAttended] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
    actionHref?: string;
    actionLabel?: string;
  } | null>(null);

  // Danh sách học viên duy nhất để chọn trực tiếp trong dropdown
  const uniqueStudents = useMemo(() => {
    const map = new Map<number, { enrollmentId: number; name: string; classCode: string }>();
    for (const i of items) {
      if (!map.has(i.enrollmentId)) {
        map.set(i.enrollmentId, {
          enrollmentId: i.enrollmentId,
          name: i.studentName,
          classCode: i.classCode || `Hạng ${i.licenseClassCode}`,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, [items]);

  const attendedCounts = useMemo(() => {
    let studentConfirmed = 0;
    let attended = 0;
    let notAttended = 0;
    for (const i of items) {
      if (i.studentConfirmedAt && i.result === null && i.status === "APPROVED") studentConfirmed += 1;
      if (i.attended || i.result !== null) attended += 1;
      else notAttended += 1;
    }
    return { all: items.length, studentConfirmed, attended, notAttended };
  }, [items]);

  const filtered = useMemo(() => {
    const q = boDau(deferredSearch.trim());
    return items
      .filter((item) => {
        const isAttended = item.attended || item.result !== null;
        const isStudentConfirmedWaiting =
          Boolean(item.studentConfirmedAt) && item.result === null && item.status === "APPROVED";
        if (attendedFilter === "STUDENT_CONFIRMED" && !isStudentConfirmedWaiting) return false;
        if (attendedFilter === "ATTENDED" && !isAttended) return false;
        if (attendedFilter === "NOT_ATTENDED" && isAttended) return false;
        if (kindFilter !== "ALL" && item.kind !== kindFilter) return false;
        if (studentFilter !== "ALL" && String(item.enrollmentId) !== studentFilter) return false;
        if (!q) return true;
        return (
          boDau(item.studentName).includes(q) ||
          boDau(item.studentEmail).includes(q) ||
          boDau(item.classCode).includes(q) ||
          item.examDate.slice(0, 10).includes(q)
        );
      })
      .sort((a, b) => {
        const aWaiting = a.studentConfirmedAt && a.result === null && a.status === "APPROVED" ? 1 : 0;
        const bWaiting = b.studentConfirmedAt && b.result === null && b.status === "APPROVED" ? 1 : 0;
        if (aWaiting !== bWaiting) return bWaiting - aWaiting;
        return a.examDate.localeCompare(b.examDate);
      });
  }, [items, attendedFilter, kindFilter, studentFilter, deferredSearch]);

  const selectedItem = useMemo(
    () => items.find((i) => i.registrationId === selectedId) ?? null,
    [items, selectedId],
  );

  function selectCard(item: StudentExamSquareItem) {
    setSelectedId(item.registrationId);
    setFeedback(null);
    setEditMode(false);
    setEditReason("");
    setResultNote("");
    setTheoryVal(item.theoryResult ?? "PASSED");
    setSaHinhVal(item.saHinhResult ?? "PASSED");
    setNextLicDate(item.existingLicensingDate ?? addDaysYmd(item.examDate, 14));
    setNextLicLocation(item.existingLicensingLocation ?? DIA_DIEM_SAT_HACH_MAC_DINH);
    setDeferClassId("");
    setDeferNote("");
  }

  async function handleDeferIneligible() {
    if (!selectedItem) return;
    setDeferring(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/exam-sessions/defer-ineligible", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          registrationId: selectedItem.registrationId,
          ...(deferClassId ? { targetClassId: Number(deferClassId) } : {}),
          ...(deferNote.trim() ? { note: deferNote.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({ type: "err", text: data?.message ?? "Không thể dời học viên sang khóa sau." });
      } else {
        setFeedback({
          type: "ok",
          text: `Đã hoãn thi ${selectedItem.studentName} (thiếu: ${data?.missingText ?? "chưa đủ 4 điều kiện"})${
            data?.targetClassCode
              ? ` và dời sang khóa ${data.targetClassCode}.`
              : " và chuyển sang danh sách chờ dời khóa sau."
          } Đã gửi 1 thông báo tới học viên.`,
        });
        router.refresh();
      }
    } catch {
      setFeedback({ type: "err", text: "Lỗi kết nối máy chủ khi dời khóa sau." });
    } finally {
      setDeferring(false);
    }
  }

  function handleStudentDropdownChange(val: string) {
    setStudentFilter(val);
    if (val !== "ALL") {
      const firstMatch = items.find((i) => String(i.enrollmentId) === val);
      if (firstMatch) selectCard(firstMatch);
    }
  }

  async function handleToggleAttended(nextAttended: boolean) {
    if (!selectedItem) return;
    setMarkingAttended(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/exam-sessions/confirm-result", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          registrationId: selectedItem.registrationId,
          attended: nextAttended,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({ type: "err", text: data?.message ?? "Không thể cập nhật trạng thái đã thi." });
      } else {
        setFeedback({
          type: "ok",
          text: nextAttended
            ? `Đã đánh dấu ${selectedItem.studentName} ĐÃ THI kỳ ${tenLoaiKyThi[selectedItem.kind]}. Mời Admin ghi kết quả Đậu / Trượt bên dưới.`
            : `Đã bỏ đánh dấu đã thi cho ${selectedItem.studentName}.`,
        });
        phatTinHieuDongBo("admin/exam-sessions/confirm-result");
        router.refresh();
      }
    } catch {
      setFeedback({ type: "err", text: "Lỗi kết nối máy chủ khi đánh dấu đã thi." });
    } finally {
      setMarkingAttended(false);
    }
  }

  async function handleConfirm() {
    if (!selectedItem) return;
    const isFinalized = selectedItem.result !== null;
    if (isFinalized && editReason.trim().length < 5) {
      setFeedback({ type: "err", text: "Vui lòng nhập lý do đính chính kết quả (tối thiểu 5 ký tự)." });
      return;
    }
    setPending(true);
    setFeedback(null);
    try {
      const gradPass = selectedItem.kind === "GRADUATION" && theoryVal === "PASSED" && saHinhVal === "PASSED";
      if (gradPass && nextLicDate && nextLicDate <= selectedItem.examDate.slice(0, 10)) {
        setFeedback({ type: "err", text: "Ngày Thi sát hạch phải sau ngày Thi tốt nghiệp (mặc định cách 14 ngày)." });
        setPending(false);
        return;
      }
      const payload =
        selectedItem.kind === "GRADUATION"
          ? {
              registrationId: selectedItem.registrationId,
              theoryResult: theoryVal,
              saHinhResult: saHinhVal,
              ...(gradPass && nextLicDate ? { licensingExamDate: nextLicDate } : {}),
              ...(gradPass && nextLicLocation.trim() ? { licensingLocation: nextLicLocation.trim() } : {}),
              ...(resultNote.trim() ? { resultNote: resultNote.trim() } : {}),
              ...(isFinalized ? { editReason: editReason.trim() } : {}),
            }
          : {
              registrationId: selectedItem.registrationId,
              theoryResult: theoryVal,
              saHinhResult: saHinhVal,
              ...(resultNote.trim() ? { resultNote: resultNote.trim() } : {}),
              ...(isFinalized ? { editReason: editReason.trim() } : {}),
            };

      const res = await fetch("/api/admin/exam-sessions/confirm-result", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({ type: "err", text: data?.message ?? "Không thể lưu xác nhận kết quả thi." });
      } else {
        const passed = data.result === "PASSED";
        setEditMode(false);
        setEditReason("");
        setResultNote("");
        const fmtVnYmd = (iso?: string | null) => {
          if (!iso) return "";
          const [y, m, d] = iso.slice(0, 10).split("-");
          return y && m && d ? `${d}/${m}/${y}` : iso;
        };
        const expLic = fmtVnYmd(data.licensingSession?.examDate ?? data.expectedLicensingDate);
        const licSess = data.licensingSession as {
          id?: number;
          created?: boolean;
          updated?: boolean;
          notifiedOthers?: number;
          daysAfterGrad?: number;
        } | null | undefined;
        const licActionMsg = licSess?.created
          ? ` Đã TỰ ĐỘNG TẠO lịch Thi sát hạch (${expLic}, cách ${licSess.daysAfterGrad ?? 14} ngày) và gửi thông báo cho học viên.`
          : licSess?.updated
            ? ` Đã CẬP NHẬT lịch Thi sát hạch sang ${expLic}${
                (licSess.notifiedOthers ?? 0) > 0 ? ` và báo cho ${licSess.notifiedOthers} học viên cùng khóa.` : "."
              }`
            : expLic
              ? ` Đã TỰ ĐỘNG XẾP học viên vào lịch Thi sát hạch ngày ${expLic} và gửi thông báo.`
              : "";
        const isGradPass = selectedItem.kind === "GRADUATION" && passed;
        const isRetakePushed = !passed && Boolean(data.pushedToRetakeList ?? true);
        const licenseLabel =
          (typeof data.licenseLabel === "string" && data.licenseLabel) ||
          formatLicenseRankLabel(selectedItem.licenseClassCode, selectedItem.transmission) ||
          `Hạng ${selectedItem.licenseClassCode}`;
        setFeedback({
          type: "ok",
          text:
            selectedItem.kind === "GRADUATION"
              ? passed
                ? data.licensed
                  ? `Đã ${data.isEdit ? "đính chính" : "xác nhận"} ${selectedItem.studentName}: ĐẬU cả 2 kỳ — ĐÃ CẤP BẰNG lái xe ${licenseLabel} và đã gửi thông báo chúc mừng sang học viên.`
                  : `Đã ${data.isEdit ? "đính chính" : "xác nhận"} ${selectedItem.studentName}: ĐẬU Thi tốt nghiệp (đạt cả Lý thuyết & Sa hình).${licActionMsg}`
                : `Đã ${data.isEdit ? "đính chính" : "xác nhận"} ${selectedItem.studentName}: TRƯỢT Thi tốt nghiệp (trượt ${data.failedLabel ?? "1 trong 2 phần"}) — đã đẩy vào danh sách Thi trượt & Dời khóa sau và gửi thông báo ngay cho học viên (không học lại).`
              : passed
                ? `Đã ${data.isEdit ? "đính chính" : "xác nhận"} ${selectedItem.studentName}: ĐẬU cả 2 kỳ — ĐÃ CẤP BẰNG lái xe ${licenseLabel} và đã gửi thông báo chúc mừng sang học viên.`
                : `Đã ${data.isEdit ? "đính chính" : "xác nhận"} ${selectedItem.studentName}: TRƯỢT Thi sát hạch (trượt ${data.failedLabel ?? "1 trong 2 phần"}) — đã đẩy vào danh sách Thi trượt & Dời khóa sau (bảo lưu phần Đạt & Đậu Tốt nghiệp) và gửi thông báo ngay cho học viên.`,
          actionHref: isRetakePushed
            ? "/admin/retake-students"
            : isGradPass && licSess?.id
              ? `/admin/exam-sessions/${licSess.id}`
              : undefined,
          actionLabel: isRetakePushed
            ? "Mở danh sách Thi trượt & Dời khóa sau →"
            : isGradPass && licSess?.id
              ? "Xem kỳ Thi sát hạch đã xếp →"
              : undefined,
        });
        phatTinHieuDongBo("admin/exam-sessions/confirm-result");
        router.refresh();
      }
    } catch {
      setFeedback({ type: "err", text: "Lỗi kết nối máy chủ khi xác nhận kết quả thi." });
    } finally {
      setPending(false);
    }
  }

  const selectedIsAttended = Boolean(selectedItem && (selectedItem.attended || selectedItem.result !== null));
  const selectedIsLocked = Boolean(selectedItem && selectedItem.result !== null && !editMode);
  const selectedIsRejected = Boolean(selectedItem && selectedItem.status === "REJECTED");
  const selectedIsIneligible = Boolean(
    selectedItem && selectedItem.result === null && !selectedIsRejected && selectedItem.allMet === false,
  );
  const deferCourseOptions = useMemo(() => {
    if (!selectedItem) return [];
    return courses.filter(
      (c) =>
        c.status !== "COMPLETED" &&
        c.licenseClassCode === selectedItem.licenseClassCode &&
        (!selectedItem.transmission || c.transmission === selectedItem.transmission) &&
        c.id !== selectedItem.classId,
    );
  }, [courses, selectedItem]);
  const carryTheory = Boolean(selectedItem && selectedItem.result === null && selectedItem.theoryResult === "PASSED");
  const carrySaHinh = Boolean(selectedItem && selectedItem.result === null && selectedItem.saHinhResult === "PASSED");
  const selectedLicenseLabel = selectedItem
    ? formatLicenseRankLabel(selectedItem.licenseClassCode, selectedItem.transmission) ??
      `Hạng ${selectedItem.licenseClassCode}`
    : "";
  const gradPassNow = Boolean(selectedItem && selectedItem.kind === "GRADUATION" && theoryVal === "PASSED" && saHinhVal === "PASSED");
  const licGapDays = selectedItem && nextLicDate ? diffDaysYmd(selectedItem.examDate, nextLicDate) : 14;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="o-vuong-lich-thi">
      <div className="sticky top-0 z-20 -mx-5 space-y-3 rounded-t-xl border-b border-slate-200 bg-white/95 px-5 pt-4 pb-3 backdrop-blur">
        <div>
          <h2 id="o-vuong-lich-thi" className="text-lg font-extrabold text-slate-900">
            Lịch thi từng học viên — Chọn học viên, đánh dấu Đã thi &amp; ghi kết quả ({filtered.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Điều kiện Thi tốt nghiệp: <strong>đạt cả Lý thuyết lẫn Sa hình</strong> mới đậu. Trượt 1 trong 2 sẽ kết thúc khóa hiện tại, không được dự Thi sát hạch và xếp thi lại cùng khóa sau. Kết quả sẽ báo ngay sang trang học viên.
          </p>
        </div>

        {/* Bộ lọc: Trạng thái Đã thi / Chưa thi + Tìm tên HV (không dấu) + Chọn học viên + Loại kỳ thi */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["ALL", `Tất cả (${attendedCounts.all})`, "bg-slate-900 text-white", "bg-slate-100 text-slate-700 hover:bg-slate-200"],
                [
                  "STUDENT_CONFIRMED",
                  `HV đã báo thi xong (${attendedCounts.studentConfirmed})`,
                  "bg-indigo-600 text-white",
                  attendedCounts.studentConfirmed > 0
                    ? "bg-indigo-100 text-indigo-900 ring-1 ring-indigo-300 hover:bg-indigo-200"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                ],
                ["ATTENDED", `Đã thi (${attendedCounts.attended})`, "bg-emerald-600 text-white", "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"],
                ["NOT_ATTENDED", `Chưa thi (${attendedCounts.notAttended})`, "bg-amber-600 text-white", "bg-amber-50 text-amber-900 hover:bg-amber-100"],
              ] as const
            ).map(([key, label, activeCls, idleCls]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAttendedFilter(key)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  attendedFilter === key ? activeCls : idleCls
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Tìm theo tên học viên"
                placeholder="Tìm tên HV (có/không dấu), lớp, ngày..."
                className="w-64 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#0279b8] focus:outline-none focus:ring-2 focus:ring-sky-100"
              />
            </div>
            <select
              value={studentFilter}
              onChange={(e) => handleStudentDropdownChange(e.target.value)}
              aria-label="Chọn học viên"
              className="max-w-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">Chọn học viên: Tất cả ({uniqueStudents.length} HV)</option>
              {uniqueStudents.map((st) => (
                <option key={st.enrollmentId} value={String(st.enrollmentId)}>
                  {st.name} ({st.classCode})
                </option>
              ))}
            </select>
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as "ALL" | LoaiKyThi)}
              aria-label="Lọc loại kỳ thi"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="ALL">Tất cả kỳ thi</option>
              <option value="GRADUATION">Thi tốt nghiệp</option>
              <option value="LICENSING">Thi sát hạch</option>
            </select>
          </div>
        </div>
      </div>

      {/* Khung đánh dấu Đã thi & ghi kết quả của học viên đang chọn */}
      {selectedItem ? (
        <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50/50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-sm font-extrabold text-slate-900">
                  <User className="size-4 text-sky-700" />
                  {selectedItem.studentName}
                </span>
                {selectedItem.classCode ? (
                  <span className="rounded bg-white px-2 py-0.5 font-mono text-xs font-bold text-slate-700 ring-1 ring-slate-200">
                    {selectedItem.classCode}
                  </span>
                ) : null}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    selectedItem.kind === "LICENSING"
                      ? "bg-purple-100 text-purple-800"
                      : "bg-sky-100 text-sky-800"
                  }`}
                >
                  {tenLoaiKyThi[selectedItem.kind]}
                </span>
                {selectedItem.studentConfirmedAt && !selectedItem.result ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-900">
                    <ClipboardCheck className="size-3.5" />
                    HV báo thi xong · {formatShortConfirmedVn(selectedItem.studentConfirmedAt)}
                  </span>
                ) : selectedIsAttended ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    <ClipboardCheck className="size-3.5" />
                    Đã thi
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                    Chưa thi
                  </span>
                )}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <CalendarClock className="size-3.5 text-sky-700" />
                  Ngày thi: {day(selectedItem.examDate)}
                </span>
                {selectedItem.location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5 text-slate-400" />
                    {selectedItem.location}
                  </span>
                ) : null}
              </p>
            </div>

            {/* Bước 1: Đánh dấu Đã thi (khóa nếu chưa đủ 100% 4 điều kiện hoặc đã hoãn) */}
            <div className="flex items-center gap-2">
              {selectedIsRejected ? (
                <span className="rounded-full bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-800">
                  Đã hoãn · Dời khóa sau
                </span>
              ) : selectedIsIneligible ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-800">
                  <AlertTriangle className="size-3.5" />
                  Chưa đủ 100% 4 điều kiện
                </span>
              ) : !selectedIsAttended ? (
                <button
                  type="button"
                  disabled={markingAttended}
                  onClick={() => void handleToggleAttended(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
                >
                  <ClipboardCheck className="size-4" />
                  {markingAttended ? "Đang đánh dấu..." : "Bước 1: Đánh dấu thay HV"}
                </button>
              ) : !selectedItem.result ? (
                <button
                  type="button"
                  disabled={markingAttended}
                  onClick={() => void handleToggleAttended(false)}
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Bỏ đánh dấu đã thi
                </button>
              ) : null}
            </div>
          </div>

          {/* Chặn cứng nếu đã hoãn hoặc chưa đủ 100% 4 điều kiện */}
          {selectedIsRejected ? (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900">
              Hồ sơ này đã được <strong>hoãn thi &amp; dời qua khóa sau</strong> (không dự thi đợt {day(selectedItem.examDate)}).
            </div>
          ) : selectedIsIneligible ? (
            <div className="mt-3 space-y-3 rounded-xl border-2 border-rose-300 bg-rose-50/90 p-4 text-xs text-rose-950">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-700" />
                <div>
                  <p className="font-extrabold">
                    Không được dự thi ngày {day(selectedItem.examDate)} — Chưa hoàn thành 100% đủ 4 điều kiện
                  </p>
                  <p className="mt-1 font-medium text-rose-900">
                    Còn thiếu: <strong>{(selectedItem.missingLabels ?? []).join(" · ") || "Chưa đạt đủ 4 tiêu chí"}</strong>.
                    Học viên phải được dời qua khóa sau để hoàn thành đủ 100% trước khi dự thi.
                  </p>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block font-semibold text-slate-800">
                  Chọn khóa sau (tùy chọn — có thể ghép sau)
                  <select
                    value={deferClassId}
                    onChange={(e) => setDeferClassId(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-normal"
                  >
                    <option value="">— Chưa chọn khóa mới (đưa vào DS chờ dời) —</option>
                    {deferCourseOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block font-semibold text-slate-800">
                  Ghi chú lý do hoãn (tùy chọn)
                  <input
                    type="text"
                    maxLength={400}
                    value={deferNote}
                    onChange={(e) => setDeferNote(e.target.value)}
                    placeholder="VD: Chưa đủ giờ DAT ban đêm"
                    className="mt-1 block w-full rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-normal"
                  />
                </label>
              </div>
              <button
                type="button"
                disabled={deferring}
                onClick={() => void handleDeferIneligible()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-rose-800 disabled:opacity-50"
              >
                <CalendarClock className="size-4" />
                {deferring ? "Đang dời khóa sau..." : "Dời qua khóa sau & Báo học viên"}
              </button>
            </div>
          ) : !selectedIsAttended ? (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
              Học viên đang ở trạng thái <strong>Chưa thi</strong> (chờ học viên bấm <strong>&ldquo;Tôi đã thi xong&rdquo;</strong> đúng ngày thi, hoặc Admin bấm nút dự phòng <strong>Bước 1: Đánh dấu thay HV</strong> ở góc phải để mở khung ghi kết quả Đậu / Trượt).
            </div>
          ) : selectedIsLocked ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Lock className="size-4 text-slate-500" />
                <span className="font-bold text-slate-900">
                  Đã chốt kết quả: {selectedItem.result === "PASSED" ? "✓ ĐẬU" : "✕ TRƯỢT"}
                </span>
                {selectedItem.theoryResult || selectedItem.saHinhResult ? (
                  <span className="text-slate-600">
                    (Lý thuyết: {selectedItem.theoryResult === "PASSED" ? "Đạt" : selectedItem.theoryResult === "RETAKE" ? "Trượt" : "—"} ·{" "}
                    {selectedItem.kind === "GRADUATION" ? "Thực hành (Sa hình)" : "Thực hành"}:{" "}
                    {selectedItem.saHinhResult === "PASSED" ? "Đạt" : selectedItem.saHinhResult === "RETAKE" ? "Trượt" : "—"})
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditMode(true);
                  setEditReason("");
                }}
                className="cursor-pointer rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                Chỉnh sửa kết quả (cần lý do)
              </button>
            </div>
          ) : (
            <>
              {selectedItem.kind === "GRADUATION" ? (
                <div className="mt-3 space-y-3">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-sky-900">
                    Bước 2: Admin ghi kết quả Thi tốt nghiệp {editMode ? "(Chế độ đính chính)" : ""}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <p className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
                        <span>1. Phần Lý thuyết</span>
                        {carryTheory ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Bảo lưu: Đạt
                          </span>
                        ) : null}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={carryTheory}
                          onClick={() => setTheoryVal("PASSED")}
                          className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                            theoryVal === "PASSED"
                              ? "bg-emerald-600 text-white"
                              : "border border-slate-200 bg-slate-50 text-slate-700"
                          } ${carryTheory ? "cursor-not-allowed opacity-80" : "cursor-pointer"}`}
                        >
                          ✓ Đạt
                        </button>
                        <button
                          type="button"
                          disabled={carryTheory}
                          onClick={() => setTheoryVal("RETAKE")}
                          className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                            theoryVal === "RETAKE"
                              ? "bg-rose-600 text-white"
                              : "border border-slate-200 bg-slate-50 text-slate-700"
                          } ${carryTheory ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                        >
                          ✕ Trượt
                        </button>
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <p className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
                        <span>2. Phần Sa hình</span>
                        {carrySaHinh ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Bảo lưu: Đạt
                          </span>
                        ) : null}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={carrySaHinh}
                          onClick={() => setSaHinhVal("PASSED")}
                          className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                            saHinhVal === "PASSED"
                              ? "bg-emerald-600 text-white"
                              : "border border-slate-200 bg-slate-50 text-slate-700"
                          } ${carrySaHinh ? "cursor-not-allowed opacity-80" : "cursor-pointer"}`}
                        >
                          ✓ Đạt
                        </button>
                        <button
                          type="button"
                          disabled={carrySaHinh}
                          onClick={() => setSaHinhVal("RETAKE")}
                          className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                            saHinhVal === "RETAKE"
                              ? "bg-rose-600 text-white"
                              : "border border-slate-200 bg-slate-50 text-slate-700"
                          } ${carrySaHinh ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                        >
                          ✕ Trượt
                        </button>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                      gradPassNow
                        ? "bg-emerald-100/80 text-emerald-900"
                        : "bg-rose-100/80 text-rose-900"
                    }`}
                  >
                    {gradPassNow
                      ? "Kết luận tự động: ĐẬU Thi tốt nghiệp (đạt cả Lý thuyết & Sa hình) — hệ thống sẽ báo ĐẬU cho học viên và tự động xếp lịch Thi sát hạch tiếp theo bên dưới."
                      : "Kết luận tự động: TRƯỢT Thi tốt nghiệp (rớt ít nhất 1 trong 2 phần) — học viên sẽ bị đẩy vào mục Thi trượt & Dời khóa sau và nhận thông báo ngay (phần đã Đạt được bảo lưu, không học lại)."}
                  </div>

                  {gradPassNow ? (
                    <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50/70 p-3.5">
                      <p className="text-xs font-extrabold text-emerald-950">
                        Lịch Thi sát hạch cho khóa {selectedItem.classCode || `hạng ${selectedItem.licenseClassCode}`} (mặc định cách 14 ngày — Admin được chỉnh ngày)
                      </p>
                      <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                        <label className="block text-xs font-semibold text-slate-800">
                          Ngày Thi sát hạch *
                          <input
                            type="date"
                            required
                            min={addDaysYmd(selectedItem.examDate, 1)}
                            value={nextLicDate}
                            onChange={(e) => setNextLicDate(e.target.value)}
                            className="mt-1 block w-full rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                          />
                          <span
                            className={`mt-1 block text-[11px] font-bold ${
                              licGapDays < 14 ? "text-amber-700" : "text-emerald-700"
                            }`}
                          >
                            {licGapDays > 0
                              ? licGapDays === 14
                                ? "Đúng mặc định: cách Thi tốt nghiệp 14 ngày."
                                : licGapDays < 14
                                  ? `Lưu ý: chỉ cách Thi tốt nghiệp ${licGapDays} ngày (ngắn hơn chuẩn 14 ngày).`
                                  : `Cách Thi tốt nghiệp ${licGapDays} ngày.`
                              : "Ngày thi sát hạch phải sau ngày thi tốt nghiệp."}
                          </span>
                        </label>
                        <label className="block text-xs font-semibold text-slate-800">
                          Địa điểm Thi sát hạch
                          <input
                            type="text"
                            maxLength={300}
                            value={nextLicLocation}
                            onChange={(e) => setNextLicLocation(e.target.value)}
                            placeholder={DIA_DIEM_SAT_HACH_MAC_DINH}
                            className="mt-1 block w-full rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-normal text-slate-900"
                          />
                          <span className="mt-1 block text-[11px] text-slate-500">
                            {selectedItem.existingLicensingDate
                              ? `Khóa đang có lịch Sát hạch ngày ${selectedItem.existingLicensingDate.split("-").reverse().join("/")} — đổi ngày sẽ cập nhật cho cả khóa.`
                              : "Sẽ tạo mới kỳ Thi sát hạch cho cả khóa & tự xếp học viên này vào."}
                          </span>
                        </label>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-sky-900">
                    Bước 2: Admin ghi kết quả Thi sát hạch
                  </p>
                  {!selectedItem.hasPassedGraduation ? (
                    <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-800">
                      <Lock className="mt-0.5 size-4 shrink-0" />
                      <span>
                        Học viên này chưa đậu Thi tốt nghiệp (cần đạt cả Lý thuyết &amp; Thực hành) nên không thể dự Thi sát hạch — phải xếp thi lại Tốt nghiệp cùng khóa sau.
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-slate-200 bg-white p-3">
                          <p className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
                            <span>1. Phần Lý thuyết</span>
                            {carryTheory ? (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Bảo lưu: Đạt
                              </span>
                            ) : null}
                          </p>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              disabled={carryTheory}
                              onClick={() => setTheoryVal("PASSED")}
                              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                                theoryVal === "PASSED"
                                  ? "bg-emerald-600 text-white"
                                  : "border border-slate-200 bg-slate-50 text-slate-700"
                              } ${carryTheory ? "cursor-not-allowed opacity-85" : "cursor-pointer"}`}
                            >
                              ✓ Đạt
                            </button>
                            <button
                              type="button"
                              disabled={carryTheory}
                              onClick={() => setTheoryVal("RETAKE")}
                              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                                theoryVal === "RETAKE"
                                  ? "bg-rose-600 text-white"
                                  : "border border-slate-200 bg-slate-50 text-slate-700"
                              } ${carryTheory ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                            >
                              ✕ Trượt
                            </button>
                          </div>
                        </div>

                        <div className="rounded-lg border border-slate-200 bg-white p-3">
                          <p className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
                            <span>2. Phần Thực hành</span>
                            {carrySaHinh ? (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Bảo lưu: Đạt
                              </span>
                            ) : null}
                          </p>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              disabled={carrySaHinh}
                              onClick={() => setSaHinhVal("PASSED")}
                              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                                saHinhVal === "PASSED"
                                  ? "bg-emerald-600 text-white"
                                  : "border border-slate-200 bg-slate-50 text-slate-700"
                              } ${carrySaHinh ? "cursor-not-allowed opacity-85" : "cursor-pointer"}`}
                            >
                              ✓ Đạt
                            </button>
                            <button
                              type="button"
                              disabled={carrySaHinh}
                              onClick={() => setSaHinhVal("RETAKE")}
                              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold ${
                                saHinhVal === "RETAKE"
                                  ? "bg-rose-600 text-white"
                                  : "border border-slate-200 bg-slate-50 text-slate-700"
                              } ${carrySaHinh ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                            >
                              ✕ Trượt
                            </button>
                          </div>
                        </div>
                      </div>
                      <div
                        className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                          theoryVal === "PASSED" && saHinhVal === "PASSED"
                            ? "bg-emerald-100/80 text-emerald-900"
                            : "bg-rose-100/80 text-rose-900"
                        }`}
                      >
                        {theoryVal === "PASSED" && saHinhVal === "PASSED"
                          ? `Kết luận tự động: ĐẬU cả 2 phần Thi sát hạch (đậu cả 2 kỳ Tốt nghiệp & Sát hạch) — hệ thống sẽ báo cho học viên ĐÃ ĐƯỢC CẤP BẰNG lái xe ${selectedLicenseLabel}!`
                          : "Kết luận tự động: TRƯỢT Thi sát hạch (rớt ít nhất 1 trong 2 phần) — học viên sẽ bị đẩy vào mục Thi trượt & Dời khóa sau và nhận thông báo ngay (bảo lưu phần Đạt & Đậu Tốt nghiệp)."}
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Ghi chú / Mã biên bản trường liên kết (tùy chọn)
                  <input
                    type="text"
                    maxLength={400}
                    value={resultNote}
                    onChange={(e) => setResultNote(e.target.value)}
                    placeholder="VD: Biên bản số 14/BB-KM ngày 31/12/2026"
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-normal text-slate-900 focus:border-[#0279b8] focus:outline-none"
                  />
                </label>
                {editMode ? (
                  <label className="block text-xs font-semibold text-amber-900">
                    Lý do đính chính kết quả (bắt buộc) <span className="text-rose-600">*</span>
                    <input
                      type="text"
                      required
                      maxLength={400}
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      placeholder="VD: Trường gửi đính chính điểm phần Sa hình..."
                      className="mt-1 block w-full rounded-lg border border-amber-400 bg-amber-50/50 px-3 py-1.5 text-xs font-normal text-slate-900 focus:border-amber-600 focus:outline-none"
                    />
                  </label>
                ) : null}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={
                    pending ||
                    (selectedItem.kind === "LICENSING" && !selectedItem.hasPassedGraduation) ||
                    (editMode && editReason.trim().length < 5)
                  }
                  onClick={() => void handleConfirm()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-extrabold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="size-4" />
                  {pending
                    ? "Đang lưu & gửi kết quả..."
                    : editMode
                      ? "Lưu đính chính & Báo học viên"
                      : gradPassNow
                        ? "Xác nhận Đậu TN, xếp lịch Sát hạch & Báo HV"
                        : theoryVal === "RETAKE" || saHinhVal === "RETAKE"
                          ? "Xác nhận Trượt, đẩy DS dời khóa & Báo HV"
                          : selectedItem.kind === "LICENSING"
                            ? `Xác nhận Đậu SH, cấp bằng ${selectedLicenseLabel} & Báo HV`
                            : "Lưu kết quả & Báo học viên"}
                </button>
                {editMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditMode(false);
                      setEditReason("");
                    }}
                    className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Hủy sửa
                  </button>
                ) : null}
              </div>
            </>
          )}

          {feedback ? (
            <div
              role="status"
              className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                feedback.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <span>{feedback.text}</span>
              {feedback.actionHref && feedback.actionLabel ? (
                <Link
                  href={feedback.actionHref}
                  className="inline-flex shrink-0 items-center rounded-md bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0279b8] ring-1 ring-[#0279b8]/30 hover:bg-sky-50"
                >
                  {feedback.actionLabel}
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Lưới các ô vuông lịch thi của từng học viên */}
      {filtered.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((item) => {
            const isSelected = selectedId === item.registrationId;
            const isPassed = item.result === "PASSED";
            const isRetake = item.result === "RETAKE";
            const isAttended = item.attended || item.result !== null;
            return (
              <button
                key={item.registrationId}
                type="button"
                onClick={() => selectCard(item)}
                className={`flex aspect-square cursor-pointer flex-col justify-between rounded-xl border-2 p-3.5 text-left transition ${
                  isSelected
                    ? "border-[#0279b8] bg-sky-50/70 shadow-sm"
                    : isPassed
                      ? "border-emerald-200 bg-emerald-50/30 hover:border-emerald-400"
                      : isRetake
                        ? "border-rose-200 bg-rose-50/30 hover:border-rose-400"
                        : isAttended
                          ? "border-indigo-200 bg-indigo-50/30 hover:border-indigo-400"
                          : "border-slate-200 bg-white hover:border-sky-300"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.kind === "LICENSING"
                          ? "bg-purple-100 text-purple-800"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {item.kind === "LICENSING" ? "Sát hạch" : "Tốt nghiệp"}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-slate-600">
                      {day(item.examDate)}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-sm font-extrabold text-slate-900">
                    {item.studentName}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {item.classCode || `Hạng ${item.licenseClassCode}`}
                  </p>
                </div>

                <div className="space-y-1 border-t border-slate-100 pt-2">
                  {item.theoryResult || item.saHinhResult ? (
                    <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                      <span
                        className={
                          item.theoryResult === "PASSED"
                            ? "text-emerald-700"
                            : item.theoryResult === "RETAKE"
                              ? "text-rose-700"
                              : "text-slate-400"
                        }
                      >
                        LT: {item.theoryResult === "PASSED" ? "Đạt" : item.theoryResult === "RETAKE" ? "Trượt" : "—"}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={
                          item.saHinhResult === "PASSED"
                            ? "text-emerald-700"
                            : item.saHinhResult === "RETAKE"
                              ? "text-rose-700"
                              : "text-slate-400"
                        }
                      >
                        {item.kind === "GRADUATION" ? "SH" : "TH"}:{" "}
                        {item.saHinhResult === "PASSED" ? "Đạt" : item.saHinhResult === "RETAKE" ? "Trượt" : "—"}
                      </span>
                    </div>
                  ) : null}

                  {isPassed ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="size-3" />
                      Đã thi · Đậu
                    </span>
                  ) : isRetake ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                      <XCircle className="size-3" />
                      Đã thi · Trượt
                    </span>
                  ) : item.status === "REJECTED" ? (
                    <span className="inline-block rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      Đã dời khóa sau
                    </span>
                  ) : item.allMet === false ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                      <AlertTriangle className="size-3" />
                      Thiếu 4 ĐK
                    </span>
                  ) : isAttended ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                      <ClipboardCheck className="size-3" />
                      {item.studentConfirmedAt
                        ? `HV đã báo thi · ${formatShortConfirmedVn(item.studentConfirmedAt)}`
                        : "Đã thi · Chờ ghi KQ"}
                    </span>
                  ) : (
                    <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                      Chưa thi
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500">
          Không có học viên nào khớp bộ lọc hiện tại.
        </p>
      )}
    </section>
  );
}
