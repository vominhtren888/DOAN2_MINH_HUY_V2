"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck,
  CalendarClock,
  Car,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  Database,
  FileSpreadsheet,
  FileText,
  Gauge,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  Lightbulb,
  MessageSquarePlus,
  Newspaper,
  Palette,
  Route,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  Signpost,
  TrendingUp,
  UserCheck,
  UserCircle,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type MenuItem = { href: string; label: string; icon?: string; badge?: number };
export type MenuGroup = { title: string; icon?: string; defaultOpen?: boolean; items: MenuItem[] };

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  bell: Bell,
  users: Users,
  calendar: Calendar,
  calendarCheck: CalendarCheck,
  clipboardCheck: ClipboardCheck,
  route: Route,
  barChart: BarChart3,
  messageSquare: MessageSquarePlus,
  key: KeyRound,
  bookOpen: BookOpen,
  search: Search,
  helpCircle: HelpCircle,
  shieldAlert: ShieldAlert,
  signpost: Signpost,
  lightbulb: Lightbulb,
  award: Award,
  calendarClock: CalendarClock,
  trendingUp: TrendingUp,
  car: Car,
  creditCard: CreditCard,
  userCircle: UserCircle,
  fileText: FileText,
  userCheck: UserCheck,
  usersRound: UsersRound,
  clipboardList: ClipboardList,
  wallet: Wallet,
  newspaper: Newspaper,
  palette: Palette,
  settings: Settings,
  scrollText: ScrollText,
  database: Database,
  fileSpreadsheet: FileSpreadsheet,
  activity: Activity,
  gauge: Gauge,
};

function renderIcon(name: string | undefined, active: boolean) {
  const Icon = (name && ICONS[name]) || LayoutDashboard;
  return <Icon className={`size-4 shrink-0 ${active ? "text-navy" : "text-[var(--theme-sidebar-muted)] opacity-85"}`} strokeWidth={2} aria-hidden="true" />;
}

// Mục đang mở: href dài nhất khớp đường dẫn hiện tại (vd /admin/dat/reports không làm sáng /admin/dat)
// khoa: học viên chờ kích hoạt, trang nào ngoài menu (kể cả trang không gọi API) đều đưa về mục đầu (Học phí)
export function MenuChucNang({
  items,
  groups,
  khoa = false,
}: {
  items: MenuItem[];
  groups?: MenuGroup[];
  khoa?: boolean;
}) {
  const path = usePathname();
  const router = useRouter();
  const duocPhep =
    items.some((i) => path === i.href || path.startsWith(`${i.href}/`)) ||
    path === "/student/notifications" ||
    path.startsWith("/student/notifications/");
  useEffect(() => {
    if (khoa && !duocPhep && items[0]) router.replace(items[0].href);
  }, [khoa, duocPhep, items, router]);

  const dangMo = items
    .filter((i) => path === i.href || path.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const displayGroups: MenuGroup[] = groups?.length ? groups : [{ title: "", defaultOpen: true, items }];

  // Nhóm có trang đang mở luôn được bung sẵn; người dùng có thể bấm tiêu đề nhóm để thu gọn/mở rộng
  const [openMap, setOpenMap] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    displayGroups.forEach((g, idx) => {
      const key = g.title || String(idx);
      const hasActive = g.items.some((i) => i.href === dangMo);
      init[key] = hasActive || g.defaultOpen !== false;
    });
    return init;
  });

  const [prevDangMo, setPrevDangMo] = useState(dangMo);
  if (dangMo !== prevDangMo) {
    setPrevDangMo(dangMo);
    const activeGroup = displayGroups.find((g) => g.items.some((i) => i.href === dangMo));
    if (activeGroup) {
      const idx = displayGroups.indexOf(activeGroup);
      const key = activeGroup.title || String(idx);
      if (!openMap[key]) {
        setOpenMap((prev) => ({ ...prev, [key]: true }));
      }
    }
  }

  const toggleGroup = (key: string) =>
    setOpenMap((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <nav aria-label="Chức năng" className="mt-4 min-h-0 flex-1 md:overflow-y-auto md:pr-1">
      {/* Thanh cuộn ngang gọn cho di động */}
      <ul className="flex gap-1 overflow-x-auto pb-1 md:hidden">
        {items.map((item) => {
          const mo = item.href === dangMo;
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                prefetch={false}
                aria-current={mo ? "page" : undefined}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg border-l-[3px] px-3 py-2 text-sm font-medium transition-colors ${
                  mo
                    ? "border-marking bg-white font-semibold text-navy shadow-sm"
                    : "border-transparent text-sky-50/90 hover:bg-white/10 hover:text-white"
                }`}
              >
                {renderIcon(item.icon, mo)}
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="rounded-full bg-[var(--theme-sidebar-badge-bg)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--theme-sidebar-badge-fg)]">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Danh sách gom nhóm có thể đóng/mở gọn gàng trên màn hình lớn */}
      <div className="hidden space-y-2 md:block">
        {displayGroups.map((group, gIdx) => {
          const key = group.title || String(gIdx);
          const hasActive = group.items.some((i) => i.href === dangMo);
          const isOpen = group.title ? Boolean(openMap[key]) : true;

          return (
            <div key={key} className="rounded-xl bg-white/[0.04] p-1.5 ring-1 ring-white/[0.06]">
              {group.title ? (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleGroup(key)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold tracking-wider uppercase transition-colors ${
                    hasActive ? "text-white" : "text-[var(--theme-sidebar-muted)] opacity-85 hover:bg-white/5 hover:text-white hover:opacity-100"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate">{group.title}</span>
                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white/90">
                      {group.items.length}
                    </span>
                  </span>
                  <ChevronDown
                    className={`size-4 shrink-0 text-[var(--theme-sidebar-muted)] opacity-80 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
              ) : null}

              {isOpen ? (
                <ul className="mt-1 space-y-0.5">
                  {group.items.map((item) => {
                    const mo = item.href === dangMo;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          prefetch={false}
                          onMouseEnter={() => router.prefetch(item.href)}
                          onFocus={() => router.prefetch(item.href)}
                          aria-current={mo ? "page" : undefined}
                          className={`group flex items-center gap-2.5 whitespace-nowrap rounded-lg border-l-[3px] px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                            mo
                              ? "border-marking bg-white font-semibold text-navy shadow-sm"
                              : "border-transparent text-sky-50/90 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          {renderIcon(item.icon, mo)}
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                          {item.badge && item.badge > 0 ? (
                            <span
                              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                                mo
                                  ? "bg-[var(--theme-sidebar-badge-bg)] text-[var(--theme-sidebar-badge-fg)]"
                                  : "bg-[var(--theme-sidebar-badge-bg)] text-[var(--theme-sidebar-badge-fg)]"
                              }`}
                            >
                              {item.badge}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
