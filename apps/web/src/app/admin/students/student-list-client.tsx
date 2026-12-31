"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { CalendarClock, Copy, KeyRound, Pencil, Plus, Printer, Save, Search, Trash2, X } from "lucide-react";
import { TaoHocVienPanel, type OpenCourseOption } from "@/components/portal/tao-hoc-vien-panel";
import type { ExamProgression } from "@/lib/exam-progression";
import { tenLoaiKyThi, type LoaiKyThi } from "@/lib/groupa";
import { send } from "@/lib/send";

export type PendingPasswordReset = {
  id: number;
  userId: number;
  note: string | null;
  createdAt: string;
};

export type RetakeExamSessionOption = {
  id: number;
  kind: LoaiKyThi;
  licenseClassCode: string;
  transmission?: string | null;
  examDate: string;
  location: string | null;
};

export type StudentListRow = {
  id: number;
  userId: number;
  registrationId: number;
  name: string;
  email: string;
  phone: string;
  classId: number | null;
  classCode: string;
  className: string;
  cohortKey: string;
  cohortLabel: string;
  licenseClassCode: string;
  transmission?: string;
  transmissionLabel: string;
  retakeClassId?: number | null;
  retakeClassCode?: string | null;
  status: string;
  statusLabel: string;
  hasPaid: boolean;
  category: "STUDYING" | "COMPLETED" | "NEW_UNSTARTED";
  isActive: boolean;
  exam: ExamProgression;
};

function fmtVnYmd(ymd: string): string {
  const [y, m, d] = ymd.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : ymd;
}

function fmtDateTimeVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });
}

const DEFAULT_RESET_PASSWORD = "MinhHuy@2026";

const STATUS_OPTIONS = [
  { value: "STUDYING", label: "Đang học" },
  { value: "SUSPENDED", label: "Bảo lưu" },
  { value: "EXAMINING", label: "Đang dự thi" },
  { value: "COMPLETED", label: "Hoàn thành" },
  { value: "LICENSED", label: "Đã có bằng" },
  { value: "DROPPED", label: "Nghỉ học" },
] as const;

export function DanhSachHocVienTheoKhoa({
  rows,
  courses,
  examSessions = [],
  pendingResetRequests = [],
}: {
  rows: StudentListRow[];
  courses: OpenCourseOption[];
  examSessions?: RetakeExamSessionOption[];
  pendingResetRequests?: PendingPasswordReset[];
}) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCohort, setSelectedCohort] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "STUDYING" | "NEW_UNSTARTED" | "COMPLETED">("ALL");
  const [onlyRetakeWaiting, setOnlyRetakeWaiting] = useState(false);
  const [onlyResetWaiting, setOnlyResetWaiting] = useState(false);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  // Retake scheduling state (ghép vào khóa mới hoặc xếp lịch thi lại vào kỳ thi khóa sau — chỉ thi chung, không học lại)
  const [retaking, setRetaking] = useState<StudentListRow | null>(null);
  const [retakeSessionId, setRetakeSessionId] = useState("");
  const [retakeCourseId, setRetakeCourseId] = useState("");

  // Password reset state
  const [resetting, setResetting] = useState<StudentListRow | null>(null);
  const [newPassword, setNewPassword] = useState(DEFAULT_RESET_PASSWORD);
  const [resetResult, setResetResult] = useState<{ name: string; email: string; password: string } | null>(null);
  const [copiedReset, setCopiedReset] = useState(false);

  // Edit state
  const [editing, setEditing] = useState<StudentListRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editClassId, setEditClassId] = useState("");
  const [editStatus, setEditStatus] = useState("STUDYING");
  const [editActive, setEditActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; err?: boolean } | null>(null);

  const cohorts = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const r of rows) {
      const cur = map.get(r.cohortKey) ?? { key: r.cohortKey, label: r.cohortLabel, count: 0 };
      cur.count += 1;
      map.set(r.cohortKey, cur);
    }
    return [...map.values()].sort((a, b) => b.label.localeCompare(a.label, "vi"));
  }, [rows]);

  const resetRequestByUserId = useMemo(() => {
    const map = new Map<number, PendingPasswordReset>();
    for (const req of pendingResetRequests) {
      map.set(req.userId, req);
    }
    return map;
  }, [pendingResetRequests]);

  const studentByUserId = useMemo(() => {
    const map = new Map<number, StudentListRow>();
    for (const r of rows) {
      if (r.userId && !map.has(r.userId)) map.set(r.userId, r);
    }
    return map;
  }, [rows]);

  const retakeWaitingCount = useMemo(
    () => rows.filter((r) => r.exam.retakeKind !== null).length,
    [rows],
  );

  const categoryCounts = useMemo(() => {
    let studying = 0;
    let newUnstarted = 0;
    let completed = 0;
    for (const r of rows) {
      if (r.category === "STUDYING") studying += 1;
      else if (r.category === "NEW_UNSTARTED") newUnstarted += 1;
      else completed += 1;
    }
    return { all: rows.length, studying, newUnstarted, completed };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = deferredQuery
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .trim();
    return rows.filter((r) => {
      if (categoryFilter !== "ALL" && r.category !== categoryFilter) return false;
      if (selectedCohort && r.cohortKey !== selectedCohort) return false;
      if (onlyRetakeWaiting && !r.exam.retakeKind) return false;
      if (onlyResetWaiting && !resetRequestByUserId.has(r.userId)) return false;
      if (!q) return true;
      const hay = `${r.name} ${r.email} ${r.phone} ${r.classCode} ${r.className} ${r.cohortLabel} ${r.exam.badgeLabel} ${r.id}`
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/đ/gi, "d")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, categoryFilter, selectedCohort, onlyRetakeWaiting, onlyResetWaiting, resetRequestByUserId, deferredQuery]);

  const grouped = useMemo(() => {
    const map = new Map<string, { key: string; label: string; items: StudentListRow[] }>();
    for (const r of filtered) {
      const cur = map.get(r.cohortKey) ?? { key: r.cohortKey, label: r.cohortLabel, items: [] };
      cur.items.push(r);
      map.set(r.cohortKey, cur);
    }
    return [...map.values()].sort((a, b) => b.label.localeCompare(a.label, "vi"));
  }, [filtered]);

  function matchingRetakeSessions(r: StudentListRow): RetakeExamSessionOption[] {
    if (!r.exam.retakeKind) return [];
    return examSessions.filter(
      (s) =>
        s.kind === r.exam.retakeKind &&
        s.licenseClassCode === r.licenseClassCode &&
        (!s.transmission || !r.transmission || s.transmission === r.transmission) &&
        (!r.exam.lastFailedDate || s.examDate > r.exam.lastFailedDate),
    );
  }

  function matchingRetakeCourses(r: StudentListRow): OpenCourseOption[] {
    return courses.filter(
      (c) =>
        c.status !== "COMPLETED" &&
        c.licenseClassCode === r.licenseClassCode &&
        (!r.transmission || c.transmission === r.transmission) &&
        c.id !== r.classId,
    );
  }

  function mismatchedRetakeCourses(r: StudentListRow): OpenCourseOption[] {
    return courses.filter(
      (c) =>
        c.status !== "COMPLETED" &&
        c.id !== r.classId &&
        (c.licenseClassCode !== r.licenseClassCode || c.transmission !== r.transmission),
    );
  }

  function openRetake(r: StudentListRow) {
    setEditing(null);
    setResetting(null);
    setRetaking(r);
    const matches = matchingRetakeSessions(r);
    setRetakeSessionId(matches[0] ? String(matches[0].id) : "");
    const courseMatches = matchingRetakeCourses(r);
    setRetakeCourseId(r.retakeClassId ? String(r.retakeClassId) : courseMatches[0] ? String(courseMatches[0].id) : "");
    setFeedback(null);
  }

  function openResetPassword(r: StudentListRow) {
    setEditing(null);
    setRetaking(null);
    setResetResult(null);
    setCopiedReset(false);
    setResetting(r);
    setNewPassword(DEFAULT_RESET_PASSWORD);
    setFeedback(null);
  }

  async function saveResetPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!resetting) return;
    setBusy(true);
    setFeedback(null);
    setResetResult(null);
    try {
      const res = await fetch("/api/admin/students/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: resetting.userId, password: newPassword }),
      });
      const j = (await res.json()) as {
        message?: string;
        name?: string;
        email?: string;
        password?: string;
      };
      if (!res.ok) {
        setFeedback({ text: j.message ?? "Không cấp lại được mật khẩu.", err: true });
        return;
      }
      setResetResult({
        name: j.name ?? resetting.name,
        email: j.email ?? resetting.email,
        password: j.password ?? newPassword,
      });
      setCopiedReset(false);
      setResetting(null);
      setNewPassword("");
      setFeedback({ text: j.message ?? `Đã cấp lại mật khẩu cho học viên ${resetting.name}.` });
      router.refresh();
    } catch {
      setFeedback({ text: "Lỗi kết nối máy chủ.", err: true });
    } finally {
      setBusy(false);
    }
  }

  async function dismissResetRequest(requestId: number, studentName: string) {
    if (!window.confirm(`Đóng yêu cầu cấp lại mật khẩu của học viên "${studentName}" mà không đổi mật khẩu?`)) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/students/reset-password?requestId=${requestId}`, {
        method: "DELETE",
      });
      const j = (await res.json()) as { message?: string };
      if (!res.ok) {
        setFeedback({ text: j.message ?? "Không đóng được yêu cầu.", err: true });
        return;
      }
      setFeedback({ text: j.message ?? "Đã đóng yêu cầu cấp lại mật khẩu." });
      router.refresh();
    } catch {
      setFeedback({ text: "Lỗi kết nối máy chủ.", err: true });
    } finally {
      setBusy(false);
    }
  }

  async function saveRetakeCourse() {
    if (!retaking || !retakeCourseId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/courses/add-retake-students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          classId: Number(retakeCourseId),
          enrollmentIds: [retaking.id],
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({ text: data?.message ?? "Không ghép được học viên vào khóa mới.", err: true });
      } else {
        const skippedReasons = Array.isArray(data?.skipped)
          ? (data.skipped as { reason?: string }[]).map((s) => s.reason).filter(Boolean)
          : [];
        if ((data?.assignedCount ?? 0) === 0 && skippedReasons.length > 0) {
          setFeedback({ text: skippedReasons.join("; "), err: true });
        } else {
          setFeedback({
            text: `Đã thêm ${retaking.name} vào khóa ${data?.courseCode ?? "mới"} để thi lại chung (chỉ thi chung, không học lại)${
              (data?.scheduledCount ?? 0) > 0 ? " và tự động xếp vào kỳ thi đã mở." : ". Hệ thống sẽ tự xếp khi tạo kỳ thi cho khóa."
            }${skippedReasons.length > 0 ? ` · Lưu ý: ${skippedReasons.join("; ")}` : ""}`,
          });
          setRetaking(null);
          router.refresh();
        }
      }
    } catch {
      setFeedback({ text: "Lỗi kết nối máy chủ.", err: true });
    } finally {
      setBusy(false);
    }
  }

  async function saveRetake(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!retaking || !retakeSessionId) return;
    setBusy(true);
    setFeedback(null);
    const err = await send(`admin/exam-sessions/${retakeSessionId}/registrations`, {
      enrollmentId: retaking.id,
    });
    setBusy(false);
    if (err) {
      setFeedback({ text: err, err: true });
      return;
    }
    const kindName = retaking.exam.retakeKind ? tenLoaiKyThi[retaking.exam.retakeKind] : "kỳ thi";
    setFeedback({
      text: `Đã xếp lịch thi lại ${kindName} cùng khóa sau cho học viên ${retaking.name} (chỉ thi lại, không cần học lại).`,
    });
    setRetaking(null);
    router.refresh();
  }

  function openEdit(r: StudentListRow) {
    setRetaking(null);
    setResetting(null);
    setEditing(r);
    setEditName(r.name);
    setEditPhone(r.phone);
    setEditClassId(r.classId ? String(r.classId) : "");
    setEditStatus(r.status);
    setEditActive(r.isActive);
    setFeedback(null);
  }

  async function saveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enrollmentId: editing.id,
          fullName: editName,
          phone: editPhone,
          classId: editClassId ? Number(editClassId) : null,
          status: editStatus,
          isActive: editActive,
        }),
      });
      const j = (await res.json()) as { message?: string };
      if (!res.ok) {
        setFeedback({ text: j.message ?? "Không cập nhật được học viên.", err: true });
        return;
      }
      setEditing(null);
      setFeedback({ text: `Đã cập nhật thông tin học viên ${editName}.` });
      router.refresh();
    } catch {
      setFeedback({ text: "Lỗi kết nối máy chủ.", err: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(r: StudentListRow) {
    if (
      !window.confirm(
        `Xóa học viên "${r.name}" (${r.email})?\n(Nếu học viên đã có lịch sử học/thanh toán, hệ thống sẽ chuyển sang Nghỉ học và khóa tài khoản an toàn.)`,
      )
    ) {
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/students?enrollmentId=${r.id}`, { method: "DELETE" });
      const j = (await res.json()) as { message?: string };
      if (!res.ok) {
        setFeedback({ text: j.message ?? "Không xóa được học viên.", err: true });
        return;
      }
      setFeedback({ text: j.message ?? `Đã xử lý xóa học viên ${r.name}.` });
      router.refresh();
    } catch {
      setFeedback({ text: "Lỗi kết nối máy chủ.", err: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-5">
      {/* Thanh phân loại học viên: Đang học / Mới đăng ký chưa học / Đã kết thúc */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-sm print:hidden">
        <span className="mr-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">
          Phân loại học viên:
        </span>
        {(
          [
            ["ALL", `Tất cả (${categoryCounts.all})`, "bg-slate-900 text-white", "bg-slate-100 text-slate-700 hover:bg-slate-200"],
            ["STUDYING", `Đang học (${categoryCounts.studying})`, "bg-emerald-600 text-white", "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"],
            ["NEW_UNSTARTED", `Mới đăng ký chưa học (${categoryCounts.newUnstarted})`, "bg-amber-600 text-white", "bg-amber-50 text-amber-900 hover:bg-amber-100"],
            ["COMPLETED", `Đã kết thúc (${categoryCounts.completed})`, "bg-purple-600 text-white", "bg-purple-50 text-purple-800 hover:bg-purple-100"],
          ] as const
        ).map(([key, label, activeCls, idleCls]) => (
          <button
            key={key}
            type="button"
            onClick={() => setCategoryFilter(key)}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              categoryFilter === key ? activeCls : idleCls
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Thanh thao tác Thêm + Lọc + Tìm kiếm */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm print:hidden">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs font-bold text-slate-700">
            Chọn khóa học
            <select
              value={selectedCohort}
              onChange={(e) => setSelectedCohort(e.target.value)}
              className="mt-1 block min-w-52 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            >
              <option value="">Tất cả các khóa ({rows.length})</option>
              {cohorts.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label} ({c.count})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Tìm kiếm học viên
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tên, email, SĐT, mã khóa..."
                className="w-64 rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-8 text-sm font-normal"
              />
            </div>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setOnlyResetWaiting((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-bold ${
              onlyResetWaiting
                ? "border-[#0279b8] bg-[#0279b8] text-white"
                : pendingResetRequests.length > 0
                  ? "border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <KeyRound className="size-4" aria-hidden="true" />
            Chờ cấp lại MK ({pendingResetRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setOnlyRetakeWaiting((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-bold ${
              onlyRetakeWaiting
                ? "border-red-600 bg-red-600 text-white"
                : retakeWaitingCount > 0
                  ? "border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <CalendarClock className="size-4" aria-hidden="true" />
            Chờ xếp thi lại ({retakeWaitingCount})
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-sm font-bold text-white hover:opacity-95"
          >
            <Plus className="size-4" aria-hidden="true" />
            {showCreate ? "Đóng form thêm" : "Thêm học viên / Nhập Excel"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="size-4" aria-hidden="true" />
            In danh sách
          </button>
        </div>
      </div>

      {showCreate ? <TaoHocVienPanel openCourses={courses} /> : null}

      {/* Danh sách học viên đang chờ xin cấp lại mật khẩu */}
      {pendingResetRequests.length > 0 ? (
        <section className="rounded-xl border-2 border-sky-300 bg-sky-50/70 p-4 shadow-sm print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 pb-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#0b3c59]">
              <KeyRound className="size-4 text-[#0279b8]" aria-hidden="true" />
              Yêu cầu xin cấp lại mật khẩu từ học viên ({pendingResetRequests.length})
            </h2>
          </div>
          <ul className="mt-3 divide-y divide-sky-200/70">
            {pendingResetRequests.map((req) => {
              const st = studentByUserId.get(req.userId);
              return (
                <li key={req.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900">
                      {st ? st.name : `Tài khoản #${req.userId}`}
                      {st?.email ? <span className="ml-2 font-normal text-slate-600">({st.email})</span> : null}
                      {st?.classCode ? (
                        <span className="ml-2 rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                          {st.classCode}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Gửi lúc: {fmtDateTimeVi(req.createdAt)}
                      {req.note ? ` · Ghi chú: "${req.note}"` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {st ? (
                      <button
                        type="button"
                        onClick={() => openResetPassword(st)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95"
                      >
                        <KeyRound className="size-3.5" aria-hidden="true" />
                        Cấp lại ngay
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void dismissResetRequest(req.id, st?.name ?? `#${req.userId}`)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Đóng yêu cầu
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {resetResult ? (
        <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-4 text-sm text-emerald-950 shadow-sm print:hidden">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-extrabold">Đã cấp lại mật khẩu thành công cho {resetResult.name}</p>
              <p>
                Tài khoản: <strong className="font-mono">{resetResult.email}</strong>
              </p>
              <p>
                Mật khẩu mới: <strong className="rounded bg-white px-2 py-0.5 font-mono text-base ring-1 ring-emerald-300">{resetResult.password}</strong>
              </p>
              <p className="text-xs text-emerald-800">
                Vui lòng sao chép gửi cho học viên (phiên đăng nhập cũ của học viên đã được thu hồi).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const text = `Tài khoản: ${resetResult.email}\nMật khẩu mới: ${resetResult.password}`;
                  await navigator.clipboard?.writeText(text).catch(() => {});
                  setCopiedReset(true);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <Copy className="size-3.5" aria-hidden="true" />
                {copiedReset ? "Đã sao chép" : "Sao chép thông tin"}
              </button>
              <button
                type="button"
                onClick={() => setResetResult(null)}
                className="cursor-pointer rounded p-1 text-emerald-800 hover:bg-white"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {resetting ? (() => {
        const pendingReq = resetRequestByUserId.get(resetting.userId);
        return (
          <form onSubmit={saveResetPassword} className="rounded-xl border-2 border-[#0279b8] bg-sky-50/50 p-5 shadow-sm print:hidden">
            <div className="flex items-center justify-between gap-2 border-b border-sky-200 pb-2">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-[#0b3c59]">
                <KeyRound className="size-4 text-[#0279b8]" aria-hidden="true" />
                Cấp lại mật khẩu tài khoản — {resetting.name}
              </h3>
              <button type="button" onClick={() => setResetting(null)} className="cursor-pointer rounded p-1 text-slate-500 hover:bg-white">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-700">
              Email đăng nhập: <strong className="font-mono">{resetting.email}</strong>
              {resetting.phone ? ` · SĐT: ${resetting.phone}` : ""}
            </p>
            {pendingReq ? (
              <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Học viên đã gửi yêu cầu cấp lại lúc <strong>{fmtDateTimeVi(pendingReq.createdAt)}</strong>
                {pendingReq.note ? ` — Ghi chú: "${pendingReq.note}"` : ""}.
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="block min-w-64 flex-1 text-xs font-bold text-slate-700">
                Mật khẩu mặc định sau khi cấp lại
                <input
                  type="text"
                  readOnly
                  value={newPassword}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm font-bold text-slate-900"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResetting(null)}
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                >
                  <KeyRound className="size-3.5" aria-hidden="true" />
                  {busy ? "Đang cấp lại..." : "Cấp lại mật khẩu mặc định"}
                </button>
              </div>
            </div>
          </form>
        );
      })() : null}

      {feedback ? (
        <div
          role={feedback.err ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm font-semibold ${
            feedback.err
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {retaking ? (() => {
        const candidates = matchingRetakeSessions(retaking);
        const courseCandidates = matchingRetakeCourses(retaking);
        const mismatchedCandidates = mismatchedRetakeCourses(retaking);
        const selectedCourseObj = courses.find((c) => String(c.id) === retakeCourseId) ?? null;
        const selectedCourseMismatch =
          selectedCourseObj !== null &&
          (selectedCourseObj.licenseClassCode !== retaking.licenseClassCode ||
            selectedCourseObj.transmission !== retaking.transmission);
        const kindLabel = retaking.exam.retakeKind ? tenLoaiKyThi[retaking.exam.retakeKind] : "";
        return (
          <form onSubmit={saveRetake} className="space-y-4 rounded-xl border-2 border-amber-500 bg-amber-50/60 p-5 shadow-sm print:hidden">
            <div className="flex items-center justify-between gap-2 border-b border-amber-200 pb-2">
              <h3 className="text-base font-extrabold text-amber-950">
                Dời khóa mới / Xếp thi lại {kindLabel} — {retaking.name} (Hạng {retaking.licenseClassCode} {retaking.transmissionLabel})
              </h3>
              <button type="button" onClick={() => setRetaking(null)} className="cursor-pointer rounded p-1 text-slate-500 hover:bg-white">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-amber-900">
              {retaking.exam.detail} Học viên giữ nguyên hồ sơ khóa gốc <strong>{retaking.classCode || "gốc"}</strong>, chỉ đi thi chung với khóa mới (<strong>không cần học lại</strong>).
            </p>

            {/* Cách 1: Ghép vào khóa mới (kể cả khi chưa tạo kỳ thi cho khóa đó) */}
            <div className="rounded-lg border border-amber-300 bg-white p-3.5">
              <p className="text-xs font-extrabold text-slate-900">Cách 1 (Khuyên dùng): Thêm vào khóa mới để thi chung</p>
              {courseCandidates.length > 0 || mismatchedCandidates.length > 0 ? (
                <div className="mt-2 space-y-2">
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="block flex-1 text-xs font-semibold text-slate-700">
                      Chọn khóa mới (bắt buộc cùng hạng &amp; hộp số)
                      <select
                        value={retakeCourseId}
                        onChange={(e) => setRetakeCourseId(e.target.value)}
                        className={`mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm font-normal ${
                          selectedCourseMismatch ? "border-rose-500 ring-1 ring-rose-300" : "border-slate-300"
                        }`}
                      >
                        {courseCandidates.length > 0 ? (
                          <optgroup label="Đúng hạng & hộp số (hợp lệ)">
                            {courseCandidates.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} — {c.name}
                              </option>
                            ))}
                          </optgroup>
                        ) : null}
                        {mismatchedCandidates.length > 0 ? (
                          <optgroup label="Khác hạng / hộp số (không hợp lệ — sẽ bị chặn)">
                            {mismatchedCandidates.map((c) => (
                              <option key={c.id} value={c.id}>
                                [Sai hạng] {c.code} — {c.name} (Hạng {c.licenseClassCode}{" "}
                                {c.transmission === "AUTO" ? "Số tự động" : "Số sàn"})
                              </option>
                            ))}
                          </optgroup>
                        ) : null}
                      </select>
                    </label>
                    <button
                      type="button"
                      disabled={busy || !retakeCourseId}
                      onClick={saveRetakeCourse}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                    >
                      <CalendarClock className="size-3.5" aria-hidden="true" />
                      {busy ? "Đang ghép..." : "Thêm vào khóa mới (Chỉ thi chung)"}
                    </button>
                  </div>
                  {selectedCourseMismatch && selectedCourseObj ? (
                    <p className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                      Sai hạng khóa học: Học viên thuộc hạng {retaking.licenseClassCode} ({retaking.transmissionLabel}),
                      khóa <strong>{selectedCourseObj.code}</strong> là hạng {selectedCourseObj.licenseClassCode} (
                      {selectedCourseObj.transmission === "AUTO" ? "Số tự động" : "Số sàn"}). Khóa sau bắt buộc phải
                      trùng hạng bằng và hộp số với khóa trước.
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>Chưa có khóa mới phù hợp hạng &amp; hộp số. Mở khóa mới trước để ghép học viên vào.</span>
                  <Link href="/admin/courses" className="rounded-lg bg-[#0279b8] px-3 py-1.5 font-bold text-white hover:opacity-95">
                    Mở khóa mới →
                  </Link>
                </div>
              )}
            </div>

            {/* Cách 2: Xếp thẳng vào một kỳ thi khóa sau đã mở */}
            {candidates.length > 0 ? (
              <div className="rounded-lg border border-amber-200 bg-white/90 p-3.5">
                <p className="text-xs font-extrabold text-slate-900">Cách 2: Xếp trực tiếp vào kỳ {kindLabel} đã tạo</p>
                <div className="mt-2 flex flex-wrap items-end gap-3">
                  <label className="block flex-1 text-xs font-semibold text-slate-700">
                    Chọn kỳ {kindLabel} khóa sau (cùng hạng &amp; hộp số)
                    <select
                      required
                      value={retakeSessionId}
                      onChange={(e) => setRetakeSessionId(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                    >
                      {candidates.map((s) => (
                        <option key={s.id} value={s.id}>
                          {tenLoaiKyThi[s.kind]} hạng {s.licenseClassCode} · Ngày {fmtVnYmd(s.examDate)}
                          {s.location ? ` · ${s.location}` : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="submit"
                    disabled={busy || !retakeSessionId}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    <CalendarClock className="size-3.5" aria-hidden="true" />
                    {busy ? "Đang xếp lịch..." : "Xác nhận xếp thi lại"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Hiện chưa có kỳ <strong>{kindLabel}</strong> khóa sau phù hợp (cùng hạng {retaking.licenseClassCode} {retaking.transmissionLabel}). Dùng <strong>Cách 1</strong> phía trên để ghép vào khóa mới trước — khi mở lịch thi sẽ tự xếp &amp; báo học viên.
              </p>
            )}
          </form>
        );
      })() : null}

      {/* Form sửa học viên */}
      {editing ? (
        <form onSubmit={saveEdit} className="rounded-xl border-2 border-[#0279b8] bg-sky-50/40 p-5 shadow-sm print:hidden">
          <div className="flex items-center justify-between gap-2 border-b border-sky-200 pb-2">
            <h3 className="text-base font-extrabold text-[#0b3c59]">
              Chỉnh sửa học viên #{editing.id} — {editing.email}
            </h3>
            <button type="button" onClick={() => setEditing(null)} className="cursor-pointer rounded p-1 text-slate-500 hover:bg-white">
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-xs font-bold text-slate-700">
              Họ và tên
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Số điện thoại
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Khóa học
              <select
                value={editClassId}
                onChange={(e) => setEditClassId(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              >
                <option value="">Chưa xếp khóa</option>
                {courses
                  .filter((c) => c.licenseClassCode === editing.licenseClassCode)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name} ({c.enrolledCount}/{c.maxSlots})
                    </option>
                  ))}
              </select>
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Trạng thái học
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} className="size-4" />
              Tài khoản đang hoạt động (bỏ chọn để khóa đăng nhập)
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <Save className="size-3.5" aria-hidden="true" />
                {busy ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Danh sách nhóm theo khóa */}
      <div className="space-y-5">
        {grouped.map((g) => (
          <section key={g.key} className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h2 className="text-base font-extrabold text-slate-900">
                {g.label} <span className="text-sm font-semibold text-slate-500">({g.items.length} học viên)</span>
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-white text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">Học viên</th>
                    <th scope="col" className="px-4 py-2.5">Liên hệ</th>
                    <th scope="col" className="px-4 py-2.5">Khóa / Hạng</th>
                    <th scope="col" className="px-4 py-2.5">Trạng thái</th>
                    <th scope="col" className="px-4 py-2.5">Tiến trình thi / Thi lại</th>
                    <th scope="col" className="px-4 py-2.5 text-right print:hidden">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {g.items.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <p className="font-bold text-slate-900">{r.name}</p>
                        <p className="text-xs text-slate-500">Mã ghi danh #{r.id}</p>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-700">
                        <p>{r.email}</p>
                        <p className="text-slate-500">{r.phone || "—"}</p>
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <p className="font-semibold text-slate-800">{r.classCode || "Chưa xếp khóa"}</p>
                        <p className="text-slate-500">
                          Hạng {r.licenseClassCode} · {r.transmissionLabel}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 font-bold ring-1 ${
                            r.status === "LICENSED"
                              ? "bg-emerald-100 text-emerald-800 ring-emerald-300"
                              : r.status === "STUDYING"
                                ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                : r.status === "EXAMINING"
                                  ? "bg-sky-50 text-sky-800 ring-sky-200"
                                  : r.status === "COMPLETED"
                                    ? "bg-indigo-50 text-indigo-800 ring-indigo-200"
                                    : r.status === "SUSPENDED"
                                      ? "bg-amber-50 text-amber-800 ring-amber-200"
                                      : "bg-slate-100 text-slate-600 ring-slate-200"
                          }`}
                        >
                          {r.statusLabel}
                        </span>
                        {!r.isActive ? (
                          <span className="ml-1.5 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            Đã khóa TK
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <span
                          title={r.exam.detail}
                          className={`inline-block rounded-full px-2.5 py-0.5 font-bold ring-1 ${
                            r.exam.tone === "emerald"
                              ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                              : r.exam.tone === "red"
                                ? "bg-red-50 text-red-800 ring-red-200"
                                : r.exam.tone === "amber"
                                  ? "bg-amber-50 text-amber-900 ring-amber-200"
                                  : r.exam.tone === "sky"
                                    ? "bg-sky-50 text-sky-800 ring-sky-200"
                                    : "bg-slate-50 text-slate-500 ring-slate-200"
                          }`}
                        >
                          {r.exam.badgeLabel}
                        </span>
                        {r.exam.retakeKind ? (
                          <p className="mt-1 text-[11px] font-medium text-red-700">
                            Chỉ thi lại{" "}
                            {r.exam.retakePartsLabel
                              ? `phần ${r.exam.retakePartsLabel}`
                              : tenLoaiKyThi[r.exam.retakeKind].toLowerCase()}
                            , không học lại
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-right print:hidden">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {r.exam.retakeKind ? (
                            <button
                              type="button"
                              onClick={() => openRetake(r)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                            >
                              <CalendarClock className="size-3.5" aria-hidden="true" />
                              Xếp thi lại
                            </button>
                          ) : null}
                          {r.userId ? (
                            <button
                              type="button"
                              onClick={() => openResetPassword(r)}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                                resetRequestByUserId.has(r.userId)
                                  ? "border-sky-400 bg-sky-100 text-sky-900 hover:bg-sky-200"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                              title={
                                resetRequestByUserId.has(r.userId)
                                  ? "Học viên đang chờ cấp lại mật khẩu"
                                  : "Cấp lại mật khẩu cho học viên"
                              }
                            >
                              <KeyRound className="size-3.5" aria-hidden="true" />
                              Cấp lại MK
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openEdit(r)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDelete(r)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        {!grouped.length ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Không tìm thấy học viên nào phù hợp.
          </p>
        ) : null}
      </div>
    </div>
  );
}
