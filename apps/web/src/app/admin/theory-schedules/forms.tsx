"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, Form } from "@/components/portal/form";
import { type BuoiLyThuyet, giaTriNhapCucBo } from "@/lib/practice";
import { send } from "@/lib/send";
import { select } from "../table";

export type Lop = { id: number; code: string; name: string };
export type GiaoVien = { id: number; user: { name: string; isActive: boolean } };

export function FormBuoi({ session, classes, teachers }: { session?: BuoiLyThuyet; classes: Lop[]; teachers: GiaoVien[] }) {
  const router = useRouter();
  const [warning, setWarning] = useState("");
  return (
    <details className="max-w-sm rounded-md border border-asphalt/20 p-4">
      <summary className="cursor-pointer font-semibold">{session ? "Sửa" : "Thêm buổi"}</summary>
      <div className="mt-4">
        <Form
          submit={session ? "Lưu" : "Thêm"}
          onSubmit={async (data, form) => {
            setWarning("");
            const body = {
              ...(session ? {} : { classId: Number(data.classId) }),
              teacherId: Number(data.teacherId),
              startsAt: new Date(data.startsAt).toISOString(),
              endsAt: new Date(data.endsAt).toISOString(),
              room: data.room.trim() || null,
              meetingUrl: data.meetingUrl.trim() || null,
              content: data.content.trim() || null,
            };
            const error = await send<{ teacherBusyWarnings?: unknown[] }>(
              session ? `admin/theory-schedules/${session.id}` : "admin/theory-schedules",
              body,
              session ? "PATCH" : "POST",
              (res) => {
                if (res.teacherBusyWarnings?.length) setWarning("Đã lưu. Lưu ý: giáo viên có báo bận hoặc nghỉ phép trong khung giờ này.");
              },
            );
            if (!error) {
              if (!session) form.reset();
              router.refresh();
            }
            return error;
          }}
        >
          {session ? null : (
            <label className="block font-semibold">
              Lớp
              <select name="classId" required className={select}>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.code} - {c.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block font-semibold">
            Giáo viên
            <select name="teacherId" required defaultValue={session?.teacher.id} className={select}>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.user.name}</option>
              ))}
            </select>
          </label>
          <Field label="Bắt đầu" name="startsAt" type="datetime-local" defaultValue={session && giaTriNhapCucBo(session.startsAt)} />
          <Field label="Kết thúc" name="endsAt" type="datetime-local" defaultValue={session && giaTriNhapCucBo(session.endsAt)} />
          <p>Điền phòng học hoặc link online (hoặc cả hai).</p>
          <Field label="Phòng học" name="room" maxLength={100} required={false} defaultValue={session?.room ?? ""} />
          <Field label="Link online (https://)" name="meetingUrl" type="url" maxLength={500} required={false} defaultValue={session?.meetingUrl ?? ""} />
          <Field label="Nội dung" name="content" maxLength={1000} required={false} defaultValue={session?.content ?? ""} />
        </Form>
        <p role="status" className="mt-2 text-stop empty:hidden">{warning}</p>
      </div>
    </details>
  );
}

export function NutHuyBuoi({ id }: { id: number }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <>
      <button
        type="button"
        className="rounded-md border border-stop px-4 py-2 font-semibold text-stop"
        onClick={async () => {
          if (!window.confirm("Hủy buổi học này? Không mở lại được.")) return;
          const error = await send(`admin/theory-schedules/${id}`, { status: "CANCELLED" }, "PATCH");
          setMessage(error ?? "");
          if (!error) router.refresh();
        }}
      >
        Hủy buổi
      </button>
      <p role="status" className="text-stop empty:hidden">{message}</p>
    </>
  );
}
