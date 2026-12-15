"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Targets } from "@/lib/cms";
import { tenVaiTro, type Role } from "@/lib/roles";
import { send } from "@/lib/send";
import { Field, Form, input } from "./form";

const select = `${input} font-normal`;

export function DanhDauDaDoc({ id, all = false }: { id?: number; all?: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="font-semibold text-sign underline"
      onClick={async () => {
        if (!(await send(all ? "notifications/read-all" : `notifications/${id}/read`))) router.refresh();
      }}
    >
      {all ? "Đánh dấu tất cả đã đọc" : "Đánh dấu đã đọc"}
    </button>
  );
}

// Admin: toàn hệ thống, theo vai trò, theo lớp, chọn học viên. Giáo viên: chỉ học viên mình phụ trách.
export function FormGuiThongBao({ targets, admin }: { targets: Targets; admin: boolean }) {
  const router = useRouter();
  const [target, setTarget] = useState(admin ? "ALL" : "STUDENTS");
  const [result, setResult] = useState("");
  if (!admin && !targets.students.length) return <p className="mt-4">Bạn chưa phụ trách học viên nào.</p>;
  return (
    <Form
      submit="Gửi thông báo"
      onSubmit={async (d, form) => {
        setResult("");
        const enrollmentIds = new FormData(form).getAll("enrollmentIds").map(Number);
        if (target === "STUDENTS" && !enrollmentIds.length) return "Chọn ít nhất một học viên.";
        const error = await send("notifications", {
          title: d.title.trim(),
          body: d.body.trim(),
          target,
          ...(target === "ROLE" ? { role: d.role } : {}),
          ...(target === "CLASS" ? { classId: Number(d.classId) } : {}),
          ...(target === "STUDENTS" ? { enrollmentIds } : {}),
          email: d.email === "on",
        });
        if (!error) {
          form.reset();
          setResult("Đã gửi.");
          router.refresh();
        }
        return error;
      }}
    >
      <Field label="Tiêu đề" name="title" minLength={3} maxLength={150} />
      <label className="block font-semibold">
        Nội dung
        <textarea name="body" required minLength={3} maxLength={5000} className={`${select} min-h-28`} />
      </label>
      {admin ? (
        <label className="block font-semibold">
          Gửi tới
          <select value={target} onChange={(e) => setTarget(e.target.value)} className={select}>
            <option value="ALL">Toàn hệ thống</option>
            <option value="ROLE">Theo vai trò</option>
            <option value="CLASS">Theo lớp</option>
            <option value="STUDENTS">Chọn học viên</option>
          </select>
        </label>
      ) : null}
      {target === "ROLE" ? (
        <label className="block font-semibold">
          Vai trò
          <select name="role" className={select}>
            {(Object.keys(tenVaiTro) as Role[]).map((r) => (
              <option key={r} value={r}>{tenVaiTro[r]}</option>
            ))}
          </select>
        </label>
      ) : null}
      {target === "CLASS" ? (
        targets.classes.length ? (
          <label className="block font-semibold">
            Lớp
            <select name="classId" className={select}>
              {targets.classes.map((c) => (
                <option key={c.id} value={c.id}>{c.code} - {c.name}</option>
              ))}
            </select>
          </label>
        ) : (
          <p>Chưa có lớp nào.</p>
        )
      ) : null}
      {target === "STUDENTS" ? (
        <fieldset className="max-h-64 overflow-y-auto rounded-md border border-asphalt/20 p-3">
          <legend className="font-semibold">Học viên</legend>
          {targets.students.map((s) => (
            <label key={s.id} className="flex items-center gap-2 py-1">
              <input type="checkbox" name="enrollmentIds" value={s.id} defaultChecked={!admin} className="size-5" />
              {s.name}
            </label>
          ))}
        </fieldset>
      ) : null}
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" name="email" className="size-5" />
        Gửi thêm email (nếu máy chủ đã cấu hình email)
      </label>
      <p role="status" className="text-go empty:hidden">{result}</p>
    </Form>
  );
}
