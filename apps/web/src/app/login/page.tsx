import type { Metadata } from "next";
import Link from "next/link";
import { FormDangNhap } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập", robots: { index: false } };

export default function TrangDangNhap() {
  return (
    <main className="mx-auto w-full max-w-[520px] px-4 py-12 sm:py-16">
      <div className="rounded-2xl border-2 border-sign/30 bg-white p-6 shadow-lg sm:p-8">
        <h1 className="text-center text-3xl font-extrabold text-navy">Đăng nhập</h1>
        <p className="mt-2 text-center text-sm text-asphalt/80">Dùng tên đăng nhập (email) và mật khẩu do trung tâm cấp.</p>
        <div className="mt-6">
          <FormDangNhap />
        </div>
        <p className="mt-6 text-center text-sm">Chưa có tài khoản hoặc quên mật khẩu: liên hệ trung tâm để được cấp lại.</p>
      </div>
      <p className="mt-6 text-center"><Link href="/" className="font-semibold text-sign underline">Về trang chủ</Link></p>
    </main>
  );
}
