import { DanhSachDatLich, DoiSoatTapThem, FormDatLichThem } from "@/components/student/groupa";
import { getSiteInfo, gearbox } from "@/lib/api";
import type { Booking } from "@/lib/groupa";
import type { Overview } from "@/lib/student";
import { layDuLieuXacThuc } from "@/lib/session";

export default async function DangKyGioSaHinh({
  searchParams,
}: {
  searchParams: Promise<{ orderCode?: string; cancel?: string }>;
}) {
  const sp = await searchParams;
  const [bookings, overview, info] = await Promise.all([
    layDuLieuXacThuc<Booking[]>("student/extra-bookings"),
    layDuLieuXacThuc<Overview[]>("student/overview"),
    getSiteInfo(),
  ]);

  const rateB = Number(info.extra_practice_fee_b?.replace(/\D/g, "") || info.extra_practice_fee?.replace(/\D/g, "")) || 400000;
  const rateC1 = Number(info.extra_practice_fee_c1?.replace(/\D/g, "") || info.extra_practice_fee?.replace(/\D/g, "")) || 500000;

  const courses = overview
    .filter((c) => c.status === "STUDYING")
    .map((c) => {
      const code = c.registration.course.licenseClassCode;
      return {
        id: c.id,
        code,
        label: `Hạng ${code}, ${gearbox[c.registration.course.transmission].toLowerCase()}`,
        rate: code === "C1" ? rateC1 : rateB,
      };
    });

  const activeCodes = Array.from(new Set(courses.map((c) => c.code)));
  const showB = activeCodes.length === 0 || activeCodes.includes("B");
  const showC1 = activeCodes.length === 0 || activeCodes.includes("C1");
  const bothShown = showB && showC1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Đăng ký chạy thêm giờ sa hình</h1>
        <p className="mt-1 text-sm text-slate-600">
          Gửi yêu cầu đăng ký tập thêm trên sân sa hình cho Admin duyệt (sau khi gửi sẽ <strong>chờ Admin duyệt, không thể tự hủy đơn</strong>).
          Khi Admin duyệt và chọn xe rảnh, bạn có <strong>15 phút đếm ngược</strong> để <strong>thanh toán PayOS 2.000đ (mức demo)</strong> ngay tại trang này;
          thanh toán thành công lịch sẽ tự động đưa lên <strong>Thời khóa biểu</strong>, nếu quá 15 phút chưa thanh toán đơn sẽ tự động hủy.
        </p>
      </div>

      {sp.orderCode ? <DoiSoatTapThem orderCode={sp.orderCode} cancelled={sp.cancel === "1"} /> : null}

      <div className={`grid gap-4 ${bothShown ? "sm:grid-cols-2" : "max-w-md"}`}>
        {showB ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Đơn giá Hạng B</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {rateB.toLocaleString("vi-VN")}đ <span className="text-sm font-medium text-slate-600">/ giờ</span>
            </p>
            <p className="mt-1 text-xs font-semibold text-sky-800">Phí thanh toán online PayOS: 2.000đ (mức demo)</p>
          </div>
        ) : null}
        {showC1 ? (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Đơn giá Hạng C1</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {rateC1.toLocaleString("vi-VN")}đ <span className="text-sm font-medium text-slate-600">/ giờ</span>
            </p>
            <p className="mt-1 text-xs font-semibold text-indigo-800">Phí thanh toán online PayOS: 2.000đ (mức demo)</p>
          </div>
        ) : null}
      </div>

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm" aria-labelledby="form-sa-hinh">
        <h2 id="form-sa-hinh" className="text-lg font-bold text-slate-900">Gửi yêu cầu đăng ký</h2>
        <FormDatLichThem courses={courses} rate={courses[0]?.rate ?? rateB} />
      </section>

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm" aria-labelledby="ds-don">
        <h2 id="ds-don" className="text-lg font-bold text-slate-900">Danh sách yêu cầu &amp; Thanh toán PayOS</h2>
        <DanhSachDatLich rows={bookings} />
      </section>
    </div>
  );
}
