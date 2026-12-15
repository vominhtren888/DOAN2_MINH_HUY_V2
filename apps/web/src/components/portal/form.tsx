"use client";

import { useState } from "react";

export const input = "mt-1 w-full rounded-md border border-asphalt/30 bg-white px-3 py-2";
export const button = "rounded-md bg-sign px-4 py-2 font-semibold text-white disabled:opacity-60";

export function Field({ label, ...props }: { label: string } & React.ComponentProps<"input">) {
  return (
    <label className="block font-semibold">
      {label}
      <input className={`${input} font-normal`} required {...props} />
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
