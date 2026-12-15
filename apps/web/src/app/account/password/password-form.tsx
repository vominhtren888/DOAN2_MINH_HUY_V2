"use client";

import { useState } from "react";
import { Field, Form } from "@/components/portal/form";
import { send } from "@/lib/send";

export function FormDoiMatKhau() {
  const [done, setDone] = useState(false);
  return (
    <>
      <Form
        submit="Đổi mật khẩu"
        onSubmit={async ({ currentPassword, newPassword, again }, form) => {
          setDone(false);
          if (newPassword !== again) return "Hai lần nhập mật khẩu mới không giống nhau.";
          const error = await send("auth/change-password", { currentPassword, newPassword });
          if (!error) {
            form.reset();
            setDone(true);
          }
          return error;
        }}
      >
        <Field label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password" />
        <Field label="Mật khẩu mới (từ 8 ký tự)" name="newPassword" type="password" autoComplete="new-password" minLength={8} />
        <Field label="Nhập lại mật khẩu mới" name="again" type="password" autoComplete="new-password" minLength={8} />
      </Form>
      <p role="status" className="mt-4 font-semibold">{done ? "Đã đổi mật khẩu." : ""}</p>
    </>
  );
}
