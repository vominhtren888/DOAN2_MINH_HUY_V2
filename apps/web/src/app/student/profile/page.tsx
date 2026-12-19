import { FormDoiMatKhau } from "@/app/account/password/password-form";
import { DanhSachGiayTo } from "@/components/student/groupa";
import type { BoGiayTo } from "@/lib/groupa";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";

export default async function HoSoHocVien() {
  taiTruoc("student/documents");
  const user = await yeuCauDangNhap("STUDENT");
  const docs = await layDuLieuXacThuc<BoGiayTo[]>("student/documents");
  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-extrabold">Hồ sơ của tôi</h1>
      <dl className="mt-4 space-y-1">
        <div><dt className="inline font-semibold">Họ tên: </dt><dd className="inline">{user.name}</dd></div>
        <div><dt className="inline font-semibold">Email đăng nhập: </dt><dd className="inline break-all">{user.email}</dd></div>
      </dl>
      <p className="mt-2 text-sm">Muốn đổi họ tên hoặc email, hãy liên hệ trung tâm.</p>
      <section className="mt-6" aria-labelledby="ho-so">
        <h2 id="ho-so" className="text-xl font-bold">Checklist hồ sơ cá nhân</h2>
        <p className="text-sm">Bạn tự đánh dấu khi đã nộp giấy tờ; trung tâm kiểm tra và xác minh.</p>
        <DanhSachGiayTo sets={docs} />
      </section>
      <details className="mt-6 rounded-md border border-asphalt/20 bg-white p-4">
        <summary className="cursor-pointer py-1 font-semibold">Đổi mật khẩu</summary>
        <div className="mt-4"><FormDoiMatKhau /></div>
      </details>
    </div>
  );
}
