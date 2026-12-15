"use client";

import { Field, Form } from "@/components/portal/form";
import { trangChuCua, type User } from "@/lib/roles";
import { send } from "@/lib/send";

const VAI_TRO = [
  ["STUDENT", "Học viên"],
  ["TEACHER", "Giáo viên"],
  ["STAFF", "Quản trị"],
] as const;

export function FormDangNhap() {
  return (
    <Form
      submit="Đăng nhập"
      onSubmit={async (data) => {
        const error = await send("auth/login", data);
        if (error) return error;
        const me = (await (await fetch("/api/auth/me")).json()) as User;
        window.location.assign(trangChuCua(me.role));
        return null;
      }}
    >
      <fieldset className="rounded-xl border border-sign/30 bg-mist p-3 font-semibold">
        <legend>Bạn đăng nhập với vai trò</legend>
        <div className="mt-1 grid grid-cols-3 gap-2 text-sm font-normal">
          {VAI_TRO.map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-asphalt/30 bg-white px-1 py-2 has-[:checked]:border-sign has-[:checked]:bg-sign/10 has-[:checked]:font-semibold">
              <input type="radio" name="portal" value={value} required />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Tên đăng nhập / Email" name="email" type="email" autoComplete="username" />
      <Field label="Mật khẩu" name="password" type="password" autoComplete="current-password" />
    </Form>
  );
}
