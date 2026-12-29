import Link from "next/link";
import { type Course, courseName, dateTime, type Status, tenTrangThai } from "@/lib/admissions";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";

type List = {
  items: {
    id: number;
    code: string;
    fullName: string;
    phone: string;
    status: Status;
    createdAt: string;
    course: Course;
  }[];
  counts: Partial<Record<Status, number>>;
};

export default async function TrangHoSoDangKy() {
  taiTruoc("admissions/registrations");
  await yeuCauDangNhap("ADMIN");

  const { items, counts } = await layDuLieuXacThuc<List>("admissions/registrations");
  const pendingCount = (counts.NEW ?? 0) + (counts.DOCUMENTS_PENDING ?? 0);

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
          <p className="text-xs font-bold uppercase text-amber-800">Mới / Chờ giấy tờ</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-900">{pendingCount}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-bold uppercase text-emerald-800">Đã duyệt</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">{counts.APPROVED ?? 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase text-slate-600">Đã xếp lớp</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{counts.ASSIGNED ?? 0}</p>
        </div>
      </div>

      {/* Danh sách hồ sơ đăng ký */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-base font-extrabold text-slate-900">
          Danh sách hồ sơ đăng ký ({items.length})
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Bấm vào mã hồ sơ để giải mã CCCD, kiểm tra trùng, xác minh 3 loại giấy tờ, duyệt và cấp tài khoản/xếp khóa.
        </p>
        {items.length ? (
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5">Mã hồ sơ</th>
                  <th scope="col" className="px-3.5 py-2.5">Họ tên</th>
                  <th scope="col" className="px-3.5 py-2.5">Số điện thoại</th>
                  <th scope="col" className="px-3.5 py-2.5">Khóa quan tâm</th>
                  <th scope="col" className="px-3.5 py-2.5">Trạng thái</th>
                  <th scope="col" className="px-3.5 py-2.5">Ngày gửi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {items.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5">
                      <Link href={`/admin/registrations/${r.id}`} className="font-bold text-[#0279b8] underline">
                        {r.code}
                      </Link>
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">{r.fullName}</td>
                    <td className="px-3.5 py-2.5 text-slate-700">{r.phone}</td>
                    <td className="px-3.5 py-2.5 text-xs text-slate-700">{courseName(r.course)}</td>
                    <td className="px-3.5 py-2.5 text-xs font-semibold text-slate-700">{tenTrangThai[r.status]}</td>
                    <td className="px-3.5 py-2.5 text-xs text-slate-500">{dateTime(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">Chưa có hồ sơ đăng ký nào.</p>
        )}
      </section>
    </div>
  );
}
