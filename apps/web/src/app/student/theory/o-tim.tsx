"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

// Gửi bằng điều hướng mềm (router.push) để không tải lại cả trang
export function OTim({ q, hang, top }: { q: string; hang: string; top: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <form
      role="search"
      className="mt-3 flex max-w-2xl gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const p = new URLSearchParams();
        const v = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        if (v) p.set("q", v);
        if (hang) p.set("hang", hang);
        if (top) p.set("top", "1");
        start(() => router.push(`/student/theory?${p}`));
      }}
    >
      <input type="search" name="q" defaultValue={q} maxLength={100} aria-label="Từ khóa" placeholder="Nhập từ khóa trong câu hỏi hoặc đáp án" className="flex-1 rounded-md border border-asphalt/30 bg-white px-3 py-3" />
      <button type="submit" disabled={pending} className="rounded-md bg-navy px-5 py-3 font-semibold text-white disabled:opacity-60">{pending ? "Đang tìm…" : "Tìm"}</button>
    </form>
  );
}
