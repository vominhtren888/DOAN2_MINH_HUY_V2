"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";

export type TeacherCourseStudent = {
  enrollmentId: number;
  name: string;
  email: string;
  phone: string;
  status: string;
};

export type TeacherCourseDetail = {
  id: number;
  code: string;
  name: string;
  licenseClassCode: string;
  transmission: string;
  startDate: string;
  endDate: string | null;
  status: string;
  maxSlots: number;
  students: TeacherCourseStudent[];
};

export type TeacherAdminRow = {
  id: number;
  userId: number;
  name: string;
  email: string;
  note: string | null;
  isActive: boolean;
  activeStudents: number;
  courses: TeacherCourseDetail[];
};

const COURSE_STATUS_VI: Record<string, { label: string; cls: string }> = {
  UPCOMING: { label: "Sắp mở", cls: "bg-slate-100 text-slate-700" },
  OPEN: { label: "Đang tuyển sinh", cls: "bg-emerald-100 text-emerald-800" },
  IN_PROGRESS: { label: "Đang đào tạo", cls: "bg-sky-100 text-sky-800" },
  COMPLETED: { label: "Đã kết thúc", cls: "bg-purple-100 text-purple-800" },
};

const ENROLL_STATUS_VI: Record<string, string> = {
  STUDYING: "Đang học",
  EXAMINING: "Đang thi",
  COMPLETED: "Hoàn thành khóa",
  LICENSED: "Đã cấp bằng",
  SUSPENDED: "Bảo lưu",
};

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

const intakeLabel = (startDate: string) => {
  const [y, m] = startDate.slice(0, 7).split("-");
  return y && m ? `Đợt tuyển sinh tháng ${Number(m)} năm ${y}` : "";
};

const comboLabel = (cls: string, tx: string) =>
  cls === "C1" ? "Hạng C1 (Số sàn)" : tx === "AUTO" ? "Hạng B (Tự động)" : "Hạng B (Số sàn)";

export function QuanLyGiaoVienClient({ rows }: { rows: TeacherAdminRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [showAdd, setShowAdd] = useState(false);

  // Add state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("MinhHuy@2026");
  const [note, setNote] = useState("");

  // Edit state
  const [editing, setEditing] = useState<TeacherAdminRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editActive, setEditActive] = useState(true);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; err?: boolean } | null>(null);
  const [lastDeleted, setLastDeleted] = useState<TeacherAdminRow | null>(null);
  const [viewingTeacherId, setViewingTeacherId] = useState<number | null>(null);
  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null);

  const viewingTeacher = useMemo(
    () => (viewingTeacherId !== null ? rows.find((r) => r.id === viewingTeacherId) ?? null : null),
    [rows, viewingTeacherId],
  );

  function openCourseDetail(t: TeacherAdminRow, courseId?: number | null) {
    setViewingTeacherId(t.id);
    if (courseId) {
      setExpandedCourseId(courseId);
    } else {
      const firstActive =
        t.courses.find((c) => c.status !== "COMPLETED") ?? t.courses[0] ?? null;
      setExpandedCourseId(firstActive ? firstActive.id : null);
    }
  }

  const filtered = useMemo(() => {
    const q = deferredQuery
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .trim();
    if (!q) return rows;
    return rows.filter((r) =>
      `${r.name} ${r.email} ${r.note ?? ""} ${r.courses.map((c) => `${c.code} ${c.name}`).join(" ")}`
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .includes(q),
    );
  }, [rows, deferredQuery]);

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, password, note }),
      });
      const j = (await res.json()) as { message?: string };
      if (!res.ok) {
        setFeedback({ text: j.message ?? "Không thêm được giáo viên.", err: true });
        return;
      }
      setFeedback({ text: `Đã thêm giáo viên ${name} (${email}).` });
      setName("");
      setEmail("");
      setNote("");
      setShowAdd(false);
      router.refresh();
    } catch {
      setFeedback({ text: "Lỗi kết nối máy chủ.", err: true });
    } finally {
      setBusy(false);
    }
  }

  function startEdit(r: TeacherAdminRow) {
    setEditing(r);
    setEditName(r.name);
    setEditNote(r.note ?? "");
    setEditActive(r.isActive);
    setFeedback(null);
  }

  async function handleEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/teachers", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          teacherId: editing.id,
          name: editName,
          note: editNote,
          isActive: editActive,
        }),
      });
      const j = (await res.json()) as { message?: string };
      if (!res.ok) {
        setFeedback({ text: j.message ?? "Không cập nhật được giáo viên.", err: true });
        return;
      }
      setEditing(null);
      setFeedback({ text: `Đã cập nhật giáo viên ${editName}.` });
      router.refresh();
    } catch {
      setFeedback({ text: "Lỗi kết nối máy chủ.", err: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(r: TeacherAdminRow) {
    if (!window.confirm(`Xóa tài khoản giáo viên "${r.name}" (${r.email})?\n(Tài khoản sẽ bị khóa tạm và bạn vẫn có thể bấm Hồi phục lại bất cứ lúc nào.)`)) return;
    setBusy(true);
    setFeedback(null);
    setLastDeleted(null);
    try {
      const res = await fetch(`/api/admin/teachers?teacherId=${r.id}`, { method: "DELETE" });
      const j = (await res.json()) as { message?: string };
      if (!res.ok) {
        setFeedback({ text: j.message ?? "Không xóa được giáo viên.", err: true });
        return;
      }
      setLastDeleted(r);
      setFeedback({ text: j.message ?? `Đã xóa (tạm khóa) tài khoản giáo viên ${r.name}.` });
      router.refresh();
    } catch {
      setFeedback({ text: "Lỗi kết nối máy chủ.", err: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(r: TeacherAdminRow) {
    if (!window.confirm(`Hồi phục lại tài khoản giáo viên "${r.name}" (${r.email})?`)) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/teachers", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          teacherId: r.id,
          isActive: true,
          restore: true,
        }),
      });
      const j = (await res.json()) as { message?: string };
      if (!res.ok) {
        setFeedback({ text: j.message ?? "Không hồi phục được tài khoản giáo viên.", err: true });
        return;
      }
      setLastDeleted(null);
      setFeedback({ text: j.message ?? `Đã hồi phục tài khoản giáo viên ${r.name}.` });
      router.refresh();
    } catch {
      setFeedback({ text: "Lỗi kết nối máy chủ.", err: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm giáo viên theo tên, email..."
            className="w-72 rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-8 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-sm font-bold text-white hover:opacity-95"
        >
          <Plus className="size-4" aria-hidden="true" />
          {showAdd ? "Đóng form thêm" : "Thêm giáo viên mới"}
        </button>
      </div>

      {showAdd ? (
        <form onSubmit={handleAdd} className="rounded-xl border border-sky-200 bg-sky-50/40 p-5 shadow-sm">
          <h2 className="text-base font-extrabold text-[#0b3c59]">Thêm giáo viên mới</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-xs font-bold text-slate-700">
              Họ và tên <span className="text-red-600">*</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nguyễn Văn Tâm"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Email đăng nhập <span className="text-red-600">*</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="gv.tam@laixeminhhuy.vn"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Mật khẩu (≥ 8 ký tự)
              <input
                type="text"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Chuyên môn / Ghi chú
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Dạy hạng B, C1..."
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            {busy ? "Đang thêm..." : "Lưu giáo viên"}
          </button>
        </form>
      ) : null}

      {editing ? (
        <form onSubmit={handleEdit} className="rounded-xl border-2 border-[#0279b8] bg-sky-50/40 p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-sky-200 pb-2">
            <h3 className="text-base font-extrabold text-[#0b3c59]">Sửa giáo viên — {editing.email}</h3>
            <button type="button" onClick={() => setEditing(null)} className="cursor-pointer rounded p-1 text-slate-500">
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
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
              Chuyên môn / Ghi chú
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} className="size-4" />
              Đang hoạt động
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
                Lưu thay đổi
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {feedback ? (
        <div
          role={feedback.err ? "alert" : "status"}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-semibold ${
            feedback.err
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{feedback.text}</span>
          {!feedback.err && lastDeleted ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRestore(lastDeleted)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Hồi phục tài khoản {lastDeleted.name}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-sm">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-3">Họ tên</th>
              <th scope="col" className="px-4 py-3">Email</th>
              <th scope="col" className="px-4 py-3">Khóa đang phụ trách</th>
              <th scope="col" className="px-4 py-3">Ghi chú / Chuyên môn</th>
              <th scope="col" className="px-4 py-3">Trạng thái</th>
              <th scope="col" className="px-4 py-3">Tổng HV</th>
              <th scope="col" className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((t) => {
              const activeCourses = t.courses.filter((c) => c.status !== "COMPLETED");
              const previewCourses = (activeCourses.length > 0 ? activeCourses : t.courses).slice(0, 3);
              const hiddenCount = t.courses.length - previewCourses.length;
              return (
                <tr key={t.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">{t.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{t.email}</td>
                  <td className="px-4 py-3 text-xs">
                    {t.courses.length > 0 ? (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap gap-1.5">
                          {previewCourses.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => openCourseDetail(t, c.id)}
                              className="cursor-pointer rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-800 transition hover:border-sky-400 hover:bg-sky-100"
                              title={`Xem học viên khóa ${c.code}`}
                            >
                              {c.code} · {c.students.length} HV
                            </button>
                          ))}
                          {hiddenCount > 0 ? (
                            <button
                              type="button"
                              onClick={() => openCourseDetail(t)}
                              className="cursor-pointer rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                            >
                              +{hiddenCount} khóa khác
                            </button>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => openCourseDetail(t)}
                          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#0279b8] hover:underline"
                        >
                          <BookOpen className="size-3" aria-hidden="true" />
                          Xem chi tiết {t.courses.length} khóa &amp; học viên
                        </button>
                      </div>
                    ) : (
                      <span className="italic text-slate-400">Chưa phụ trách khóa nào</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{t.note || "—"}</td>
                  <td className="px-4 py-3 text-xs">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 font-bold ring-1 ${
                        t.isActive
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : "bg-red-50 text-red-700 ring-red-200"
                      }`}
                    >
                      {t.isActive ? "Hoạt động" : "Đã xóa / Khóa"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold text-[#0b3c59]">{t.activeStudents} HV</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(t)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        Sửa
                      </button>
                      {t.isActive ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDelete(t)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                          Xóa
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRestore(t)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          <RotateCcw className="size-3.5" aria-hidden="true" />
                          Hồi phục
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Panel chi tiết khóa & danh sách học viên của giáo viên */}
      {viewingTeacher ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Chi tiết khóa phụ trách của ${viewingTeacher.name}`}
          onClick={() => setViewingTeacherId(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Khóa &amp; học viên phụ trách — {viewingTeacher.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  {viewingTeacher.email} · <strong>{viewingTeacher.courses.length} khóa</strong> ·{" "}
                  <strong>{viewingTeacher.activeStudents} học viên</strong>. Bấm vào từng khóa để mở/thu gọn danh sách học viên.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingTeacherId(null)}
                aria-label="Đóng"
                className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {viewingTeacher.courses.length > 0 ? (
                viewingTeacher.courses.map((c) => {
                  const isOpen = expandedCourseId === c.id;
                  const stMeta = COURSE_STATUS_VI[c.status] ?? { label: c.status, cls: "bg-slate-100 text-slate-700" };
                  return (
                    <section
                      key={c.id}
                      className={`overflow-hidden rounded-xl border transition ${
                        isOpen ? "border-sky-400 shadow-sm" : "border-slate-200"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedCourseId((prev) => (prev === c.id ? null : c.id))}
                        className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 text-left hover:bg-slate-50"
                      >
                        <div className="flex min-w-0 items-start gap-2">
                          {isOpen ? (
                            <ChevronDown className="mt-0.5 size-4 shrink-0 text-sky-700" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-extrabold text-sky-800">{c.code}</span>
                              <span className="text-sm font-bold text-slate-900">{c.name}</span>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${stMeta.cls}`}>
                                {stMeta.label}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {intakeLabel(c.startDate)} · {comboLabel(c.licenseClassCode, c.transmission)} · KG{" "}
                              {fmtDate(c.startDate)}
                              {c.endDate ? ` → ${fmtDate(c.endDate)}` : ""}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800 ring-1 ring-sky-200">
                          <Users className="size-3.5" aria-hidden="true" />
                          {c.students.length} / {c.maxSlots} HV
                        </span>
                      </button>

                      {isOpen ? (
                        <div className="border-t border-slate-200 bg-slate-50/60 p-3">
                          {c.students.length > 0 ? (
                            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                              <table className="w-full min-w-[540px] text-left text-xs">
                                <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase text-slate-600">
                                  <tr>
                                    <th className="px-3 py-2 w-10">#</th>
                                    <th className="px-3 py-2">Học viên</th>
                                    <th className="px-3 py-2">Email</th>
                                    <th className="px-3 py-2">SĐT</th>
                                    <th className="px-3 py-2">Trạng thái</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {c.students.map((st, idx) => (
                                    <tr key={st.enrollmentId} className="hover:bg-slate-50/70">
                                      <td className="px-3 py-2 text-slate-400">{idx + 1}</td>
                                      <td className="px-3 py-2 font-bold text-slate-900">
                                        {st.name}{" "}
                                        <span className="font-mono text-[10px] font-normal text-slate-400">
                                          #{st.enrollmentId}
                                        </span>
                                      </td>
                                      <td className="px-3 py-2 text-slate-600">{st.email || "—"}</td>
                                      <td className="px-3 py-2 text-slate-600">{st.phone || "—"}</td>
                                      <td className="px-3 py-2">
                                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                          {ENROLL_STATUS_VI[st.status] ?? st.status}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-center text-xs text-slate-500">
                              Khóa {c.code} hiện chưa có học viên nào.
                            </p>
                          )}
                          <div className="mt-2.5 flex justify-end">
                            <Link
                              href={`/admin/assignments?classId=${c.id}`}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#0279b8] hover:underline"
                            >
                              Mở khóa {c.code} tại Phân công giáo viên →
                            </Link>
                          </div>
                        </div>
                      ) : null}
                    </section>
                  );
                })
              ) : (
                <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                  Giáo viên này chưa được gắn phụ trách khóa học nào.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
