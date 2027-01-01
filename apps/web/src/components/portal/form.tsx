"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

export const input = "mt-1 w-full rounded-md border border-asphalt/30 bg-white px-3 py-2";
export const button = "rounded-md bg-sign px-4 py-2 font-semibold text-white disabled:opacity-60";

export function Field({ label, type, ...props }: { label: string } & React.ComponentProps<"input">) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";

  return (
    <label className="block font-semibold">
      {label}
      {isPassword ? (
        <span className="relative mt-1 block">
          <input
            className="w-full rounded-md border border-asphalt/30 bg-white px-3 py-2 pr-10 font-normal"
            required
            type={showPassword ? "text" : "password"}
            {...props}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={showPassword}
            title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            className="absolute inset-y-0 right-0 inline-flex w-10 cursor-pointer items-center justify-center rounded-r-md text-slate-500 transition hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sign"
          >
            {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
          </button>
        </span>
      ) : (
        <input className={`${input} font-normal`} required type={type} {...props} />
      )}
    </label>
  );
}

// Form chung: khóa nút khi đang gửi, đọc lỗi cho trình đọc màn hình
export function Form({
  submit,
  onSubmit,
  children,
}: {
  submit: string;
  onSubmit: (data: Record<string, string>, form: HTMLFormElement) => Promise<string | null>;
  children: React.ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      method="post"
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        setPending(true);
        setError(null);
        setError(await onSubmit(Object.fromEntries(new FormData(form)) as Record<string, string>, form));
        setPending(false);
      }}
    >
      {children}
      <p role="alert" className="text-stop empty:hidden">{error}</p>
      <button type="submit" disabled={pending} className={button}>{submit}</button>
    </form>
  );
}
