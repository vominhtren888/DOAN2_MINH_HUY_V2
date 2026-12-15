"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { type DiemDanh, tenDiemDanh, giaTriNhapCucBo, minutes, tenKetQuaKyNang } from "@/lib/practice";
import { send } from "@/lib/send";

const field = `${input} font-normal`;
const big = `${button} w-full py-3 sm:w-auto`;

export function NutXacNhan({ id }: { id: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        disabled={pending}
        className={big}
        onClick={async () => {
          setPending(true);
          const message = await send(`teacher/practice/schedules/${id}/confirm`);
          setPending(false);
          setError(message ?? "");
          if (!message) router.refresh();
        }}
      >
        Xác nhận lịch
      </button>
      <p role="alert" className="text-stop empty:hidden">{error}</p>
    </div>
  );
}

export function FormKyThi({ id, startsAt, endsAt }: { id: number; startsAt: string; endsAt: string }) {
  const router = useRouter();
  const [attendance, setAttendance] = useState<DiemDanh>("PRESENT");
  const [skills, setSkills] = useState<number[]>([]);
  const [nextKey, setNextKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <form
      method="post"
      className="mt-3 space-y-4 border-t border-asphalt/20 pt-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const text = (name: string) => String(data.get(name) ?? "").trim();
        const body: Record<string, unknown> = { attendance };
        if (attendance === "PRESENT") {
          const start = new Date(text("startedAt"));
          body.startedAt = start.toISOString();
          body.endedAt = new Date(+start + Number(text("minutes")) * 60000).toISOString();
        }
        if (text("content")) body.content = text("content");
        if (text("comment")) body.comment = text("comment");
        body.evaluations = skills
          .map((key) => ({
            skill: text(`skill-${key}`),
            result: text(`result-${key}`),
            ...(text(`note-${key}`) ? { comment: text(`note-${key}`) } : {}),
          }))
          .filter((e) => e.skill);
        setPending(true);
        setError(await send(`teacher/practice/schedules/${id}/session`, body));
        setPending(false);
        router.refresh();
      }}
    >
      <fieldset>
        <legend className="font-semibold">Điểm danh</legend>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {(Object.keys(tenDiemDanh) as DiemDanh[]).map((value) => (
            <label
              key={value}
              className={`rounded-md border p-3 text-center ${attendance === value ? "border-sign bg-sign text-white" : "border-asphalt/30"}`}
            >
              <input
                type="radio"
                name="attendance"
                value={value}
                checked={attendance === value}
                onChange={() => setAttendance(value)}
                className="sr-only"
              />
              {tenDiemDanh[value]}
            </label>
          ))}
        </div>
      </fieldset>
      {attendance === "PRESENT" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-semibold">
            Giờ bắt đầu
            <input type="datetime-local" name="startedAt" required defaultValue={giaTriNhapCucBo(startsAt)} className={field} />
          </label>
          <label className="block font-semibold">
            Thời lượng (phút)
            <input
              type="number"
              name="minutes"
              required
              min={1}
              max={600}
              inputMode="numeric"
              defaultValue={minutes(startsAt, endsAt) ?? 60}
              className={field}
            />
          </label>
        </div>
      ) : null}
      <label className="block font-semibold">
        Nội dung đã tập
        <textarea name="content" maxLength={2000} rows={2} className={field} />
      </label>
      <label className="block font-semibold">
        Nhận xét chung
        <textarea name="comment" maxLength={2000} rows={2} className={field} />
      </label>
      <fieldset className="space-y-3">
        <legend className="font-semibold">Nhận xét kỹ năng</legend>
        {skills.map((key) => (
          <div key={key} className="space-y-2 rounded-md bg-mist p-3">
            <input name={`skill-${key}`} placeholder="Kỹ năng, vd ghép xe dọc" maxLength={100} aria-label="Kỹ năng" className={field} />
            <select name={`result-${key}`} aria-label="Kết quả" className={field}>
              {Object.entries(tenKetQuaKyNang).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <input name={`note-${key}`} placeholder="Ghi chú (không bắt buộc)" maxLength={500} aria-label="Ghi chú kỹ năng" className={field} />
            <button type="button" className="text-stop underline" onClick={() => setSkills((list) => list.filter((k) => k !== key))}>
              Bỏ kỹ năng này
            </button>
          </div>
        ))}
        <button
          type="button"
          className="rounded-md border border-sign px-4 py-2 font-semibold text-sign"
          onClick={() => {
            setSkills((list) => [...list, nextKey]);
            setNextKey((k) => k + 1);
          }}
        >
          Thêm kỹ năng
        </button>
      </fieldset>
      <p role="alert" className="text-stop empty:hidden">{error}</p>
      <button type="submit" disabled={pending} className={big}>Lưu buổi học</button>
    </form>
  );
}
