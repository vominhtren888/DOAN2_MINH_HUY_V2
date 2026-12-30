import Link from "next/link";
import { type DatLichQuanTri, when } from "@/lib/groupa";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { DuyetDatLich } from "./extra-bookings";

export default async function TrangDuyetTapThemSaHinh() {
  taiTruoc("admin/extra-bookings");
  await yeuCauDangNhap("ADMIN");

  const bookings = await layDuLieuXacThuc<DatLichQuanTri[]>("admin/extra-bookings");

  const pendingBookings = bookings.filter((b) => b.status === "PENDING");
  const awaitingPaymentBookings = bookings.filter((b) => b.status === "AWAITING_PAYMENT");
  const approvedBookings = bookings.filter((b) => b.status === "APPROVED");
  const closedBookings = bookings.filter((b) => b.status === "REJECTED" || b.status === "CANCELLED");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Duyệt tập thêm sa hình
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kiểm tra điều kiện 4 chiều thời gian thực, lọc xe rảnh đúng hạng/hộp số, tự khóa nút Duyệt khi hết xe.
            Khi Admin duyệt sẽ giữ xe, tạo phí phát sinh và gửi yêu cầu thanh toán PayOS (2.000đ demo, hạn 15 phút) cho học viên;
            học viên thanh toán thành công lịch sẽ tự động đưa lên Thời khóa biểu, quá 15 phút đơn tự động hủy.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link
            href="/admin/schedules"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Mở Xếp lịch dạy và học
          </Link>
          <Link
            href="/admin/schedule-requests"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Duyệt đăng ký lịch dạy GV
          </Link>
        </div>
      </div>

      {/* KPI tổng quan */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-bold uppercase text-amber-800">Chờ duyệt</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-900">{pendingBookings.length}</p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
          <p className="text-xs font-bold uppercase text-sky-800">Chờ HV thanh toán (15p)</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-900">{awaitingPaymentBookings.length}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-bold uppercase text-emerald-800">Đã thanh toán &amp; Lên lịch</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">{approvedBookings.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase text-slate-600">Từ chối / Hết hạn</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-800">{closedBookings.length}</p>
        </div>
      </div>

      {/* Danh sách đơn chờ duyệt */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm" aria-labelledby="cho-duyet">
        <div className="border-b border-slate-100 pb-3">
          <h2 id="cho-duyet" className="text-lg font-extrabold text-slate-900">
            Đơn đăng ký tập thêm sa hình chờ duyệt ({pendingBookings.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Bấm <strong>Kiểm tra điều kiện</strong> để đối chiếu lịch học viên, chọn giáo viên rảnh đi theo chạy sa hình (không bắt buộc GV phụ trách), khung ngày khóa học và lọc xe rảnh đúng hạng/hộp số trước khi duyệt.
          </p>
        </div>
        {pendingBookings.length ? (
          <ul className="mt-4 space-y-3">
            {pendingBookings.map((b) => (
              <li key={b.id} id={`don-${b.id}`} className="rounded-xl border border-amber-300 bg-amber-50/25 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">
                    #{b.id} · {b.enrollment.student.user.name} — {when(b.startsAt)} ({b.hours} giờ ·{" "}
                    {b.amount.toLocaleString("vi-VN")}đ)
                  </p>
                  {b.teacher ? (
                    <span className="text-xs font-semibold text-slate-600">
                      GV phụ trách: {b.teacher.user.name}
                    </span>
                  ) : null}
                </div>
                {b.studentNote ? (
                  <p className="mt-1 text-xs text-slate-600">Ghi chú học viên: {b.studentNote}</p>
                ) : null}
                <div className="mt-3">
                  <DuyetDatLich b={b} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-slate-500">Hiện không có đơn tập thêm sa hình nào đang chờ duyệt.</p>
        )}
      </section>

      {/* Lịch sử các đơn đã xử lý */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm" aria-labelledby="lich-su">
        <h2 id="lich-su" className="text-lg font-extrabold text-slate-900">
          Đơn chờ thanh toán &amp; Lịch sử xử lý ({awaitingPaymentBookings.length + approvedBookings.length + closedBookings.length})
        </h2>
        {awaitingPaymentBookings.length + approvedBookings.length + closedBookings.length > 0 ? (
          <ul className="mt-4 space-y-2.5">
            {[...awaitingPaymentBookings, ...approvedBookings, ...closedBookings].map((b) => (
              <li key={b.id} id={`don-${b.id}`} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">
                    #{b.id} · {b.enrollment.student.user.name} — {when(b.startsAt)} ({b.hours} giờ ·{" "}
                    {b.amount.toLocaleString("vi-VN")}đ)
                  </p>
                  {b.teacher ? (
                    <span className="text-xs text-slate-600">GV: {b.teacher.user.name}</span>
                  ) : null}
                </div>
                {b.studentNote ? (
                  <p className="mt-0.5 text-xs text-slate-600">Ghi chú học viên: {b.studentNote}</p>
                ) : null}
                <div className="mt-2">
                  <DuyetDatLich b={b} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-slate-500">Chưa có đơn nào được xử lý.</p>
        )}
      </section>
    </div>
  );
}
