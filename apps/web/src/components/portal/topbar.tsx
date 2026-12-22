"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, ClipboardCheck, CreditCard, FileSpreadsheet, HelpCircle, TrendingUp } from "lucide-react";
import type { Role } from "@/lib/roles";
import type { MenuItem } from "./menu-chuc-nang";

export function TopbarPortal({
  items,
  role,
  choKichHoat = false,
  bell,
}: {
  items: MenuItem[];
  role: Role;
  choKichHoat?: boolean;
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
        <p className="text-xs capitalize text-slate-500">{today}</p>
      </div>
      <div className="flex items-center gap-2">
        {role === "TEACHER" ? (
          <div className="hidden items-center gap-2 sm:flex">
            <Link
              href="/teacher/driving-practice"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ClipboardCheck className="size-3.5 text-sky-600" aria-hidden="true" />
              Ghi nhận buổi học
            </Link>
            <Link
              href="/teacher/dat"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0279b8] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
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
                  Tiến độ bản thân
                </Link>
                <Link
                  href="/student/practice-questions"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <HelpCircle className="size-3.5 text-sky-600" aria-hidden="true" />
                  Ôn 600 câu
                </Link>
                <Link
                  href="/student/exams"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0279b8] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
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
