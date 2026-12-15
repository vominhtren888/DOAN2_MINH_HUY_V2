"use client";

import { useEffect, useRef } from "react";

const nut =
  "absolute top-1/2 z-10 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-2xl font-extrabold text-sign shadow-md hover:bg-white";

/** Trượt ngang bằng scroll-snap của trình duyệt; hai nút chỉ cuộn thêm một khung. */
export function Carousel({ label, className, auto, interval = 4500, children }: { label: string; className?: string; auto?: boolean; interval?: number; children: React.ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const end = el.scrollWidth - el.clientWidth;
    // Hết đầu này thì quay về đầu kia
    const next = el.scrollLeft + dir * el.clientWidth;
    el.scrollTo({ left: next > end + 1 ? 0 : next < -1 ? end : next, behavior: "smooth" });
  };
  // Tự trượt; dừng khi đang trỏ chuột, đang dùng bàn phím hoặc máy yêu cầu giảm chuyển động
  useEffect(() => {
    if (!auto || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      if (!track.current?.parentElement?.matches(":hover, :focus-within")) scroll(1);
    }, interval);
    return () => clearInterval(timer);
  }, [auto, interval]);
  return (
    <div className="relative" role="region" aria-label={label}>
      <ul ref={track} tabIndex={0} className={`flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] ${className ?? ""}`}>
        {children}
      </ul>
      <button type="button" aria-label="Ảnh trước" onClick={() => scroll(-1)} className={`${nut} left-2`}>‹</button>
      <button type="button" aria-label="Ảnh sau" onClick={() => scroll(1)} className={`${nut} right-2`}>›</button>
    </div>
  );
}
