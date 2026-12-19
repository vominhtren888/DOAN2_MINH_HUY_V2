"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { button, input } from "@/components/portal/form";
import { NutTaiFile } from "@/components/portal/tai-file";

type PreviewRow = {
  line: number;
  identifier: string;
  enrollmentId: number | null;
  studentName: string | null;
  studentCode: string | null;
  date: string | null;
  distanceKm: number | null;
  dayHours: number | null;
  nightHours: number | null;
  note: string;
  status: "VALID" | "DUPLICATE" | "ERROR";
  error?: string;
};

type PreviewResult = {
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  errorCount: number;
  errors: { line: number; message: string }[];
  rows: PreviewRow[];
};

const statusLabel: Record<PreviewRow["status"], string> = {
  VALID: "Hợp lệ",
  DUPLICATE: "Trùng lặp",
  ERROR: "Lỗi",
};

const statusClass: Record<PreviewRow["status"], string> = {
  VALID: "text-go font-semibold",
  DUPLICATE: "text-asphalt/70 font-semibold",
  ERROR: "text-stop font-semibold",
};

export function NhapDatHangLoat({
  controlledOpen,
  hideButtons = false,
}: {
  controlledOpen?: boolean;
  hideButtons?: boolean;
} = {}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = setInternalOpen;
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const runStep = async (step: "preview" | "commit") => {
    const file = selectedFile;
    if (!file) {
      setError("Vui lòng chọn file Excel (.xlsx) hoặc .csv trước.");
      return;
    }
    setPending(true);
    setError(null);
    if (step === "preview") setSuccess(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/dat/bulk-import?step=${step}`, {
        method: "POST",
        body: fd,
      });
      const json = (await res.json().catch(() => ({}))) as Partial<PreviewResult> & {
        message?: string;
        importedRows?: number;
      };
      if (!res.ok) {
        setError(json.message ?? "Không xử lý được file DAT.");
        return;
      }
      if (step === "preview") {
        setPreview(json as PreviewResult);
      } else {
        setSuccess(
          `Đã nhập thành công ${json.importedRows ?? 0} phiên DAT (trùng ${json.duplicateRows ?? 0}, lỗi ${json.errorCount ?? 0}). Tiến độ học viên đã được cập nhật ngay.`,
        );
        setPreview(null);
        setSelectedFile(null);
        if (fileRef.current) fileRef.current.value = "";
        router.refresh();
      }
    } catch {
      setError("Không kết nối được máy chủ.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={hideButtons ? "" : "mt-4"}>
      {hideButtons ? null : (
        <div className="flex flex-wrap gap-2">
          <NutTaiFile
            href="/api/dat/template"
            className="inline-flex min-h-11 items-center rounded-md border border-sign bg-white px-4 py-2 font-semibold text-sign hover:bg-sign/5"
          >
            Tải file Excel mẫu (.xlsx)
          </NutTaiFile>
          <button
            type="button"
            className="min-h-11 rounded-md border border-navy bg-navy px-4 py-2 font-semibold text-white hover:opacity-95"
            aria-expanded={open}
            onClick={() => {
              setOpen((v) => !v);
              setError(null);
            }}
          >
            {open ? "Đóng nhập Excel hàng loạt" : "Nhập DAT bằng Excel"}
          </button>
        </div>
      )}

      {success ? (
        <p role="status" className="mt-3 rounded-md border border-go bg-go/10 p-3 font-semibold text-go">
          {success}
        </p>
      ) : null}

      {open ? (
        <section
          aria-label="Nhập DAT hàng loạt từ Excel"
          className="mt-4 rounded-lg border-2 border-sign/30 bg-white p-4 sm:p-6"
        >
          <h2 className="text-lg font-bold text-navy">Nhập DAT hàng loạt từ file Excel</h2>
          <p className="mt-1 text-sm text-asphalt/80">
            Hỗ trợ file <strong>.xlsx</strong> và <strong>.csv</strong> (UTF-8, tối đa 5 MB). Hệ thống sẽ kiểm tra từng
            dòng và hiển thị xem trước trước khi ghi trực tiếp vào tiến độ DAT.
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="block font-semibold">
              Chọn file Excel / CSV
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.csv"
                className={`${input} mt-1 max-w-sm bg-white font-normal`}
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setPreview(null);
                  setError(null);
                  setSuccess(null);
                }}
              />
            </label>
            <button
              type="button"
              className={button}
              disabled={pending || !selectedFile}
              onClick={() => runStep("preview")}
            >
              {pending && !preview ? "Đang kiểm tra..." : "Xem trước & kiểm tra"}
            </button>
          </div>

          {error ? (
            <p role="alert" className="mt-3 rounded-md border border-stop bg-stop/10 p-3 font-semibold text-stop">
              {error}
            </p>
          ) : null}

          {preview ? (
            <div className="mt-5 space-y-4">
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-asphalt/20 p-3">
                  <dt className="text-xs text-asphalt/70">Tổng dòng</dt>
                  <dd className="text-lg font-bold">{preview.totalRows}</dd>
                </div>
                <div className="rounded-md border border-go/40 bg-go/5 p-3">
                  <dt className="text-xs text-go">Hợp lệ</dt>
                  <dd className="text-lg font-bold text-go">{preview.validRows}</dd>
                </div>
                <div className="rounded-md border border-asphalt/20 p-3">
                  <dt className="text-xs text-asphalt/70">Trùng lặp (bỏ qua)</dt>
                  <dd className="text-lg font-bold">{preview.duplicateRows}</dd>
                </div>
                <div className="rounded-md border border-stop/40 bg-stop/5 p-3">
                  <dt className="text-xs text-stop">Lỗi</dt>
                  <dd className="text-lg font-bold text-stop">{preview.errorCount}</dd>
                </div>
              </dl>

              {preview.errors.length > 0 ? (
                <div className="rounded-md border border-stop/40 bg-stop/5 p-3">
                  <h3 className="font-bold text-stop">Chi tiết dòng lỗi ({preview.errors.length})</h3>
                  <ul className="mt-1 list-disc pl-5 text-sm text-asphalt">
                    {preview.errors.map((e, i) => (
                      <li key={`${e.line}-${i}`}>
                        <strong>Dòng {e.line}:</strong> {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-navy">
                      <th className="p-2">Dòng</th>
                      <th className="p-2">Mã / Email</th>
                      <th className="p-2">Học viên</th>
                      <th className="p-2">Ngày chạy</th>
                      <th className="p-2">Km</th>
                      <th className="p-2">Giờ ngày</th>
                      <th className="p-2">Giờ đêm</th>
                      <th className="p-2">Ghi chú</th>
                      <th className="p-2">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((r) => (
                      <tr key={r.line} className="border-b border-asphalt/20 align-top">
                        <td className="p-2">{r.line}</td>
                        <td className="p-2">{r.identifier}</td>
                        <td className="p-2">
                          {r.studentName ? (
                            <>
                              <span className="font-semibold">{r.studentName}</span>
                              {r.studentCode ? <span className="block text-xs text-asphalt/70">{r.studentCode}</span> : null}
                            </>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="p-2">{r.date ?? "-"}</td>
                        <td className="p-2">{r.distanceKm ?? "-"}</td>
                        <td className="p-2">{r.dayHours ?? "-"}</td>
                        <td className="p-2">{r.nightHours ?? "-"}</td>
                        <td className="p-2">{r.note || "-"}</td>
                        <td className="p-2">
                          <span className={statusClass[r.status]}>{statusLabel[r.status]}</span>
                          {r.error ? <p className="text-xs text-stop">{r.error}</p> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="min-h-11 rounded-md bg-go px-5 py-2 font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  disabled={pending || preview.validRows === 0}
                  onClick={() => runStep("commit")}
                >
                  {pending ? "Đang lưu..." : `Xác nhận nhập ${preview.validRows} dòng hợp lệ`}
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-md border border-asphalt/30 px-4 py-2 font-semibold"
                  disabled={pending}
                  onClick={() => setPreview(null)}
                >
                  Hủy xem trước
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
