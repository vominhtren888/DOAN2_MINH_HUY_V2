"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  Check,
  Flame,
  Flag,
  Flower2,
  GraduationCap,
  Heart,
  Landmark,
  MoonStar,
  Palette,
  Snowflake,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import {
  HOLIDAY_ORDER,
  HOLIDAY_THEMES,
  type HolidayMode,
  type HolidayThemeId,
  type HolidayThemeMeta,
  type ResolvedHoliday,
} from "@/lib/holiday-theme";
import { send } from "@/lib/send";
import { triggerHolidayIntroReplay } from "./holiday-theme-layer";

const HOLIDAY_ICON_MAP: Record<HolidayThemeMeta["icon"], LucideIcon> = {
  palette: Palette,
  sparkles: Sparkles,
  flame: Flame,
  heart: Heart,
  flower2: Flower2,
  landmark: Landmark,
  flag: Flag,
  moonStar: MoonStar,
  graduationCap: GraduationCap,
  snowflake: Snowflake,
};

export function HolidayIcon({ name, className = "size-4" }: { name: HolidayThemeMeta["icon"]; className?: string }) {
  const Icon = HOLIDAY_ICON_MAP[name] ?? Palette;
  return <Icon className={className} aria-hidden="true" />;
}

/** Nút chuyển nhanh giao diện ngày lễ ngay trên thanh trên cùng của Admin. */
export function NutGiaoDienLe({ holiday }: { holiday: ResolvedHoliday }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const activeMeta = HOLIDAY_THEMES[holiday.activeTheme];

  const applyTheme = async (mode: HolidayMode, theme?: HolidayThemeId) => {
    setSaving(true);
    setFeedback("");
    const body = mode === "auto" ? { mode: "auto" } : { mode: "manual", theme: theme ?? "default" };
    const err = await send("admin/cms/theme", body, "PUT");
    setSaving(false);
    if (err) {
      setFeedback(err);
      return;
    }
    const target = mode === "auto" ? holiday.autoMatch.theme : (theme ?? "default");
    router.refresh();
    setOpen(false);
    if (target !== "default") {
      window.setTimeout(() => triggerHolidayIntroReplay(target), 120);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setFeedback("");
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Đổi giao diện ngày lễ cho toàn web"
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-navy shadow-xs transition hover:border-sign hover:bg-mist"
      >
        <span
          className="inline-block size-2.5 shrink-0 rounded-full ring-1 ring-black/15"
          style={{ backgroundColor: activeMeta.colors.sign }}
          aria-hidden="true"
        />
        <Palette className="size-3.5 text-sign" aria-hidden="true" />
        <span className="hidden sm:inline">{activeMeta.shortName}</span>
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Chọn nhanh giao diện ngày lễ"
          className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-black/5"
        >
          <div className="border-b border-slate-100 bg-mist/70 px-3.5 py-2.5">
            <p className="text-xs font-extrabold text-navy">Giao diện ngày lễ</p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              {holiday.mode === "auto"
                ? `Đang bật Tự động (${holiday.autoMatch.label})`
                : `Đang chọn thủ công: ${activeMeta.name}`}
            </p>
          </div>

          <div className="p-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void applyTheme("auto")}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                holiday.mode === "auto"
                  ? "bg-mist text-navy ring-1 ring-sign/30"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <CalendarClock className="size-4 shrink-0 text-sign" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Tự động theo lịch VN</span>
                <span className="block truncate text-[10px] font-normal text-slate-500">
                  Hôm nay: {holiday.autoMatch.label}
                </span>
              </span>
              {holiday.mode === "auto" ? <Check className="size-4 shrink-0 text-sign" aria-hidden="true" /> : null}
            </button>
          </div>

          <div className="max-h-64 space-y-0.5 overflow-y-auto border-t border-slate-100 p-2">
            {HOLIDAY_ORDER.map((id) => {
              const item = HOLIDAY_THEMES[id];
              const isSelected = holiday.mode === "manual" && holiday.manualTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={saving}
                  onClick={() => void applyTheme("manual", id)}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                    isSelected ? "bg-mist font-bold text-navy ring-1 ring-sign/25" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-md text-white shadow-xs"
                    style={{ backgroundColor: item.colors.sign }}
                    aria-hidden="true"
                  >
                    <HolidayIcon name={item.icon} className="size-3" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  {isSelected ? <Check className="size-3.5 shrink-0 text-sign" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>

          {feedback ? <p className="px-3 pb-2 text-[11px] font-medium text-stop">{feedback}</p> : null}

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-3 py-2">
            {holiday.activeTheme !== "default" ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  triggerHolidayIntroReplay(holiday.activeTheme);
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-sign hover:underline"
              >
                <Sparkles className="size-3" aria-hidden="true" />
                Xem thử hiệu ứng
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">Ngày thường</span>
            )}
            <Link
              href="/admin/theme"
              onClick={() => setOpen(false)}
              className="text-[11px] font-bold text-navy hover:underline"
            >
              Tùy chỉnh đầy đủ
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
