import { Suspense } from "react";
import { Car } from "lucide-react";
import { getSiteInfo } from "@/lib/api";
import { resolveActiveHoliday } from "@/lib/holiday-theme";
import { trangChuCua, type Role, tenVaiTro } from "@/lib/roles";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { DongBoThoiGianThuc } from "./live-sync";
import { MenuChucNang, type MenuGroup } from "./menu-chuc-nang";
import { NutDangXuat } from "./logout-button";
import { ChuongThongBao } from "./notifications";
import { TopbarPortal } from "./topbar";

function menuGroupsFor(
  role: Role,
  choKichHoat = false,
  pendingScheduleRequests = 0,
  pendingExtraPractice = 0,
): MenuGroup[] {
  const overviewHref = role === "STUDENT" ? "/student/dashboard" : role === "TEACHER" ? "/teacher/dashboard" : trangChuCua(role);

  if (role === "TEACHER") {
    return [
      {
        title: "Giảng dạy",
        items: [
          { href: overviewHref, label: "Tổng quan", icon: "dashboard" },
          { href: "/teacher/students", label: "Học viên của tôi", icon: "users" },
          { href: "/teacher/schedule", label: "Thời khóa biểu", icon: "calendar" },
          { href: "/teacher/schedule-requests", label: "Đăng ký lịch dạy", icon: "calendarCheck" },
          { href: "/teacher/dat", label: "Tiến độ DAT", icon: "route" },
        ],
      },
      {
        title: "Tài khoản",
        items: [
          { href: "/teacher/notifications", label: "Thông báo", icon: "bell" },
          { href: "/account/password", label: "Đổi mật khẩu", icon: "key" },
        ],
      },
    ];
  }

  if (role === "STUDENT") {
    if (choKichHoat) {
      return [
        {
          title: "Hồ sơ & Học phí",
          items: [{ href: "/student/payments", label: "Học phí", icon: "creditCard" }],
        },
        {
          title: "Tài khoản",
          items: [{ href: "/account/password", label: "Đổi mật khẩu", icon: "key" }],
        },
      ];
    }
    return [
      {
        title: "Tổng quan & Lịch trình",
        defaultOpen: true,
        items: [
          { href: overviewHref, label: "Tổng quan", icon: "dashboard" },
          { href: "/student/courses", label: "Khóa học hiện tại", icon: "bookOpen" },
          { href: "/student/progress", label: "Tiến độ & Chạy DAT", icon: "trendingUp" },
          { href: "/student/schedule", label: "Lịch học", icon: "calendar" },
          { href: "/student/exam-schedule", label: "Lịch thi", icon: "calendarClock" },
        ],
      },
      {
        title: "Thi thử & Thực hành",
        defaultOpen: true,
        items: [
          { href: "/student/exams", label: "Thi thử 20 đề", icon: "award" },
          { href: "/student/extra-practice", label: "Đăng ký giờ sa hình", icon: "car" },
        ],
      },
      {
        title: "Học phí & Tài khoản",
        defaultOpen: true,
        items: [
          { href: "/student/payments", label: "Học phí", icon: "creditCard" },
          { href: "/account/password", label: "Đổi mật khẩu", icon: "key" },
        ],
      },
    ];
  }

  return [
    {
      title: "Điều hành & Tuyển sinh",
      items: [
        { href: overviewHref, label: "Tổng quan", icon: "dashboard" },
        { href: "/admin/notifications", label: "Thông báo", icon: "bell" },
        { href: "/admin/registrations", label: "Hồ sơ đăng ký", icon: "fileText" },
        { href: "/admin/students", label: "Quản lý học viên", icon: "users" },
        { href: "/admin/teachers", label: "Quản lý giáo viên", icon: "usersRound" },
        { href: "/admin/courses", label: "Khóa học & Phân công GV", icon: "bookOpen" },
        { href: "/admin/assignments", label: "Chi tiết phân công GV", icon: "clipboardList" },
      ],
    },
    {
      title: "Lịch trình, Kỳ thi & Tài chính",
      items: [
        {
          href: "/admin/schedule-requests",
          label: "Duyệt lịch & Nghỉ phép",
          icon: "calendarCheck",
          badge: pendingScheduleRequests,
        },
        {
          href: "/admin/extra-practice-requests",
          label: "Duyệt tập thêm sa hình",
          icon: "clipboardCheck",
          badge: pendingExtraPractice,
        },
        { href: "/admin/schedules", label: "Xếp lịch dạy và học", icon: "calendar" },
        { href: "/admin/exam-sessions", label: "Quản lý kỳ thi", icon: "calendarClock" },
        { href: "/admin/retake-students", label: "Thi trượt & Dời khóa", icon: "shieldAlert" },
        { href: "/admin/vehicles", label: "Xe tập lái", icon: "car" },
        { href: "/admin/payments", label: "Học phí & Hóa đơn", icon: "wallet" },
      ],
    },
    {
      title: "Tài khoản",
      items: [
        { href: "/admin/theme", label: "Giao diện ngày lễ", icon: "palette" },
        { href: "/account/password", label: "Đổi mật khẩu", icon: "key" },
      ],
    },
  ];
}

function initials(name: string): string {
  const clean = name.replace(/\[[^\]]*\]/g, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (!parts.length) return "MH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// Khung và nội dung tải song song: trang không phải chờ lượt kiểm tra đăng nhập của khung xong mới bắt đầu lấy dữ liệu.
async function KiemTraQuyen({ roles }: { roles: Role[] }) {
  await yeuCauDangNhap(...roles);
  return null;
}

async function ThanhBen({ roles }: { roles: Role[] }) {
  const user = await yeuCauDangNhap(...roles);
  // 1 round-trip RPC gộp duy nhất cho toàn bộ badge Admin (giảm tải mọi trang Admin)
  let pendingScheduleRequests = 0;
  let pendingExtraPractice = 0;
  if (user.role === "ADMIN") {
    const counts = await layDuLieuXacThuc<{
      scheduleRequests: number;
      extraPractice: number;
      leaveRequests: number;
      rescheduleRequests: number;
    }>("admin/pending-counts").catch(() => null);
    if (counts) {
      pendingScheduleRequests =
        (counts.scheduleRequests ?? 0) + (counts.leaveRequests ?? 0) + (counts.rescheduleRequests ?? 0);
      pendingExtraPractice = counts.extraPractice ?? 0;
    } else {
      const [sr, ep] = await Promise.all([
        layDuLieuXacThuc<number>("admin/schedule-requests/pending-count").catch(() => 0),
        layDuLieuXacThuc<number>("admin/extra-bookings/pending-count").catch(() => 0),
      ]);
      pendingScheduleRequests = sr;
      pendingExtraPractice = ep;
    }
  }
  const groups = menuGroupsFor(
    user.role,
    user.daKichHoat === false,
    pendingScheduleRequests,
    pendingExtraPractice,
  );
  const flat = groups.flatMap((g) => g.items);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-9 items-center justify-center rounded-lg bg-white/12 text-[var(--theme-sidebar-muted)] ring-1 ring-white/25">
            <Car className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-extrabold leading-tight tracking-tight text-white">Lái xe Minh Huy</p>
            <p className="text-[11px] text-[var(--theme-sidebar-muted)] opacity-85">Hệ thống đào tạo</p>
          </div>
        </div>
        <div className="md:hidden">
          <ChuongThongBao role={user.role} />
        </div>
      </div>

      <div className="mt-4 flex shrink-0 items-center gap-3 rounded-xl bg-white/8 p-2.5 ring-1 ring-white/10">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--theme-sidebar-badge-bg)] text-xs font-extrabold text-[var(--theme-sidebar-badge-fg)] shadow-sm">
          {initials(user.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{user.name}</p>
          <span className="mt-0.5 inline-block rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white ring-1 ring-white/20">
            {tenVaiTro[user.role]}
          </span>
        </div>
      </div>

      <MenuChucNang items={flat} groups={groups} khoa={user.daKichHoat === false} />

      <div className="mt-4 shrink-0 border-t border-white/10 pt-3 md:mt-auto">
        <NutDangXuat />
      </div>
    </div>
  );
}

async function ThanhTren({ roles }: { roles: Role[] }) {
  const [user, info] = await Promise.all([yeuCauDangNhap(...roles), getSiteInfo()]);
  const flat = menuGroupsFor(user.role, user.daKichHoat === false).flatMap((g) => g.items);
  const holiday = resolveActiveHoliday(info);
  return (
    <TopbarPortal
      items={flat}
      role={user.role}
      choKichHoat={user.daKichHoat === false}
      holiday={holiday}
      bell={<ChuongThongBao role={user.role} light />}
    />
  );
}

// roles để trống = mọi vai trò đã đăng nhập
export function KhungCong({ roles = [], children }: { roles?: Role[]; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-slate-50 md:flex-row">
      <DongBoThoiGianThuc />
      <aside className="bg-gradient-to-b from-[var(--theme-sidebar-from)] to-[var(--theme-sidebar-to)] p-4 text-white shadow-lg md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:self-start md:overflow-hidden print:hidden">
        <Suspense fallback={<p className="font-extrabold text-white">Lái xe Minh Huy</p>}>
          <ThanhBen roles={roles} />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col bg-slate-50">
        <Suspense fallback={<div className="h-[60px] border-b border-slate-200/80 bg-white print:hidden" />}>
          <ThanhTren roles={roles} />
        </Suspense>
        <main className="min-w-0 flex-1 p-4 md:p-6 lg:p-8">
          {/* Không bọc Suspense: khi đổi trang, giữ trang cũ tới lúc trang mới có dữ liệu, không chớp khoảng trắng */}
          <Suspense>
            <KiemTraQuyen roles={roles} />
          </Suspense>
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
