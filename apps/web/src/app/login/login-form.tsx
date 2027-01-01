"use client";

import { useRouter } from "next/navigation";
import { Field, Form } from "@/components/portal/form";
import { HOLIDAY_LOGIN_FLAG } from "@/components/holiday/holiday-theme-layer";
import { Turnstile } from "@/components/turnstile";
import { trangChuCua, type User } from "@/lib/roles";
import { send } from "@/lib/send";

export function FormDangNhap() {
  const router = useRouter();
  return (
    <Form
      submit="Đăng nhập"
      onSubmit={async ({ "cf-turnstile-response": captchaToken, ...data }) => {
        if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !captchaToken) return "Hãy hoàn tất ô xác minh rồi thử lại.";
        let me: User | null = null;
        const error = await send<User>("auth/login", { ...data, captchaToken }, "POST", (u) => {
          me = u;
        });
        if (error) {
          window.turnstile?.reset(); // mỗi token chỉ dùng được một lần
          return error;
        }
        const user = me as User | null;
        const nextUrl = !user
          ? "/"
          : user.role === "STUDENT"
            ? user.daKichHoat === false
              ? "/student/payments"
              : "/student/dashboard"
            : user.role === "TEACHER"
              ? "/teacher/dashboard"
              : trangChuCua(user.role);
        try {
          sessionStorage.setItem(HOLIDAY_LOGIN_FLAG, "1");
        } catch {
          // ignore
        }
        router.replace(nextUrl);
        return null;
      }}
    >
      <Field label="Tên đăng nhập / Email" name="email" type="email" autoComplete="username" />
      <Field label="Mật khẩu" name="password" type="password" autoComplete="current-password" />
      <Turnstile />
    </Form>
  );
}
