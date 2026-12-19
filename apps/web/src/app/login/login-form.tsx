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
        <div className="mt-2 flex flex-wrap justify-center gap-2 text-[13px] font-normal">
          {VAI_TRO.map(([value, label]) => (
            <label
              key={value}
              className="flex h-11 w-[calc((100%-0.5rem)/2)] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-asphalt/30 bg-white px-2 text-center transition-colors hover:border-sign/60 has-[:checked]:border-sign has-[:checked]:bg-sign/10 has-[:checked]:font-semibold has-[:checked]:text-navy sm:w-[calc((100%-1rem)/3)]"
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
