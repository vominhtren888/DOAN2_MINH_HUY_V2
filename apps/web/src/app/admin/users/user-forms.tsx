"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, Field, Form, input } from "@/components/portal/form";
import { type Role, tenVaiTro } from "@/lib/roles";
import { send } from "@/lib/send";

export function FormTaoNguoiDung() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("STUDENT");
  return (
    <details className="mt-4 max-w-sm rounded-md border border-asphalt/20 p-4">
      <summary className="cursor-pointer font-semibold">Tạo tài khoản</summary>
      <div className="mt-4">
        <Form
          submit="Tạo"
          onSubmit={async (data, form) => {
            const error = await send("users", data);
            if (!error) {
              form.reset();
              setRole("STUDENT");
              router.refresh();
            }
            return error;
          }}
        >
          <Field label="Họ tên" name="name" maxLength={100} autoComplete="off" />
          <label className="block font-semibold">
            Vai trò
            <select name="role" value={role} onChange={(e) => setRole(e.target.value as Role)} className={`${input} font-normal`}>
              {Object.entries(tenVaiTro).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <Field label={role === "STUDENT" ? "Gmail của học viên" : "Email"} name="email" type="email" autoComplete="off" />
          {/* Hiện chữ để Admin đọc lại và bàn giao; hệ thống chỉ lưu dạng băm */}
          <Field label="Mật khẩu ban đầu (từ 8 ký tự)" name="password" minLength={8} autoComplete="off" />
        </Form>
      </div>
    </details>
  );
}

export function HanhDongNguoiDung({ id, name, isActive }: { id: number; name: string; isActive: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <div className="space-y-2">
      <button
        type="button"
        className={button}
        onClick={async () => {
          if (isActive && !window.confirm(`Khóa tài khoản ${name}?`)) return;
          const error = await send(`users/${id}/status`, { isActive: !isActive }, "PATCH");
          setMessage(error ?? "");
          router.refresh();
        }}
      >
        {isActive ? "Khóa" : "Mở khóa"}
      </button>
      <details>
        <summary className="cursor-pointer">Đặt lại mật khẩu</summary>
        <div className="mt-2 min-w-56">
          <Form
            submit="Đặt lại về MinhHuy@2026"
            onSubmit={async (_data, form) => {
              setMessage("");
              const error = await send(`users/${id}/reset-password`, { password: "MinhHuy@2026" });
              if (!error) {
                form.reset();
                setMessage("Đã đặt lại mật khẩu về mặc định: MinhHuy@2026.");
              }
              return error;
            }}
          >
            <Field label={`Mật khẩu mặc định cho ${name}`} name="password" defaultValue="MinhHuy@2026" readOnly autoComplete="off" />
          </Form>
        </div>
      </details>
      <p role="status">{message}</p>
    </div>
  );
}
