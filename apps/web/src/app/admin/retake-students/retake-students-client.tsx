"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRightLeft, Search, X } from "lucide-react";

export type RetakeCategory = "INELIGIBLE" | "GRADUATION" | "LICENSING";
export type RetakePartFilter = "THEORY" | "PRACTICE" | "BOTH" | "MISSING_4";

export type RetakeCourseOption = {
  id: number;
  code: string;
  name: string;
  licenseClassCode: "B" | "C1";
  transmission: "AUTO" | "MANUAL";
  startDate: string;
  endDate: string;
  status: string;
};

export type RetakeStudentRow = {
  enrollmentId: number;
  studentName: string;
  email: string;
  phone: string;
  originalClassId: number | null;
  originalClassCode: string;
  licenseClassCode: "B" | "C1";
  transmission: "AUTO" | "MANUAL";
  category: RetakeCategory;
  failedPart: RetakePartFilter;
  failedPartLabel: string;
  carriedPartLabel: string | null;
  missingLabels: string[];
  examDate: string;
  nextExamDate: string | null;
  retakeClassId: number | null;
  retakeClassCode: string | null;
  pendingDeferRegId: number | null;
};

function boDau(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function fmtVn(ymd: string | null | undefined): string {
  if (!ymd) return "—";
  const [y, m, d] = ymd.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : ymd;
}

const COMBO_LABEL = (cls: "B" | "C1", tx: "AUTO" | "MANUAL") =>
  cls === "C1" ? "Hạng C1 (Số sàn)" : tx === "AUTO" ? "Hạng B (Tự động)" : "Hạng B (Số sàn)";

const COURSE_STATUS_VI: Record<string, string> = {
  OPEN: "Đang mở tuyển sinh",
  UPCOMING: "Sắp mở",
  IN_PROGRESS: "Đang học hiện tại",
};

const CATEGORY_META: Record<RetakeCategory, { label: string; cls: string }> = {
  INELIGIBLE: { label: "Chưa đủ 4 điều kiện", cls: "bg-rose-100 text-rose-800" },
  GRADUATION: { label: "Trượt Thi tốt nghiệp", cls: "bg-amber-100 text-amber-900" },
  LICENSING: { label: "Trượt Thi sát hạch", cls: "bg-purple-100 text-purple-800" },
};

type FilterState = {
  q: string;
  combo: "ALL" | "B-AUTO" | "B-MANUAL" | "C1-MANUAL";
  category: "ALL" | RetakeCategory;
  part: "ALL" | RetakePartFilter;
  moveState: "ALL" | "UNASSIGNED" | "ASSIGNED";
};

const EMPTY_FILTER: FilterState = {
  q: "",
  combo: "ALL",
  category: "ALL",
  part: "ALL",
  moveState: "ALL",
};

export function DanhSachThiTruotClient({
  rows,
  targetCourses,
}: {
  rows: RetakeStudentRow[];
  targetCourses: RetakeCourseOption[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<FilterState>(EMPTY_FILTER);
  const [applied, setApplied] = useState<FilterState>(EMPTY_FILTER);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Modal chuyển vào khóa mới
  const [movingRows, setMovingRows] = useState<RetakeStudentRow[]>([]);
  const [targetClassId, setTargetClassId] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const counts = useMemo(() => {
    let ineligible = 0;
    let grad = 0;
    let lic = 0;
    let unassigned = 0;
    for (const r of rows) {
      if (r.category === "INELIGIBLE") ineligible += 1;
      else if (r.category === "GRADUATION") grad += 1;
      else lic += 1;
      if (!r.retakeClassId) unassigned += 1;
    }
    return { total: rows.length, ineligible, grad, lic, unassigned };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = boDau(applied.q.trim());
    return rows.filter((r) => {
      if (applied.combo !== "ALL" && `${r.licenseClassCode}-${r.transmission}` !== applied.combo) return false;
      if (applied.category !== "ALL" && r.category !== applied.category) return false;
      if (applied.part !== "ALL" && r.failedPart !== applied.part) return false;
      if (applied.moveState === "UNASSIGNED" && r.retakeClassId !== null) return false;
      if (applied.moveState === "ASSIGNED" && r.retakeClassId === null) return false;
      if (!q) return true;
      return (
        boDau(r.studentName).includes(q) ||
        boDau(r.email).includes(q) ||
        boDau(r.phone).includes(q) ||
        boDau(r.originalClassCode).includes(q)
      );
    });
  }, [rows, applied]);

  const selectedRows = useMemo(
    () => rows.filter((r) => selectedIds.includes(r.enrollmentId)),
    [rows, selectedIds],
  );

  const compatibleCoursesForMove = useMemo(() => {
    if (movingRows.length === 0) return [];
    const lic = movingRows[0].licenseClassCode;
    const tx = movingRows[0].transmission;
    const origSet = new Set(movingRows.map((r) => r.originalClassId).filter((v): v is number => v !== null));
    return targetCourses.filter(
      (c) => c.licenseClassCode === lic && c.transmission === tx && !origSet.has(c.id),
    );
  }, [movingRows, targetCourses]);

  const incompatibleCoursesForMove = useMemo(() => {
    if (movingRows.length === 0) return [];
    const lic = movingRows[0].licenseClassCode;
    const tx = movingRows[0].transmission;
    const origSet = new Set(movingRows.map((r) => r.originalClassId).filter((v): v is number => v !== null));
    return targetCourses.filter(
      (c) => (c.licenseClassCode !== lic || c.transmission !== tx) && !origSet.has(c.id),
    );
  }, [movingRows, targetCourses]);

  const selectedTargetCourse = useMemo(
    () => targetCourses.find((c) => String(c.id) === targetClassId) ?? null,
    [targetCourses, targetClassId],
  );
  const targetRankMismatch = useMemo(() => {
    if (!selectedTargetCourse || movingRows.length === 0) return false;
    return (
      selectedTargetCourse.licenseClassCode !== movingRows[0].licenseClassCode ||
      selectedTargetCourse.transmission !== movingRows[0].transmission
    );
  }, [selectedTargetCourse, movingRows]);

  function applySearch(e?: React.FormEvent) {
    e?.preventDefault();
    setApplied(draft);
    setSelectedIds([]);
  }

  function resetFilters() {
    setDraft(EMPTY_FILTER);
    setApplied(EMPTY_FILTER);
    setSelectedIds([]);
  }

  function openMove(targetRows: RetakeStudentRow[]) {
    if (targetRows.length === 0) return;
    const firstCombo = `${targetRows[0].licenseClassCode}-${targetRows[0].transmission}`;
    const mixed = targetRows.some((r) => `${r.licenseClassCode}-${r.transmission}` !== firstCombo);
    if (mixed) {
      setFeedback({
        type: "err",
        text: "Vui lòng chỉ chọn các học viên cùng hạng bằng và cùng hộp số khi chuyển hàng loạt vào một khóa mới.",
      });
      return;
    }
    const lic = targetRows[0].licenseClassCode;
    const tx = targetRows[0].transmission;
    const origSet = new Set(targetRows.map((r) => r.originalClassId).filter((v): v is number => v !== null));
    const compat = targetCourses.filter((c) => c.licenseClassCode === lic && c.transmission === tx && !origSet.has(c.id));
    setMovingRows(targetRows);
    setTargetClassId(compat[0] ? String(compat[0].id) : "");
    setFeedback(null);
  }

  async function confirmMove() {
    if (movingRows.length === 0 || !targetClassId) return;
    setBusy(true);
    setFeedback(null);
    const deferRegistrationIds = movingRows
      .filter((r) => r.pendingDeferRegId !== null)
      .map((r) => r.pendingDeferRegId as number);
    const enrollmentIds = movingRows
      .filter((r) => r.pendingDeferRegId === null)
      .map((r) => r.enrollmentId);
    try {
      const res = await fetch("/api/admin/courses/add-retake-students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          classId: Number(targetClassId),
          enrollmentIds,
          deferRegistrationIds,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({ type: "err", text: data?.message ?? "Không thể chuyển học viên vào khóa mới." });
      } else {
        const courseCode = data?.courseCode ?? "mới";
        const skippedReasons = Array.isArray(data?.skipped)
          ? (data.skipped as { reason?: string }[]).map((s) => s.reason).filter(Boolean)
          : [];
        const errNotes = [
          ...skippedReasons,
          ...(Array.isArray(data?.errors) ? (data.errors as string[]) : []),
        ];
        const errSuffix = errNotes.length > 0 ? ` · Bị từ chối: ${errNotes.join("; ")}` : "";
        setFeedback({
          type: errNotes.length > 0 && (data?.assignedCount ?? 0) === 0 ? "err" : "ok",
          text: `Đã chuyển ${data?.assignedCount ?? 0} học viên vào khóa ${courseCode}${
            (data?.scheduledCount ?? 0) > 0
              ? ` (tự xếp ${data.scheduledCount} lượt vào kỳ thi đã mở của khóa, bảo lưu phần đã Đạt).`
              : " (sẽ tự xếp vào kỳ thi khi khóa mở lịch & bảo lưu phần đã Đạt)."
          }${errSuffix}`,
        });
        setMovingRows([]);
        setSelectedIds([]);
        router.refresh();
      }
    } catch {
      setFeedback({ type: "err", text: "Lỗi kết nối máy chủ." });
    } finally {
      setBusy(false);
    }
  }

  function toggleOne(id: number) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Danh sách học viên thi trượt &amp; dời khóa sau
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Gồm 3 nhóm: <strong>chưa đủ 1 trong 4 điều kiện</strong>, <strong>trượt Thi tốt nghiệp</strong> (Lý thuyết hoặc Thực hành), và <strong>trượt Thi sát hạch</strong> (Lý thuyết hoặc Thực hành). Thi trượt phần nào sẽ <strong>bảo lưu phần Đạt và chỉ thi lại phần đó</strong> ở khóa mới.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/courses"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Quản lý khóa học
          </Link>
          <Link
            href="/admin/exam-sessions"
            className="rounded-lg bg-[#0279b8] px-3.5 py-2 text-xs font-bold text-white hover:opacity-95"
          >
            Quản lý kỳ thi
          </Link>
        </div>
      </div>

      {/* Thẻ thống kê */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "Tổng danh sách", val: counts.total, cls: "bg-white border-slate-200 text-slate-900" },
          { label: "Chưa đủ 4 điều kiện", val: counts.ineligible, cls: "bg-rose-50 border-rose-200 text-rose-900" },
          { label: "Trượt Tốt nghiệp", val: counts.grad, cls: "bg-amber-50 border-amber-200 text-amber-950" },
          { label: "Trượt Sát hạch", val: counts.lic, cls: "bg-purple-50 border-purple-200 text-purple-950" },
          { label: "Chưa chuyển khóa", val: counts.unassigned, cls: "bg-sky-50 border-sky-200 text-sky-950" },
        ].map((c) => (
          <div key={c.label} className={`rounded-xl border p-3.5 shadow-2xs ${c.cls}`}>
            <p className="text-[11px] font-bold opacity-80">{c.label}</p>
            <p className="mt-1 text-2xl font-extrabold">{c.val}</p>
          </div>
        ))}
      </div>

      {/* Thanh bộ lọc + nút Tìm kiếm */}
      <form
        onSubmit={applySearch}
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="block text-xs font-bold text-slate-700 lg:col-span-2">
            Học viên (tên, email, SĐT, mã khóa gốc)
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={draft.q}
                onChange={(e) => setDraft((d) => ({ ...d, q: e.target.value }))}
                placeholder="VD: Nguyen Van A, hv.test..."
                className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-sm font-normal focus:border-[#0279b8] focus:outline-none"
              />
            </div>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Học hạng nào
            <select
              value={draft.combo}
              onChange={(e) => setDraft((d) => ({ ...d, combo: e.target.value as FilterState["combo"] }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal"
            >
              <option value="ALL">Tất cả hạng</option>
              <option value="B-AUTO">Hạng B (Tự động)</option>
              <option value="B-MANUAL">Hạng B (Số sàn)</option>
              <option value="C1-MANUAL">Hạng C1 (Số sàn)</option>
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Rớt / dời kỳ thi nào
            <select
              value={draft.category}
              onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value as FilterState["category"] }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal"
            >
              <option value="ALL">Tất cả</option>
              <option value="INELIGIBLE">Chưa đủ 4 điều kiện</option>
              <option value="GRADUATION">Thi tốt nghiệp</option>
              <option value="LICENSING">Thi sát hạch</option>
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Phần nào
            <select
              value={draft.part}
              onChange={(e) => setDraft((d) => ({ ...d, part: e.target.value as FilterState["part"] }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal"
            >
              <option value="ALL">Tất cả phần</option>
              <option value="THEORY">Lý thuyết</option>
              <option value="PRACTICE">Thực hành / Sa hình</option>
              <option value="BOTH">Cả 2 phần</option>
              <option value="MISSING_4">Thiếu 4 điều kiện</option>
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Trạng thái khóa mới
            <select
              value={draft.moveState}
              onChange={(e) => setDraft((d) => ({ ...d, moveState: e.target.value as FilterState["moveState"] }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-normal"
            >
              <option value="ALL">Tất cả</option>
              <option value="UNASSIGNED">Chưa chuyển khóa</option>
              <option value="ASSIGNED">Đã chuyển khóa mới</option>
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-extrabold text-white hover:opacity-95"
            >
              <Search className="size-3.5" />
              Tìm kiếm
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Xóa lọc
            </button>
            <span className="text-xs font-semibold text-slate-500">
              Hiển thị {filtered.length} / {rows.length} học viên
            </span>
          </div>

          {selectedRows.length > 0 ? (
            <button
              type="button"
              onClick={() => openMove(selectedRows)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700"
            >
              <ArrowRightLeft className="size-3.5" />
              Chuyển {selectedRows.length} học viên vào khóa mới
            </button>
          ) : null}
        </div>
      </form>

      {feedback ? (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* Panel chuyển vào khóa mới */}
      {movingRows.length > 0 ? (
        <section className="rounded-xl border-2 border-amber-500 bg-amber-50/80 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-amber-200 pb-2">
            <h2 className="text-base font-extrabold text-amber-950">
              Chuyển {movingRows.length} học viên vào khóa mới mở / đang học (
              {COMBO_LABEL(movingRows[0].licenseClassCode, movingRows[0].transmission)})
            </h2>
            <button
              type="button"
              onClick={() => setMovingRows([])}
              className="cursor-pointer rounded p-1 text-slate-500 hover:bg-white"
            >
              <X className="size-4" />
            </button>
          </div>
          <p className="mt-2 text-xs text-amber-900">
            Học viên:{" "}
            <strong>{movingRows.map((r) => r.studentName).join(", ")}</strong>. Hồ sơ khóa gốc được giữ nguyên; học viên thi trượt sẽ được <strong>bảo lưu phần đã Đạt và chỉ thi lại phần rớt</strong> (không học lại); học viên thiếu 4 ĐK cần hoàn thành đủ 100% trước ngày thi khóa mới.
          </p>
          {compatibleCoursesForMove.length > 0 || incompatibleCoursesForMove.length > 0 ? (
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap items-end gap-3">
                <label className="block flex-1 text-xs font-bold text-slate-800">
                  Chọn khóa mới mở / đang học hiện tại (bắt buộc trùng hạng &amp; hộp số)
                  <select
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(e.target.value)}
                    className={`mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm font-normal ${
                      targetRankMismatch ? "border-rose-500 ring-1 ring-rose-300" : "border-amber-300"
                    }`}
                  >
                    {compatibleCoursesForMove.length > 0 ? (
                      <optgroup label="Đúng hạng & hộp số (hợp lệ)">
                        {compatibleCoursesForMove.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.name} ({COURSE_STATUS_VI[c.status] ?? c.status} · KG {fmtVn(c.startDate)})
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    {incompatibleCoursesForMove.length > 0 ? (
                      <optgroup label="Khác hạng / hộp số (không hợp lệ — sẽ bị chặn)">
                        {incompatibleCoursesForMove.map((c) => (
                          <option key={c.id} value={c.id}>
                            [Sai hạng] {c.code} — {c.name} ({COMBO_LABEL(c.licenseClassCode, c.transmission)})
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={busy || !targetClassId}
                  onClick={confirmMove}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  <ArrowRightLeft className="size-3.5" />
                  {busy ? "Đang chuyển..." : "Xác nhận chuyển vào khóa mới"}
                </button>
              </div>
              {targetRankMismatch && selectedTargetCourse ? (
                <p className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  Sai hạng khóa học: Học viên thuộc hạng{" "}
                  {COMBO_LABEL(movingRows[0].licenseClassCode, movingRows[0].transmission)}, còn khóa{" "}
                  <strong>{selectedTargetCourse.code}</strong> là hạng{" "}
                  {COMBO_LABEL(selectedTargetCourse.licenseClassCode, selectedTargetCourse.transmission)}. Khóa sau bắt
                  buộc phải trùng hạng bằng và hộp số với khóa trước (hệ thống sẽ chặn nếu bấm xác nhận).
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-white px-3.5 py-2.5 text-xs text-slate-700">
              <span>Chưa có khóa mới mở / đang học phù hợp hạng &amp; hộp số này.</span>
              <Link href="/admin/courses" className="rounded-lg bg-[#0279b8] px-3 py-1.5 font-bold text-white">
                Mở khóa mới →
              </Link>
            </div>
          )}
        </section>
      ) : null}

      {/* Bảng danh sách */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead>
            <tr className="border-b-2 border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <th className="w-10 p-3">
                <span className="sr-only">Chọn</span>
              </th>
              <th className="p-3">Học viên</th>
              <th className="p-3">Hạng &amp; Khóa gốc</th>
              <th className="p-3">Diện / Kỳ thi</th>
              <th className="p-3">Phần rớt / ĐK thiếu</th>
              <th className="p-3">Bảo lưu</th>
              <th className="p-3">Khóa mới / Lịch thi</th>
              <th className="p-3">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((r) => {
              const catMeta = CATEGORY_META[r.category];
              const checked = selectedIds.includes(r.enrollmentId);
              return (
                <tr key={r.enrollmentId} className="align-top hover:bg-slate-50/70">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOne(r.enrollmentId)}
                      aria-label={`Chọn ${r.studentName}`}
                      className="mt-1"
                    />
                  </td>
                  <td className="p-3">
                    <p className="font-bold text-slate-900">{r.studentName}</p>
                    <p className="text-xs text-slate-500">{r.email}</p>
                    {r.phone ? <p className="text-xs text-slate-400">{r.phone}</p> : null}
                  </td>
                  <td className="p-3 text-xs">
                    <p className="font-bold text-slate-800">{COMBO_LABEL(r.licenseClassCode, r.transmission)}</p>
                    <p className="mt-0.5 font-mono text-slate-500">{r.originalClassCode || "Chưa gắn khóa"}</p>
                  </td>
                  <td className="p-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${catMeta.cls}`}>
                      {catMeta.label}
                    </span>
                    {r.examDate ? <p className="mt-1 text-[11px] text-slate-500">Ngày thi: {fmtVn(r.examDate)}</p> : null}
                    {r.pendingDeferRegId ? (
                      <p className="mt-0.5 text-[10px] font-bold text-rose-700">Chưa bấm dời ở kỳ thi</p>
                    ) : null}
                  </td>
                  <td className="p-3 text-xs font-semibold text-rose-800">
                    {r.failedPartLabel}
                  </td>
                  <td className="p-3 text-xs font-bold text-emerald-700">
                    {r.carriedPartLabel ? `Đạt: ${r.carriedPartLabel}` : r.category === "LICENSING" ? "Đậu Tốt nghiệp" : "—"}
                  </td>
                  <td className="p-3 text-xs">
                    {r.retakeClassCode ? (
                      <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                        Khóa {r.retakeClassCode}
                      </span>
                    ) : (
                      <span className="text-slate-400">Chưa chuyển khóa</span>
                    )}
                    {r.nextExamDate ? (
                      <p className="mt-1 text-[11px] font-semibold text-sky-800">Lịch thi: {fmtVn(r.nextExamDate)}</p>
                    ) : null}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => openMove([r])}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                    >
                      <ArrowRightLeft className="size-3.5" />
                      {r.retakeClassId ? "Đổi khóa mới" : "Chuyển vào khóa mới"}
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-sm text-slate-500">
                  Không có học viên nào khớp bộ lọc hiện tại.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
