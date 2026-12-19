"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarClock,
  Car,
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

export type MenuItem = { href: string; label: string; icon?: string };
export type MenuGroup = { title: string; items: MenuItem[] };

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  users: Users,
  calendar: Calendar,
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
  settings: Settings,
  scrollText: ScrollText,
  database: Database,
  fileSpreadsheet: FileSpreadsheet,
  activity: Activity,
  gauge: Gauge,
};

function renderIcon(name: string | undefined, active: boolean) {
  const Icon = (name && ICONS[name]) || LayoutDashboard;
  return <Icon className={`size-4 shrink-0 ${active ? "text-navy" : "text-sky-200/80"}`} strokeWidth={2} aria-hidden="true" />;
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
  const duocPhep = items.some((i) => path === i.href || path.startsWith(`${i.href}/`));
  useEffect(() => {
    if (khoa && !duocPhep && items[0]) router.replace(items[0].href);
  }, [khoa, duocPhep, items, router]);
  const dangMo = items
    .filter((i) => path === i.href || path.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const displayGroups: MenuGroup[] = groups?.length ? groups : [{ title: "", items }];

  return (
    <nav aria-label="Chức năng" className="mt-4 min-h-0 flex-1 md:overflow-y-auto md:pr-1">
      <div className="flex gap-2 overflow-x-auto pb-1 md:block md:space-y-5 md:overflow-visible md:pb-0">
        {displayGroups.map((group, gIdx) => (
          <div key={group.title || gIdx} className="flex shrink-0 items-center gap-1 md:block">
            {group.title ? (
              <p className="mb-1.5 hidden px-3 text-[11px] font-semibold tracking-wider text-sky-200/60 uppercase md:block">
                {group.title}
              </p>
            ) : null}
            <ul className="flex gap-1 md:block md:space-y-0.5">
              {group.items.map((item) => {
                const mo = item.href === dangMo;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch
                      onMouseEnter={() => router.prefetch(item.href)}
                      onFocus={() => router.prefetch(item.href)}
                      aria-current={mo ? "page" : undefined}
                      className={`group flex items-center gap-2.5 whitespace-nowrap rounded-lg border-l-[3px] px-3 py-2 text-sm font-medium transition-colors ${
                        mo
                          ? "border-marking bg-white font-semibold text-navy shadow-sm"
                          : "border-transparent text-sky-50/90 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {renderIcon(item.icon, mo)}
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
