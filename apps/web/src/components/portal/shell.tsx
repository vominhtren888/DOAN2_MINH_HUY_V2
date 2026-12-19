import { Suspense } from "react";
import { Car } from "lucide-react";
import { trangChuCua, type Role, tenVaiTro } from "@/lib/roles";
import { yeuCauDangNhap } from "@/lib/session";
import { MenuChucNang, type MenuGroup, type MenuItem } from "./menu-chuc-nang";
import { NutDangXuat } from "./logout-button";
import { ChuongThongBao } from "./notifications";
import { TopbarPortal } from "./topbar";

function menuGroupsFor(role: Role, choKichHoat = false): MenuGroup[] {
  const overviewHref = role === "STUDENT" ? "/student/dashboard" : role === "TEACHER" ? "/teacher/dashboard" : trangChuCua(role);

  if (role === "TEACHER") {
    return [
      {
        title: "Giảng dạy",
        items: [
          { href: overviewHref, label: "Tổng quan", icon: "dashboard" },
          { href: "/teacher/students", label: "Học viên của tôi", icon: "users" },
          { href: "/teacher/schedule", label: "Lịch dạy, lịch rảnh", icon: "calendar" },
          { href: "/teacher/driving-practice", label: "Ghi nhận buổi học", icon: "clipboardCheck" },
          { href: "/teacher/dat", label: "Tiến độ DAT", icon: "route" },
        ],
      },
      {
        title: "Quản trị & Báo cáo",
        items: [
          { href: "/teacher/reports", label: "Báo cáo", icon: "barChart" },
          { href: "/teacher/requests", label: "Yêu cầu gửi Admin", icon: "messageSquare" },
        ],
      },
      {
        title: "Tài khoản",
        items: [{ href: "/account/password", label: "Đổi mật khẩu", icon: "key" }],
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
        title: "Học tập",
        items: [
          { href: overviewHref, label: "Tổng quan", icon: "dashboard" },
          { href: "/student/courses", label: "Khóa học", icon: "bookOpen" },
          { href: "/student/theory", label: "Tra cứu câu hỏi", icon: "search" },
          { href: "/student/practice-questions", label: "Ôn câu hỏi", icon: "helpCircle" },
          { href: "/student/top-50", label: "Top 50 câu hay sai", icon: "shieldAlert" },
          { href: "/student/signs", label: "Biển báo", icon: "signpost" },
          { href: "/student/tips", label: "Mẹo ghi nhớ", icon: "lightbulb" },
          { href: "/student/exams", label: "Thi thử", icon: "award" },
          { href: "/student/exam-schedule", label: "Lịch thi", icon: "calendarClock" },
          { href: "/student/progress", label: "Tiến độ", icon: "trendingUp" },
          { href: "/student/schedule", label: "Lịch học", icon: "calendar" },
          { href: "/student/driving-practice", label: "Buổi đã tập", icon: "car" },
          { href: "/student/dat", label: "Tiến độ DAT", icon: "route" },
        ],
      },
      {
        title: "Hồ sơ & Học phí",
        items: [
          { href: "/student/payments", label: "Học phí", icon: "creditCard" },
          { href: "/student/profile", label: "Hồ sơ", icon: "userCircle" },
        ],
      },
      {
        title: "Tài khoản",
        items: [{ href: "/account/password", label: "Đổi mật khẩu", icon: "key" }],
      },
    ];
  }

  const adminItems: MenuItem[] = [
    { href: overviewHref, label: "Tổng quan", icon: "dashboard" },
    ...(role === "ADMIN" || role === "CONSULTANT"
      ? [{ href: "/admin/registrations", label: "Hồ sơ đăng ký", icon: "fileText" }]
      : []),
    ...(role === "ADMIN"
      ? [
          { href: "/admin/users", label: "Tài khoản", icon: "userCheck" },
          { href: "/admin/students", label: "Học viên", icon: "users" },
          { href: "/admin/teachers", label: "Giáo viên", icon: "usersRound" },
          { href: "/admin/assignments", label: "Phân công", icon: "clipboardList" },
          { href: "/admin/courses", label: "Khóa học", icon: "bookOpen" },
          { href: "/admin/classes", label: "Lớp học", icon: "usersRound" },
          { href: "/admin/learning-content", label: "Học liệu", icon: "fileText" },
          { href: "/admin/questions", label: "Câu hỏi, đề thi", icon: "helpCircle" },
          { href: "/admin/exam-results", label: "Kết quả thi thử", icon: "award" },
          { href: "/admin/teacher-requests", label: "Yêu cầu giáo viên", icon: "messageSquare" },
          { href: "/admin/theory-schedules", label: "Lịch lý thuyết", icon: "calendar" },
          { href: "/admin/driving-practice", label: "Lịch thực hành", icon: "car" },
          { href: "/admin/exam-sessions", label: "Kỳ thi", icon: "calendarClock" },
          { href: "/admin/vehicles", label: "Xe tập lái", icon: "car" },
          { href: "/admin/reports", label: "Báo cáo", icon: "barChart" },
          { href: "/admin/posts", label: "Bài viết", icon: "newspaper" },
          { href: "/admin/faqs", label: "Câu hỏi thường gặp", icon: "helpCircle" },
          { href: "/admin/settings", label: "Thiết lập", icon: "settings" },
          { href: "/admin/audit-logs", label: "Nhật ký thao tác", icon: "scrollText" },
          { href: "/admin/dat/reports", label: "Báo cáo DAT", icon: "route" },
          { href: "/admin/dat/sessions", label: "Phiên DAT", icon: "activity" },
          { href: "/admin/dat/imports", label: "Nhập dữ liệu DAT", icon: "fileSpreadsheet" },
          { href: "/admin/dat/devices", label: "Thiết bị DAT", icon: "gauge" },
          { href: "/admin/dat/providers", label: "Nguồn DAT", icon: "database" },
        ]
      : []),
    ...(role === "ADMIN" || role === "ACCOUNTANT"
      ? [{ href: "/admin/payments", label: "Học phí", icon: "wallet" }]
      : []),
  ];

  return [
    { title: "Quản lý", items: adminItems },
    { title: "Tài khoản", items: [{ href: "/account/password", label: "Đổi mật khẩu", icon: "key" }] },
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
  const groups = menuGroupsFor(user.role, user.daKichHoat === false);
  const flat = groups.flatMap((g) => g.items);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-9 items-center justify-center rounded-lg bg-sky-500/20 text-sky-200 ring-1 ring-sky-300/30">
            <Car className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-extrabold leading-tight tracking-tight text-white">Lái xe Minh Huy</p>
            <p className="text-[11px] text-sky-200/70">Hệ thống đào tạo</p>
          </div>
        </div>
        <div className="md:hidden">
          <ChuongThongBao role={user.role} />
        </div>
      </div>

      <div className="mt-4 flex shrink-0 items-center gap-3 rounded-xl bg-white/8 p-2.5 ring-1 ring-white/10">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-marking text-xs font-extrabold text-navy shadow-sm">
          {initials(user.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{user.name}</p>
          <span className="mt-0.5 inline-block rounded-full bg-sky-400/20 px-2 py-0.5 text-[10px] font-semibold text-sky-100 ring-1 ring-sky-300/25">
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
  const user = await yeuCauDangNhap(...roles);
  const flat = menuGroupsFor(user.role, user.daKichHoat === false).flatMap((g) => g.items);
  return (
    <TopbarPortal
      items={flat}
      role={user.role}
      choKichHoat={user.daKichHoat === false}
      bell={<ChuongThongBao role={user.role} light />}
    />
  );
}

// roles để trống = mọi vai trò đã đăng nhập
export function KhungCong({ roles = [], children }: { roles?: Role[]; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-slate-50 md:flex-row">
      <aside className="bg-gradient-to-b from-[#0b3c59] to-[#082f49] p-4 text-white shadow-lg md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:self-start md:overflow-hidden print:hidden">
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
