import { Suspense } from "react";
import { trangChuCua, type Role, tenVaiTro } from "@/lib/roles";
import { yeuCauDangNhap } from "@/lib/session";
import { MenuChucNang } from "./menu-chuc-nang";
import { NutDangXuat } from "./logout-button";
import { ChuongThongBao } from "./notifications";

const menu = (role: Role, choKichHoat = false) => [
  ...(role === "STUDENT" && choKichHoat
    ? []
    : [
        {
          href: role === "STUDENT" ? "/student/dashboard" : role === "TEACHER" ? "/teacher/dashboard" : trangChuCua(role),
          label: "Tổng quan",
        },
      ]),
  ...(role === "ADMIN" || role === "CONSULTANT"
    ? [{ href: "/admin/registrations", label: "Hồ sơ đăng ký" }]
    : []),
  ...(role === "ADMIN"
    ? [
        { href: "/admin/users", label: "Tài khoản" },
        { href: "/admin/students", label: "Học viên" },
        { href: "/admin/teachers", label: "Giáo viên" },
        { href: "/admin/assignments", label: "Phân công" },
        { href: "/admin/courses", label: "Khóa học" },
        { href: "/admin/classes", label: "Lớp học" },
        { href: "/admin/learning-content", label: "Học liệu" },
        { href: "/admin/questions", label: "Câu hỏi, đề thi" },
        { href: "/admin/exam-results", label: "Kết quả thi thử" },
        { href: "/admin/teacher-requests", label: "Yêu cầu giáo viên" },
        { href: "/admin/theory-schedules", label: "Lịch lý thuyết" },
        { href: "/admin/driving-practice", label: "Lịch thực hành" },
        { href: "/admin/exam-sessions", label: "Kỳ thi" },
        { href: "/admin/vehicles", label: "Xe tập lái" },
        { href: "/admin/reports", label: "Báo cáo" },
        { href: "/admin/posts", label: "Bài viết" },
        { href: "/admin/faqs", label: "Câu hỏi thường gặp" },
        { href: "/admin/settings", label: "Thiết lập" },
        { href: "/admin/audit-logs", label: "Nhật ký thao tác" },
        { href: "/admin/dat/reports", label: "Báo cáo DAT" },
        { href: "/admin/dat/sessions", label: "Phiên DAT" },
        { href: "/admin/dat/imports", label: "Nhập dữ liệu DAT" },
        { href: "/admin/dat/devices", label: "Thiết bị DAT" },
        { href: "/admin/dat/providers", label: "Nguồn DAT" },
      ]
    : []),
  ...(role === "ADMIN" || role === "ACCOUNTANT" ? [{ href: "/admin/payments", label: "Học phí" }] : []),
  ...(role === "TEACHER"
    ? [
        { href: "/teacher/students", label: "Học viên của tôi" },
        { href: "/teacher/schedule", label: "Lịch dạy, lịch rảnh" },
        { href: "/teacher/driving-practice", label: "Ghi nhận buổi học" },
        { href: "/teacher/dat", label: "Tiến độ DAT" },
        { href: "/teacher/reports", label: "Báo cáo" },
        { href: "/teacher/requests", label: "Yêu cầu gửi Admin" },
      ]
    : []),
  ...(role === "STUDENT" && choKichHoat
    ? [{ href: "/student/payments", label: "Học phí" }]
    : role === "STUDENT"
    ? [
        { href: "/student/courses", label: "Khóa học" },
        { href: "/student/theory", label: "Tra cứu câu hỏi" },
        { href: "/student/practice-questions", label: "Ôn câu hỏi" },
        { href: "/student/top-50", label: "Top 50 câu hay sai" },
        { href: "/student/signs", label: "Biển báo" },
        { href: "/student/tips", label: "Mẹo ghi nhớ" },
        { href: "/student/exams", label: "Thi thử" },
        { href: "/student/exam-schedule", label: "Lịch thi" },
        { href: "/student/progress", label: "Tiến độ" },
        { href: "/student/schedule", label: "Lịch học" },
        { href: "/student/driving-practice", label: "Buổi đã tập" },
        { href: "/student/dat", label: "Tiến độ DAT" },
        { href: "/student/payments", label: "Học phí" },
        { href: "/student/profile", label: "Hồ sơ" },
      ]
    : []),
  { href: "/account/password", label: "Đổi mật khẩu" },
];

// Khung và nội dung tải song song: trang không phải chờ lượt kiểm tra đăng nhập của khung xong mới bắt đầu lấy dữ liệu.
async function KiemTraQuyen({ roles }: { roles: Role[] }) {
  await yeuCauDangNhap(...roles);
  return null;
}

async function ThanhBen({ roles }: { roles: Role[] }) {
  const user = await yeuCauDangNhap(...roles);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="font-extrabold">Lái xe Minh Huy</p>
        <ChuongThongBao role={user.role} />
      </div>
      <p className="mt-2 text-sm">{user.name}</p>
      <p className="text-sm text-marking">{tenVaiTro[user.role]}</p>
      <MenuChucNang items={menu(user.role, user.daKichHoat === false)} khoa={user.daKichHoat === false} />
      <div className="mt-4"><NutDangXuat /></div>
    </>
  );
}

// roles để trống = mọi vai trò đã đăng nhập
export function KhungCong({ roles = [], children }: { roles?: Role[]; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="bg-navy p-4 text-white md:sticky md:top-0 md:max-h-screen md:w-64 md:shrink-0 md:self-start md:overflow-y-auto">
        <Suspense fallback={<p className="font-extrabold">Lái xe Minh Huy</p>}>
          <ThanhBen roles={roles} />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Suspense fallback={<div aria-busy="true" />}>
          <KiemTraQuyen roles={roles} />
          {children}
        </Suspense>
      </main>
    </div>
  );
}
