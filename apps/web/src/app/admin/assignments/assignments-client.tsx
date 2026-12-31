"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { dateTime } from "@/lib/exam";

export type CourseOption = {
  id: number;
  code: string;
  name: string;
  licenseClassCode: string;
  transmission: string;
  status: string;
  maxSlots: number;
  teacherId?: number | null;
  intakeId?: number | null;
  startDate?: string;
};

export type TeacherOption = {
  id: number;
  name: string;
  email: string;
  isActive: boolean;
  note?: string | null;
  licenseClassCode?: "B" | "C1" | null;
  transmission?: "AUTO" | "MANUAL" | null;
};

export type AssignmentRecord = {
  id: number;
  startedAt: string;
  endedAt: string | null;
  reason: string | null;
  teacher: { id: number; name: string };
  assignedBy: string | null;
};

export type EnrollmentAssignRow = {
  id: number;
  status: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  classId: number | null;
  classCode: string | null;
  className: string | null;
  assignments: AssignmentRecord[];
};

export function PhanCongClient({
  courses,
  teachers,
  enrollments,
  initialClassId,
}: {
  courses: CourseOption[];
  teachers: TeacherOption[];
  enrollments: EnrollmentAssignRow[];
  initialClassId?: string;
}) {
  const activeTeachers = useMemo(() => teachers.filter((t) => t.isActive), [teachers]);

  const courseCounts = useMemo(() => {
    const map = new Map<number, { total: number; unassigned: number }>();
    for (const e of enrollments) {
      if (!e.classId) continue;
      const cur = map.get(e.classId) ?? { total: 0, unassigned: 0 };
      cur.total += 1;
      if (!e.assignments.some((a) => !a.endedAt)) cur.unassigned += 1;
      map.set(e.classId, cur);
    }
    return map;
  }, [enrollments]);

  // Mặc định chọn khóa được truyền vào hoặc khóa đầu tiên có học viên
  const defaultClassId = useMemo(() => {
    if (initialClassId && courses.some((c) => String(c.id) === initialClassId)) return initialClassId;
    const firstWithStudents = courses.find((c) => (courseCounts.get(c.id)?.total ?? 0) > 0);
    if (firstWithStudents) return String(firstWithStudents.id);
    return courses[0] ? String(courses[0].id) : "ALL";
  }, [courses, courseCounts, initialClassId]);

  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>(defaultClassId);
  const [selectedTeacherId, setSelectedTeacherId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [finalizeOnImport, setFinalizeOnImport] = useState(true);
  const [uploadResult, setUploadResult] = useState<{
    total: number;
    assigned: { row: number; enrollmentId: number; studentName: string; teacherName: string }[];
    skipped: { row: number; student: string; reason: string }[];
    errors: { row: number; student: string; reason: string }[];
    finalized?: boolean;
    courseCode?: string | null;
    provisionedAccounts?: {
      created: { enrollmentId: number; name: string; email: string }[];
      activated: { enrollmentId: number; name: string; email: string }[];
      alreadyActive: number;
      errors: { enrollmentId: number; name: string; email: string; reason: string }[];
      defaultPassword: string;
    } | null;
  } | null>(null);

  const classEnrollments = useMemo(() => {
    if (selectedClassId === "ALL") return enrollments;
    if (selectedClassId === "NONE") return enrollments.filter((e) => e.classId === null);
    const cid = Number(selectedClassId);
    return enrollments.filter((e) => e.classId === cid);
  }, [enrollments, selectedClassId]);

  const studentsByTeacherInScope = useMemo(() => {
    const map = new Map<number, EnrollmentAssignRow[]>();
    for (const t of activeTeachers) map.set(t.id, []);
    for (const e of classEnrollments) {
      const cur = e.assignments.find((a) => !a.endedAt);
      if (cur) {
        const list = map.get(cur.teacher.id) ?? [];
        list.push(e);
        map.set(cur.teacher.id, list);
      }
    }
    return map;
  }, [activeTeachers, classEnrollments]);

  const assignedInScope = useMemo(
    () => classEnrollments.filter((e) => e.assignments.some((a) => !a.endedAt)),
    [classEnrollments],
  );

  const filteredRows = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return assignedInScope.filter((e) => {
      const current = e.assignments.find((a) => !a.endedAt);
      if (selectedTeacherId !== null && current?.teacher.id !== selectedTeacherId) return false;
      if (!q) return true;
      const currentName = current?.teacher.name ?? "";
      return (
        e.studentName.toLowerCase().includes(q) ||
        e.studentEmail.toLowerCase().includes(q) ||
        e.studentPhone.includes(q) ||
        (e.classCode ?? "").toLowerCase().includes(q) ||
        currentName.toLowerCase().includes(q)
      );
    });
  }, [assignedInScope, deferredSearch, selectedTeacherId]);

  const selectedTeacherObj = useMemo(
    () => (selectedTeacherId !== null ? activeTeachers.find((t) => t.id === selectedTeacherId) ?? null : null),
    [activeTeachers, selectedTeacherId],
  );

  const selectedCourseObj = useMemo(
    () => courses.find((c) => String(c.id) === selectedClassId) ?? null,
    [courses, selectedClassId],
  );

  const courseLeadTeacher = useMemo(
    () =>
      selectedCourseObj?.teacherId
        ? activeTeachers.find((t) => t.id === selectedCourseObj.teacherId) ?? null
        : null,
    [selectedCourseObj, activeTeachers],
  );

  const orderedTeachers = useMemo(() => {
    if (!selectedCourseObj) return activeTeachers;
    return [...activeTeachers].sort((a, b) => {
      const aLead = a.id === selectedCourseObj.teacherId ? 0 : 1;
      const bLead = b.id === selectedCourseObj.teacherId ? 0 : 1;
      if (aLead !== bLead) return aLead - bLead;
      return a.id - b.id;
    });
  }, [activeTeachers, selectedCourseObj]);

  async function handleAssignCourseTeacher() {
    if (!selectedCourseObj || !courseLeadTeacher) return;
    setBulkBusy(true);
    setBulkFeedback(null);
    try {
      const res = await fetch("/api/admin/assignments/assign-course-teacher", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ classId: selectedCourseObj.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setBulkFeedback({ type: "err", text: data?.message ?? "Không thể phân công theo giáo viên phụ trách khóa." });
      } else {
        setBulkFeedback({
          type: "ok",
          text:
            (data?.assignedCount ?? 0) > 0
              ? `Đã phân công ${data.assignedCount} học viên chưa PC của khóa ${data.courseCode} cho GV phụ trách ${data.teacherName}.`
              : data?.message ?? "Không còn học viên nào chưa phân công trong khóa.",
        });
        router.refresh();
      }
    } catch {
      setBulkFeedback({ type: "err", text: "Lỗi kết nối máy chủ." });
    } finally {
      setBulkBusy(false);
    }
  }

  const templateUrl = `/api/admin/assignments/template?classId=${encodeURIComponent(selectedClassId)}`;

  async function handleImportExcel(e: React.FormEvent) {
    e.preventDefault();
    setUploadError("");
    setUploadResult(null);
    if (!selectedFile) {
      setUploadError("Vui lòng chọn file Excel (.xlsx hoặc .csv) trước khi tải lên.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      if (/^\d+$/.test(selectedClassId)) {
        fd.append("classId", selectedClassId);
        fd.append("finalizeCourse", finalizeOnImport ? "true" : "false");
      }
      const res = await fetch("/api/admin/assignments/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setUploadError(data?.message ?? "Nhập file Excel phân công thất bại.");
      } else {
        setUploadResult(data);
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        router.refresh();
      }
    } catch {
      setUploadError("Không thể kết nối máy chủ khi nhập file Excel.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Phân công giáo viên</h1>
          <p className="mt-1 text-sm text-slate-600">
            Quy tắc: <strong>Mỗi đợt tuyển sinh</strong> có nhiều khóa · <strong>Mỗi khóa (1–10 HV) chỉ có 1 giáo viên phụ trách duy nhất</strong> (dạy được B số sàn, B tự động &amp; C1). Muốn đổi GV của cả khóa, cập nhật tại{" "}
            <a href="/admin/courses" className="font-semibold text-sky-700 underline">
              Quản lý khóa học
            </a>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm font-semibold text-slate-700" htmlFor="assign-course-select">
            Chọn khóa:
          </label>
          <select
            id="assign-course-select"
            value={selectedClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setSelectedTeacherId(null);
              setBulkFeedback(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800"
          >
            {courses.map((c) => {
              const cnt = courseCounts.get(c.id) ?? { total: 0, unassigned: 0 };
              return (
                <option key={c.id} value={String(c.id)}>
                  {c.code} — {c.name} ({cnt.total} HV{cnt.unassigned ? `, ${cnt.unassigned} chưa PC` : ""})
                </option>
              );
            })}
            <option value="ALL">Tất cả học viên ({enrollments.length} HV)</option>
            <option value="NONE">Chưa xếp khóa ({enrollments.filter((e) => e.classId === null).length} HV)</option>
          </select>
        </div>
      </div>

      {/* Tổng quan phân bổ hiện tại của khóa: giáo viên nào phụ trách học viên nào & số lượng */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              Phân công theo giáo viên {selectedCourseObj ? `— khóa ${selectedCourseObj.code}` : "— phạm vi đang lọc"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Hiển thị từng giáo viên, số lượng và danh sách học viên phụ trách. Bấm vào thẻ giáo viên để lọc bảng chi tiết bên dưới.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600">
            Tổng: {classEnrollments.length}
            {selectedCourseObj ? ` / ${selectedCourseObj.maxSlots}` : ""} HV · Đã phân công:{" "}
            <strong className="text-emerald-700">{assignedInScope.length}</strong> · Chưa phân công:{" "}
            <strong className={classEnrollments.length - assignedInScope.length > 0 ? "text-amber-700" : "text-slate-600"}>
              {classEnrollments.length - assignedInScope.length}
            </strong>
          </span>
        </div>

        {selectedCourseObj ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs">
            <div className="space-y-0.5 text-slate-700">
              <p>
                <strong>Đợt tuyển sinh:</strong>{" "}
                {selectedCourseObj.startDate
                  ? `Đợt tuyển sinh tháng ${Number(selectedCourseObj.startDate.slice(5, 7))} năm ${selectedCourseObj.startDate.slice(0, 4)}`
                  : "—"}{" "}
                · <strong>Hạng:</strong>{" "}
                {selectedCourseObj.licenseClassCode === "C1"
                  ? "C1 (Số sàn)"
                  : selectedCourseObj.transmission === "AUTO"
                    ? "B (Tự động)"
                    : "B (Số sàn)"}{" "}
                · <strong>Chỉ tiêu khóa:</strong> {classEnrollments.length}/{selectedCourseObj.maxSlots} HV
              </p>
              <p>
                <strong>GV phụ trách duy nhất của khóa:</strong>{" "}
                {courseLeadTeacher ? (
                  <span className="font-bold text-sky-900">{courseLeadTeacher.name}</span>
                ) : (
                  <span className="italic text-amber-700">Chưa gắn giáo viên phụ trách ở trang Quản lý khóa học</span>
                )}
              </p>
            </div>
            {courseLeadTeacher && classEnrollments.length - assignedInScope.length > 0 ? (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleAssignCourseTeacher}
                className="cursor-pointer rounded-lg bg-[#0279b8] px-3.5 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
              >
                {bulkBusy
                  ? "Đang phân công..."
                  : `Gán nhanh ${classEnrollments.length - assignedInScope.length} HV chưa PC cho ${courseLeadTeacher.name}`}
              </button>
            ) : null}
          </div>
        ) : null}

        {bulkFeedback ? (
          <div
            role="status"
            className={`mt-2.5 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
              bulkFeedback.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {bulkFeedback.text}
          </div>
        ) : null}

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orderedTeachers.map((t) => {
            const list = studentsByTeacherInScope.get(t.id) ?? [];
            const isSelected = selectedTeacherId === t.id;
            const isLead = selectedCourseObj?.teacherId === t.id;
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedTeacherId((prev) => (prev === t.id ? null : t.id))}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    setSelectedTeacherId((prev) => (prev === t.id ? null : t.id));
                  }
                }}
                className={`cursor-pointer rounded-lg border p-3 transition ${
                  isSelected
                    ? "border-sky-600 bg-sky-50/70 ring-2 ring-sky-200"
                    : isLead
                      ? "border-sky-300 bg-sky-50/40 hover:border-sky-500"
                      : "border-slate-200 bg-slate-50/70 hover:border-sky-300 hover:bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-900">{t.name}</div>
                    <div className="truncate text-xs text-slate-500">{t.email}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {isLead ? (
                        <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                          GV phụ trách khóa
                        </span>
                      ) : null}
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        B số sàn · B tự động · C1
                      </span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      list.length > 0
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200/80 text-slate-600"
                    }`}
                  >
                    {list.length} học viên
                  </span>
                </div>
                {list.length > 0 ? (
                  <ul className="mt-2.5 max-h-40 space-y-1 overflow-y-auto border-t border-slate-200/80 pt-2 text-xs text-slate-700">
                    {list.map((hv, idx) => (
                      <li key={hv.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          <span className="font-semibold text-slate-400">{idx + 1}.</span>{" "}
                          <span className="font-medium text-slate-800">{hv.studentName}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-slate-400">
                          #{hv.id}
                          {selectedClassId === "ALL" && hv.classCode ? ` · ${hv.classCode}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="mt-2 border-t border-slate-200/60 pt-2 text-xs italic text-slate-400">
                    Chưa có học viên nào được phân công
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Nhập phân công giáo viên từ 1 file Excel duy nhất */}
      <section className="rounded-xl border border-sky-200 bg-sky-50/50 p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Phân công giáo viên bằng file Excel
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Bước 1: Tải file mẫu Excel đã điền sẵn danh sách học viên của khóa đang chọn và danh sách giáo viên đang hoạt động.
              Bước 2: Điền email hoặc họ tên giáo viên phụ trách rồi tải lên 1 file duy nhất để lưu phân công.
            </p>
          </div>
          <a
            href={templateUrl}
            download
            className="inline-flex items-center gap-2 rounded-lg border border-sky-600 bg-white px-4 py-2 text-sm font-bold text-sky-700 hover:bg-sky-50"
          >
            Tải file mẫu Excel
          </a>
        </div>

        <form onSubmit={handleImportExcel} className="mt-4 flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv"
            aria-label="Chọn file Excel phân công giáo viên"
            onChange={(ev) => {
              setSelectedFile(ev.target.files?.[0] ?? null);
              setUploadError("");
            }}
            className="block w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
          />
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading
              ? "Đang nhập file..."
              : /^\d+$/.test(selectedClassId) && finalizeOnImport
                ? "Nhập Excel & Chốt khóa"
                : "Nhập file Excel phân công"}
          </button>
          {/^\d+$/.test(selectedClassId) ? (
            <label className="flex w-full items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={finalizeOnImport}
                onChange={(e) => setFinalizeOnImport(e.target.checked)}
                className="size-4"
              />
              Chốt khóa &amp; tự động tạo tài khoản hàng loạt cho học viên (MK: <code>MinhHuy@2026</code>) sau khi nhập file Excel không lỗi
            </label>
          ) : null}
        </form>

        {uploadError ? (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
            {uploadError}
          </div>
        ) : null}

        {uploadResult ? (
          <div className="mt-3 space-y-2.5 rounded-lg border border-emerald-200 bg-white p-3.5 text-sm">
            <div className="flex flex-wrap items-center gap-3 font-semibold">
              <span className="text-emerald-700">Đã phân công: {uploadResult.assigned.length} học viên</span>
              <span className={uploadResult.skipped.length ? "text-amber-700" : "text-slate-500"}>
                · Bỏ qua: {uploadResult.skipped.length}
              </span>
              <span className={uploadResult.errors.length ? "text-rose-700" : "text-slate-500"}>
                · Lỗi: {uploadResult.errors.length}
              </span>
              {uploadResult.finalized ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  Đã chốt khóa {uploadResult.courseCode ?? ""} sang Đang đào tạo
                </span>
              ) : null}
            </div>
            {uploadResult.provisionedAccounts ? (
              <div className="rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-slate-800">
                <p className="font-bold text-emerald-900">
                  Tài khoản học viên: Tạo mới {uploadResult.provisionedAccounts.created.length} · Kích hoạt lại{" "}
                  {uploadResult.provisionedAccounts.activated.length} · Đã có sẵn{" "}
                  {uploadResult.provisionedAccounts.alreadyActive} (MK mặc định:{" "}
                  <code>{uploadResult.provisionedAccounts.defaultPassword}</code>)
                </p>
                {uploadResult.provisionedAccounts.created.length > 0 ? (
                  <ul className="mt-1 list-disc pl-5 text-emerald-900">
                    {uploadResult.provisionedAccounts.created.slice(0, 10).map((acc) => (
                      <li key={acc.enrollmentId}>
                        {acc.name} — <strong>{acc.email}</strong>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {uploadResult.provisionedAccounts.errors.length > 0 ? (
                  <ul className="mt-1 list-disc pl-5 text-rose-700">
                    {uploadResult.provisionedAccounts.errors.slice(0, 6).map((er) => (
                      <li key={er.enrollmentId}>
                        {er.name} ({er.email || "không email"}): {er.reason}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            {uploadResult.assigned.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-xs text-emerald-800">
                {uploadResult.assigned.slice(0, 15).map((item, idx) => (
                  <li key={`ok-${item.enrollmentId}-${idx}`}>
                    Dòng {item.row}: <strong>{item.studentName}</strong> → <strong>{item.teacherName}</strong>
                  </li>
                ))}
                {uploadResult.assigned.length > 15 ? (
                  <li>...và {uploadResult.assigned.length - 15} học viên khác.</li>
                ) : null}
              </ul>
            ) : null}
            {uploadResult.skipped.length > 0 ? (
              <div className="rounded-md bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
                <div className="font-bold">Chi tiết dòng bỏ qua:</div>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {uploadResult.skipped.slice(0, 10).map((sk, idx) => (
                    <li key={`skip-${sk.row}-${idx}`}>
                      Dòng {sk.row} ({sk.student}): {sk.reason}
                    </li>
                  ))}
                  {uploadResult.skipped.length > 10 ? (
                    <li>...và {uploadResult.skipped.length - 10} dòng bỏ qua khác.</li>
                  ) : null}
                </ul>
              </div>
            ) : null}
            {uploadResult.errors.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-xs text-rose-700">
                {uploadResult.errors.slice(0, 10).map((err, idx) => (
                  <li key={`${err.row}-${idx}`}>
                    Dòng {err.row} ({err.student}): {err.reason}
                  </li>
                ))}
                {uploadResult.errors.length > 10 ? (
                  <li>...và {uploadResult.errors.length - 10} dòng lỗi khác.</li>
                ) : null}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Danh sách học viên đã phân công */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Danh sách phân công ({filteredRows.length})
            </h2>
            <p className="text-xs text-slate-500">
              Chỉ hiển thị học viên đã được phân công giáo viên. Nhập lại file Excel để cập nhật hoặc đổi giáo viên phụ trách.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedTeacherObj ? (
              <button
                type="button"
                onClick={() => setSelectedTeacherId(null)}
                className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800 hover:bg-sky-200"
              >
                Đang lọc GV: {selectedTeacherObj.name} ×
              </button>
            ) : null}
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên HV, email, SĐT, giáo viên..."
              className="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <th className="p-2.5">Mã GD</th>
                <th className="p-2.5">Học viên</th>
                <th className="p-2.5">Khóa</th>
                <th className="p-2.5">Giáo viên phụ trách</th>
                <th className="p-2.5">Ngày phân công</th>
                <th className="p-2.5">Lịch sử</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((e) => {
                const current = e.assignments.find((a) => !a.endedAt)!;
                return (
                  <tr key={e.id} className="border-b border-slate-100 align-top hover:bg-slate-50/70">
                    <td className="p-2.5 font-mono text-xs text-slate-500">#{e.id}</td>
                    <td className="p-2.5">
                      <div className="font-bold text-slate-900">{e.studentName}</div>
                      <div className="text-xs text-slate-500">{e.studentEmail}</div>
                      {e.studentPhone ? <div className="text-xs text-slate-500">{e.studentPhone}</div> : null}
                    </td>
                    <td className="p-2.5">
                      {e.classCode ? (
                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                          {e.classCode}
                        </span>
                      ) : (
                        <span className="text-xs text-amber-700">Chưa xếp khóa</span>
                      )}
                    </td>
                    <td className="p-2.5">
                      <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        {current.teacher.name}
                      </span>
                      {current.reason ? (
                        <div className="mt-1 text-xs text-slate-500">{current.reason}</div>
                      ) : null}
                    </td>
                    <td className="p-2.5 text-xs text-slate-600">
                      {dateTime(current.startedAt)}
                      {current.assignedBy ? (
                        <div className="text-slate-400">bởi {current.assignedBy}</div>
                      ) : null}
                    </td>
                    <td className="p-2.5 text-xs">
                      {e.assignments.length ? (
                        <details>
                          <summary className="cursor-pointer font-semibold text-sky-700">
                            {e.assignments.length} lần
                          </summary>
                          <ul className="mt-2 space-y-1 text-slate-600">
                            {e.assignments.map((a) => (
                              <li key={a.id}>
                                <strong>{a.teacher.name}</strong>: {dateTime(a.startedAt)} →{" "}
                                {a.endedAt ? dateTime(a.endedAt) : "nay"}
                                {a.reason ? ` (${a.reason})` : ""}
                                {a.assignedBy ? `, bởi ${a.assignedBy}` : ""}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    {search.trim()
                      ? "Không có học viên đã phân công nào khớp từ khóa tìm kiếm."
                      : "Chưa có danh sách phân công nào. Hãy tải file mẫu Excel, điền giáo viên phụ trách và nhập file để hiển thị danh sách phân công."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
