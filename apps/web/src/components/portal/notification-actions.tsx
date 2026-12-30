"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowRight, Check, Copy, Eye, EyeOff } from "lucide-react";
import type { Targets } from "@/lib/cms";
import { dichDenThongBao } from "@/lib/notification-link";
import { tenVaiTro, type Role } from "@/lib/roles";
import { send } from "@/lib/send";
import { Field, Form, input } from "./form";

const select = `${input} font-normal`;

function MatKhauAnTrongThongBao({ value, compact }: { value: string; compact: boolean }) {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  return (
    <span
      className="mx-1 inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 align-middle font-mono text-xs font-bold text-[#0b3c59]"
      onClick={(e) => e.stopPropagation()}
    >
      <span className="select-all">{visible ? value : "••••••"}</span>
      <button
        type="button"
        aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        title={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setVisible((v) => !v);
        }}
        className="inline-flex cursor-pointer items-center justify-center rounded p-0.5 text-[#0279b8] hover:bg-sky-100"
      >
        {visible ? <EyeOff className="size-3.5" aria-hidden="true" /> : <Eye className="size-3.5" aria-hidden="true" />}
      </button>
      {!compact ? (
        <button
          type="button"
          aria-label="Sao chép mật khẩu"
          title="Sao chép mật khẩu"
          onClick={async (e) => {
            e.stopPropagation();
            e.preventDefault();
            await navigator.clipboard?.writeText(value).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
          className="inline-flex cursor-pointer items-center justify-center rounded p-0.5 text-slate-600 hover:bg-sky-100 hover:text-slate-900"
        >
          {copied ? <Check className="size-3.5 text-emerald-700" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
        </button>
      ) : null}
    </span>
  );
}

export function NoiDungThongBao({ body, compact = false }: { body: string; compact?: boolean }) {
  const regex = /\[\[PW:([^\]]+)\]\]/g;
  if (!regex.test(body)) {
    return <>{body}</>;
  }
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  regex.lastIndex = 0;
  let key = 0;
  while ((match = regex.exec(body)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<span key={`t-${key++}`}>{body.slice(lastIndex, match.index)}</span>);
    }
    parts.push(<MatKhauAnTrongThongBao key={`p-${key++}`} value={match[1]} compact={compact} />);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < body.length) {
    parts.push(<span key={`t-${key++}`}>{body.slice(lastIndex)}</span>);
  }
  return <>{parts}</>;
}

export function MucThongBaoBamDuoc({
  id,
  role,
  title,
  body,
  isRead,
  className = "",
  children,
}: {
  id: number;
  role: Role;
  title: string;
  body: string;
  isRead: boolean;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [navigating, setNavigating] = useState(false);
  const dest = dichDenThongBao(role, title, body);

  async function navigate(el: HTMLElement) {
    if (navigating) return;
    setNavigating(true);
    // Đóng popup chuông <details> nếu thông báo nằm trong dropdown
    const details = el.closest("details");
    if (details) details.removeAttribute("open");
    if (!isRead) {
      await send(`notifications/${id}/read`).catch(() => null);
    }
    router.push(dest.href);
    router.refresh();
    setNavigating(false);
  }

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button, a")) return;
    void navigate(e.currentTarget);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button, a")) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      void navigate(e.currentTarget);
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-disabled={navigating}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`group block w-full cursor-pointer text-left transition-all ${className}`}
    >
      {children}
      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#0279b8] group-hover:underline">
        {navigating ? "Đang mở..." : dest.label}
        <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </div>
  );
}

export function DanhDauDaDoc({
  id,
  all = false,
  className = "cursor-pointer font-semibold text-sign underline disabled:opacity-50",
}: {
  id?: number;
  all?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      className={className}
      onClick={async () => {
        if (pending) return;
        setPending(true);
        const err = await send(all ? "notifications/read-all" : `notifications/${id}/read`);
        setPending(false);
        if (!err) router.refresh();
      }}
    >
      {pending ? "Đang xử lý..." : all ? "Đánh dấu đã đọc tất cả" : "Đánh dấu đã đọc"}
    </button>
  );
}

// Admin: toàn hệ thống, theo vai trò, theo lớp, chọn học viên. Giáo viên: chỉ học viên mình phụ trách.
export function FormGuiThongBao({ targets, admin }: { targets: Targets; admin: boolean }) {
  const router = useRouter();
  const [target, setTarget] = useState(admin ? "ALL" : "STUDENTS");
  const [result, setResult] = useState("");
  if (!admin && !targets.students.length) return <p className="mt-4">Bạn chưa phụ trách học viên nào.</p>;
  return (
    <Form
      submit="Gửi thông báo"
      onSubmit={async (d, form) => {
        setResult("");
        const enrollmentIds = new FormData(form).getAll("enrollmentIds").map(Number);
        if (target === "STUDENTS" && !enrollmentIds.length) return "Chọn ít nhất một học viên.";
        const error = await send("notifications", {
          title: d.title.trim(),
          body: d.body.trim(),
          target,
          ...(target === "ROLE" ? { role: d.role } : {}),
          ...(target === "CLASS" ? { classId: Number(d.classId) } : {}),
          ...(target === "STUDENTS" ? { enrollmentIds } : {}),
          email: d.email === "on",
        });
        if (!error) {
          form.reset();
          setResult("Đã gửi.");
          router.refresh();
        }
        return error;
      }}
    >
      <Field label="Tiêu đề" name="title" minLength={3} maxLength={150} />
      <label className="block font-semibold">
        Nội dung
        <textarea name="body" required minLength={3} maxLength={5000} className={`${select} min-h-28`} />
      </label>
      {admin ? (
        <label className="block font-semibold">
          Gửi tới
          <select value={target} onChange={(e) => setTarget(e.target.value)} className={select}>
            <option value="ALL">Toàn hệ thống</option>
            <option value="ROLE">Theo vai trò</option>
            <option value="CLASS">Theo lớp</option>
            <option value="STUDENTS">Chọn học viên</option>
          </select>
        </label>
      ) : null}
      {target === "ROLE" ? (
        <label className="block font-semibold">
          Vai trò
          <select name="role" className={select}>
            {(Object.keys(tenVaiTro) as Role[]).map((r) => (
              <option key={r} value={r}>{tenVaiTro[r]}</option>
            ))}
          </select>
        </label>
      ) : null}
      {target === "CLASS" ? (
        targets.classes.length ? (
          <label className="block font-semibold">
            Lớp
            <select name="classId" className={select}>
              {targets.classes.map((c) => (
                <option key={c.id} value={c.id}>{c.code} - {c.name}</option>
              ))}
            </select>
          </label>
        ) : (
          <p>Chưa có lớp nào.</p>
        )
      ) : null}
      {target === "STUDENTS" ? (
        <fieldset className="max-h-64 overflow-y-auto rounded-md border border-asphalt/20 p-3">
          <legend className="font-semibold">Học viên</legend>
          {targets.students.map((s) => (
            <label key={s.id} className="flex items-center gap-2 py-1">
              <input type="checkbox" name="enrollmentIds" value={s.id} defaultChecked={!admin} className="size-5" />
              {s.name}
            </label>
          ))}
        </fieldset>
      ) : null}
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" name="email" className="size-5" />
        Gửi thêm email (nếu máy chủ đã cấu hình email)
      </label>
      <p role="status" className="text-go empty:hidden">{result}</p>
    </Form>
  );
}
