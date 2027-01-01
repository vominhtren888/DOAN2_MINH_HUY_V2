"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, CreditCard, FileSpreadsheet, TrendingUp } from "lucide-react";
import { NutGiaoDienLe } from "@/components/holiday/admin-theme-switcher";
import { NutXemLaiHieuUng } from "@/components/holiday/holiday-replay-button";
import { HOLIDAY_THEMES, type ResolvedHoliday } from "@/lib/holiday-theme";
import type { Role } from "@/lib/roles";
import type { MenuItem } from "./menu-chuc-nang";

export function TopbarPortal({
  items,
  role,
  choKichHoat = false,
  holiday,
  bell,
}: {
  items: MenuItem[];
  role: Role;
  choKichHoat?: boolean;
  holiday?: ResolvedHoliday;
  bell?: React.ReactNode;
}) {
  const path = usePathname();
  const active = items
    .filter((i) => path === i.href || path.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];

  const today = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur md:px-8 print:hidden">
      <div className="min-w-0">
        <p className="truncate text-base font-bold text-slate-900">{active?.label ?? "Cổng quản trị"}</p>
        <p className="text-xs capitalize text-slate-500" suppressHydrationWarning>{today}</p>
      </div>
      <div className="flex items-center gap-2">
        {holiday && holiday.activeTheme !== "default" ? (
          <div className="hidden items-center gap-2 rounded-full border border-sign/20 bg-mist px-3 py-1 xl:flex">
            <span className="max-w-60 truncate text-[11px] font-semibold text-navy">
              {HOLIDAY_THEMES[holiday.activeTheme].shortName}: {holiday.greeting}
            </span>
            <NutXemLaiHieuUng
              theme={holiday.activeTheme}
              label="Hiệu ứng"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-sign px-2 py-0.5 text-[10px] font-bold text-white hover:opacity-90"
            />
          </div>
        ) : null}
        {role === "ADMIN" && holiday ? <NutGiaoDienLe holiday={holiday} /> : null}
        {role === "TEACHER" ? (
          <div className="hidden items-center gap-2 sm:flex">
            <Link
              href="/teacher/dat"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sign px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
            >
              <FileSpreadsheet className="size-3.5" aria-hidden="true" />
              Tiến độ DAT
            </Link>
          </div>
        ) : null}
        {role === "STUDENT" ? (
          <div className="hidden items-center gap-2 sm:flex">
            {choKichHoat ? (
              <Link
                href="/student/payments"
                className="inline-flex items-center gap-1.5 rounded-lg bg-stop px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
              >
                <CreditCard className="size-3.5" aria-hidden="true" />
                Thanh toán học phí
              </Link>
            ) : (
              <>
                <Link
                  href="/student/progress"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <TrendingUp className="size-3.5 text-emerald-600" aria-hidden="true" />
                  Tiến độ &amp; DAT
                </Link>
                <Link
                  href="/student/exams"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sign px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                >
                  <Award className="size-3.5" aria-hidden="true" />
                  Thi thử
                </Link>
              </>
            )}
          </div>
        ) : null}
        {bell}
      </div>
    </header>
  );
}
