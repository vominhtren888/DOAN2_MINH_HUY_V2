"use client";

import { Field, Form } from "@/components/portal/form";
import { Turnstile } from "@/components/turnstile";
import { trangChuCua, type User } from "@/lib/roles";
import { send } from "@/lib/send";

const VAI_TRO = [
  ["STUDENT", "Học viên"],
  ["TEACHER", "Giáo viên"],
  ["CONSULTANT", "Tư vấn viên"],
  ["ACCOUNTANT", "Kế toán"],
  ["ADMIN", "Quản trị"],
] as const;

export function FormDangNhap() {
  return (
    <Form
      submit="Đăng nhập"
      onSubmit={async ({ "cf-turnstile-response": captchaToken, ...data }) => {
        if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !captchaToken) return "Hãy hoàn tất ô xác minh rồi thử lại.";
        const error = await send("auth/login", { ...data, captchaToken });
        if (error) {
          window.turnstile?.reset(); // mỗi token chỉ dùng được một lần
          return error;
        }
        const me = (await (await fetch("/api/auth/me")).json()) as User;
        const nextUrl =
          me.role === "STUDENT"
            ? me.daKichHoat === false
              ? "/student/payments"
              : "/student/dashboard"
            : me.role === "TEACHER"
              ? "/teacher/dashboard"
              : trangChuCua(me.role);
        window.location.assign(nextUrl);
        return null;
      }}
    >
      <fieldset className="rounded-xl border border-sign/30 bg-mist p-3 font-semibold">
        <legend className="px-1 text-sm text-navy">Bạn đăng nhập với vai trò</legend>
        <div className="mt-2 grid grid-cols-4 gap-2 text-[13px] font-normal sm:grid-cols-6">
          {VAI_TRO.map(([value, label], i) => (
            <label
              key={value}
              className={`col-span-2 flex h-11 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-asphalt/30 bg-white px-2 text-center transition-colors hover:border-sign/60 has-[:checked]:border-sign has-[:checked]:bg-sign/10 has-[:checked]:font-semibold has-[:checked]:text-navy ${
                i === 3 ? "sm:col-start-2" : i === 4 ? "col-start-2 sm:col-start-4" : ""
              }`}
            >
              <input type="radio" name="portal" value={value} required className="shrink-0" />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Tên đăng nhập / Email" name="email" type="email" autoComplete="username" />
      <Field label="Mật khẩu" name="password" type="password" autoComplete="current-password" />
      <Turnstile />
    </Form>
  );
}
