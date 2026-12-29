"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { Pencil, Plus, RotateCcw, Save, Search, Trash2, UserPlus, X } from "lucide-react";

export type TeacherAdminRow = {
  id: number;
  userId: number;
  name: string;
  email: string;
  note: string | null;
  isActive: boolean;
  activeStudents: number;
};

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

  const filtered = useMemo(() => {
    const q = deferredQuery
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .trim();
    if (!q) return rows;
    return rows.filter((r) =>
      `${r.name} ${r.email} ${r.note ?? ""}`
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
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-3">Họ tên</th>
              <th scope="col" className="px-4 py-3">Email</th>
              <th scope="col" className="px-4 py-3">Ghi chú / Chuyên môn</th>
              <th scope="col" className="px-4 py-3">Trạng thái</th>
              <th scope="col" className="px-4 py-3">Học viên phụ trách</th>
              <th scope="col" className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-bold text-slate-900">{t.name}</td>
                <td className="px-4 py-3 text-xs text-slate-700">{t.email}</td>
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
