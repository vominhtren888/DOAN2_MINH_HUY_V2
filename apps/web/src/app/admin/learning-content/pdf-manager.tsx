"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ExternalLink, FileText, Trash2, Upload } from "lucide-react";
import { input } from "@/components/portal/form";

export type PdfResourceItem = {
  id: number;
  title: string;
  url: string;
  moduleTitle: string;
  createdAt: string;
};

export function QuanLyTaiLieuPdf({
  modules,
  pdfs,
}: {
  modules: { id: number; title: string }[];
  pdfs: PdfResourceItem[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [moduleId, setModuleId] = useState<string>(() => (modules[0] ? String(modules[0].id) : ""));
  const [pending, setPending] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState("");

  return (
    <section className="mt-6 space-y-5 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <FileText className="size-5 text-rose-600" aria-hidden="true" />
          Tài liệu PDF cho học viên
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Tải file PDF giáo trình, mẹo thi, tổng hợp biển báo (tối đa 20 MB). Tài liệu sẽ hiện ngay bên mục{" "}
          <strong>Tài liệu học tập</strong> của học viên.
        </p>
      </div>

      <form
        className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-12 md:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          const file = fileRef.current?.files?.[0];
          if (!file) {
            setError("Vui lòng chọn file PDF trước khi tải lên.");
            return;
          }
          setPending(true);
          setError(null);
          setSaved("");
          try {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("title", title.trim() || file.name.replace(/\.pdf$/i, ""));
            if (moduleId) fd.append("moduleId", moduleId);
            const res = await fetch("/api/admin/learning-pdfs", { method: "POST", body: fd });
            const data = (await res.json().catch(() => null)) as { message?: string; title?: string } | null;
            if (!res.ok) {
              setError(data?.message ?? "Không thể tải file PDF lên.");
              return;
            }
            setTitle("");
            if (fileRef.current) fileRef.current.value = "";
            setSaved(`Đã tải lên PDF "${data?.title ?? ""}". Học viên có thể xem ngay.`);
            router.refresh();
          } catch {
            setError("Lỗi mạng khi tải file PDF.");
          } finally {
            setPending(false);
          }
        }}
      >
        <label className="block text-sm font-semibold text-slate-700 md:col-span-4">
          Tên tài liệu
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            placeholder="Ví dụ: Giáo trình 600 câu lý thuyết"
            className={`${input} font-normal`}
          />
        </label>
        <label className="block text-sm font-semibold text-slate-700 md:col-span-3">
          Thuộc chương
          <select
            value={moduleId}
            onChange={(e) => setModuleId(e.target.value)}
            className={`${input} font-normal`}
          >
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700 md:col-span-3">
          Chọn file PDF
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,application/pdf"
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
          />
        </label>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            <Upload className="size-4" aria-hidden="true" />
            {pending ? "Đang tải..." : "Tải lên PDF"}
          </button>
        </div>
      </form>

      <p role="alert" className="text-sm font-semibold text-stop empty:hidden">
        {error}
      </p>
      <p role="status" className="text-sm font-semibold text-go empty:hidden">
        {saved}
      </p>

      {pdfs.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b-2 border-navy text-xs uppercase tracking-wide text-slate-600">
                <th scope="col" className="p-2">Tên tài liệu PDF</th>
                <th scope="col" className="p-2">Chương</th>
                <th scope="col" className="p-2">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {pdfs.map((p) => (
                <tr key={p.id} className="border-b border-slate-200 align-middle">
                  <td className="p-2 font-semibold text-slate-900">{p.title}</td>
                  <td className="p-2 text-slate-600">{p.moduleTitle}</td>
                  <td className="p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        Xem PDF
                      </a>
                      <button
                        type="button"
                        disabled={deletingId === p.id}
                        onClick={async () => {
                          if (!window.confirm(`Xóa tài liệu PDF "${p.title}"?`)) return;
                          setDeletingId(p.id);
                          setError(null);
                          setSaved("");
                          const res = await fetch(`/api/admin/learning-pdfs?id=${p.id}`, { method: "DELETE" });
                          setDeletingId(null);
                          if (!res.ok) {
                            const d = (await res.json().catch(() => null)) as { message?: string } | null;
                            setError(d?.message ?? "Không xóa được tài liệu.");
                            return;
                          }
                          router.refresh();
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        {deletingId === p.id ? "Đang xóa..." : "Xóa"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
          Chưa có tài liệu PDF nào. Hãy tải file PDF đầu tiên lên ở form phía trên.
        </p>
      )}
    </section>
  );
}
