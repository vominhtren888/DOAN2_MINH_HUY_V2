"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { NutTaiFile } from "@/components/portal/tai-file";

type ImportResult = {
  total: number;
  defaultPassword: string;
  created: { row: number; email: string; name: string; role: string }[];
  skipped: { row: number; email: string; reason: string }[];
  errors: { row: number; email: string; reason: string }[];
};

export function NhapTaiKhoanExcel() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  return (
    <details className="mt-4 max-w-2xl rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <summary className="flex cursor-pointer items-center gap-2 font-semibold text-slate-900">
        <FileSpreadsheet className="size-4 text-[#0279b8]" aria-hidden="true" />
        Nhập tài khoản hàng loạt từ file Excel (mật khẩu mặc định: 12345678)
      </summary>
      <div className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <NutTaiFile
            href="/api/admin/users/template"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="size-4" aria-hidden="true" />
            Tải file Excel mẫu (.xlsx)
          </NutTaiFile>
          <p className="text-xs text-slate-500">
            Hỗ trợ <strong>.xlsx</strong> và <strong>.csv</strong> (UTF-8, tối đa 5 MB). Cột: Họ tên, Email, Vai trò, Mật khẩu.
          </p>
        </div>

        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const file = fileRef.current?.files?.[0];
            if (!file) {
              setError("Vui lòng chọn file Excel/CSV trước khi nhập.");
              return;
            }
            setPending(true);
            setError(null);
            setResult(null);
            try {
              const fd = new FormData();
              fd.append("file", file);
              const res = await fetch("/api/admin/users/import", { method: "POST", body: fd });
              const data = (await res.json().catch(() => null)) as (ImportResult & { message?: string }) | null;
              if (!res.ok) {
                setError(data?.message ?? "Không thể nhập file tài khoản.");
                return;
              }
              setResult(data);
              if (fileRef.current) fileRef.current.value = "";
              if (data?.created.length) router.refresh();
            } catch {
              setError("Lỗi mạng khi gửi file.");
            } finally {
              setPending(false);
            }
          }}
        >
          <label className="block text-sm font-semibold text-slate-700">
            Chọn file Excel / CSV
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.csv"
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            <Upload className="size-4" aria-hidden="true" />
            {pending ? "Đang tạo tài khoản..." : "Nhập tài khoản (mặc định 12345678)"}
          </button>
        </form>

        <p role="alert" className="text-sm font-semibold text-stop empty:hidden">
          {error}
        </p>

        {result ? (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            <p className="font-bold text-slate-900">
              Hoàn tất: tạo thành công <span className="text-emerald-700">{result.created.length}</span> / {result.total} tài khoản
              {result.skipped.length ? ` · bỏ qua trùng ${result.skipped.length}` : ""}
              {result.errors.length ? ` · lỗi ${result.errors.length}` : ""}
              {" "}(mật khẩu mặc định: <code>{result.defaultPassword}</code>).
            </p>
            {result.skipped.length ? (
              <ul className="list-disc pl-5 text-xs text-amber-800">
                {result.skipped.map((s) => (
                  <li key={`skip-${s.row}-${s.email}`}>
                    Dòng {s.row} ({s.email}): {s.reason}
                  </li>
                ))}
              </ul>
            ) : null}
            {result.errors.length ? (
              <ul className="list-disc pl-5 text-xs text-rose-700">
                {result.errors.map((err) => (
                  <li key={`err-${err.row}-${err.email}`}>
                    Dòng {err.row} ({err.email || "trống"}): {err.reason}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </details>
  );
}
