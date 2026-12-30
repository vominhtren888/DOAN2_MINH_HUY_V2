import Link from "next/link";
import { type Status } from "@/lib/admissions";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { DanhSachHoSoDangKy, type RegistrationListItem } from "./registrations-table";

type List = {
  items: RegistrationListItem[];
  counts: Partial<Record<Status, number>>;
};

export default async function TrangHoSoDangKy() {
  taiTruoc("admissions/registrations");
  await yeuCauDangNhap("ADMIN");

  const { items, counts } = await layDuLieuXacThuc<List>("admissions/registrations");
  const pendingCount = (counts.NEW ?? 0) + (counts.CONSULTED ?? 0) + (counts.DOCUMENTS_PENDING ?? 0);
  const docsReceivedCount = counts.DOCUMENTS_RECEIVED ?? 0;
  const enrolledCount = (counts.APPROVED ?? 0) + (counts.ASSIGNED ?? 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Hồ sơ đăng ký</h1>
          <p className="mt-1 text-sm text-slate-500">
            Xử lý hồ sơ đăng ký học lái xe, kiểm tra trùng CCCD, xác minh 3 loại giấy tờ, phê duyệt hồ sơ và cấp tài khoản/ghi danh khóa học.
          </p>
        </div>
        <Link
          href="/admin/students"
          className="rounded-lg bg-[#0b3c59] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
        >
          Tạo học viên trực tiếp →
        </Link>
      </div>

      {/* Tổng quan trạng thái hồ sơ */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
          <p className="text-xs font-bold uppercase text-sky-800">Tổng hồ sơ</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-900">{items.length}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-bold uppercase text-amber-800">Mới đăng ký</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-900">{pendingCount}</p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
          <p className="text-xs font-bold uppercase text-indigo-800">Đã nộp đủ hồ sơ</p>
          <p className="mt-1 text-2xl font-extrabold text-indigo-900">{docsReceivedCount}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-bold uppercase text-emerald-800">Đã đăng ký và học</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">{enrolledCount}</p>
        </div>
      </div>

      {/* Danh sách hồ sơ đăng ký kèm bộ lọc */}
      <DanhSachHoSoDangKy items={items} />
    </div>
  );
}
