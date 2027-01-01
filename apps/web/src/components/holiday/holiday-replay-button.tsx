"use client";

import { Sparkles } from "lucide-react";
import type { HolidayThemeId } from "@/lib/holiday-theme";
import { triggerHolidayIntroReplay } from "./holiday-theme-layer";

export function NutXemLaiHieuUng({
  theme,
  label = "Xem hiệu ứng",
  className = "",
}: {
  theme: HolidayThemeId;
  label?: string;
  className?: string;
}) {
  if (theme === "default") return null;
  return (
    <button
      type="button"
      onClick={() => triggerHolidayIntroReplay(theme)}
      className={
        className ||
        "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:bg-white/25 print:hidden"
      }
    >
      <Sparkles className="size-3" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
