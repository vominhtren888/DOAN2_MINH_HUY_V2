"use client";

import { useState } from "react";
import { CheckCircle2, Clock, KeyRound } from "lucide-react";

export type PendingResetInfo = {
  id: number;
  note: string | null;
  createdAt: string;
};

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

export function XinCapLaiMatKhau({ initialPending }: { initialPending: PendingResetInfo | null }) {
  const [pending, setPending] = useState<PendingResetInfo | null>(initialPending);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);

  async function guiYeuCau() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/account/password-reset-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const j = (await res.json()) as {
        message?: string;
        pending?: PendingResetInfo;
      };
      if (j.pending) setPending(j.pending);
      if (!res.ok) {
        setMsg({ text: j.message ?? "Không gửi được yêu cầu. Vui lòng thử lại.", err: res.status !== 409 });
        return;
      }
      setNote("");
      setMsg({ text: j.message ?? "Đã gửi yêu cầu cấp lại mật khẩu cho quản trị viên." });
    } catch {
      setMsg({ text: "Lỗi kết nối máy chủ. Vui lòng thử lại.", err: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-slate-50/80 p-5">
      <div className="flex items-start gap-2.5">
        <KeyRound className="mt-0.5 size-5 shrink-0 text-[#0279b8]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold text-slate-900">Quên mật khẩu cũ?</h2>
          <p className="mt-1 text-sm text-slate-600">
            Nếu không nhớ mật khẩu hiện tại, hãy gửi yêu cầu để quản trị viên cấp lại mật khẩu mới cho tài khoản của bạn.
          </p>

          {pending ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950">
              <Clock className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold">Đã gửi yêu cầu cấp lại mật khẩu</p>
                <p className="text-xs text-amber-900">
                  Thời gian gửi: {fmtDateTimeVi(pending.createdAt)}. Vui lòng chờ quản trị viên xử lý hoặc liên hệ trực tiếp trung tâm để nhận mật khẩu mới.
                </p>
                {pending.note ? (
                  <p className="text-xs text-amber-900">
                    Ghi chú của bạn: <span className="font-semibold">{pending.note}</span>
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <label className="block text-sm font-semibold text-slate-700">
                Ghi chú thêm (không bắt buộc)
                <input
                  type="text"
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ví dụ: SĐT liên hệ hoặc lý do cần cấp lại..."
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => void guiYeuCau()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#0279b8] bg-white px-4 py-2 text-sm font-bold text-[#0279b8] hover:bg-sky-50 disabled:opacity-50"
              >
                <KeyRound className="size-4" aria-hidden="true" />
                {busy ? "Đang gửi yêu cầu..." : "Xin cấp lại mật khẩu"}
              </button>
            </div>
          )}

          {msg ? (
            <p
              role={msg.err ? "alert" : "status"}
              className={`mt-3 flex items-center gap-1.5 text-sm font-semibold ${
                msg.err ? "text-red-700" : "text-emerald-700"
              }`}
            >
              {!msg.err ? <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> : null}
              <span>{msg.text}</span>
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
