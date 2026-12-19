"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import type { Transmission } from "@/lib/api";
import { gearbox } from "@/lib/format";
import { call, send } from "@/lib/send";
import { type CanhBaoBan, tenLichRanh, when } from "@/lib/groupa";

type Option = { id: number; licenseClassCode: string; transmission: Transmission };
type Student = Option & { name: string; teacher: string };
type Car = Option & { plate: string };

const field = `${input} font-normal`;

type Busy = CanhBaoBan & { teacherName: string };

export function FormLichHoc({ students, vehicles, busy }: { students: Student[]; vehicles: Car[]; busy: Busy[] }) {
  const [warnings, setWarnings] = useState<CanhBaoBan[]>([]);
  const router = useRouter();
  const [studentId, setStudentId] = useState("");
  const [conflict, setConflict] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const [pending, setPending] = useState(false);
  const student = students.find((s) => String(s.id) === studentId);
  // API chỉ nhận xe đúng hạng và loại số của học viên
  const cars = student
    ? vehicles.filter((v) => v.licenseClassCode === student.licenseClassCode && v.transmission === student.transmission)
    : [];

  if (!students.length)
    return <p className="mt-4">Chưa có học viên nào đang học và đã được phân công giáo viên.</p>;

  return (
    <details className="mt-4 max-w-md rounded-md border border-asphalt/20 p-4" open>
      <summary className="cursor-pointer font-semibold">Tạo lịch</summary>
      <form
        method="post"
        className="mt-4 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
          setPending(true);
          setConflict(null);
          setError(null);
          setDone("");
          // datetime-local là giờ máy người nhập; đổi sang ISO để API nhận đúng múi giờ
          setWarnings([]);
          const result = await call<{ teacherBusyWarnings?: CanhBaoBan[] }>("admin/practice/schedules", {
            enrollmentId: Number(data.enrollmentId),
            ...(data.vehicleId ? { vehicleId: Number(data.vehicleId) } : {}),
            startsAt: new Date(data.startsAt).toISOString(),
            endsAt: new Date(data.endsAt).toISOString(),
            ...(data.content ? { content: data.content } : {}),
          });
          setPending(false);
          if (result.error) {
            // API báo trùng bằng câu có chữ "trùng khung giờ"
            if (/trùng/i.test(result.error)) setConflict(result.error);
            else setError(result.error);
            return;
          }
          setWarnings(result.data?.teacherBusyWarnings ?? []);
          form.reset();
          setStudentId("");
          setDone("Đã tạo lịch, chờ giáo viên xác nhận.");
          router.refresh();
        }}
      >
        <label className="block font-semibold">
          Học viên
          <select
            name="enrollmentId"
            required
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className={field}
          >
            <option value="">Chọn học viên</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (hạng {s.licenseClassCode}, {gearbox[s.transmission]})
              </option>
            ))}
          </select>
        </label>
        {student ? <p>Giáo viên phụ trách: <strong>{student.teacher}</strong></p> : null}
        {/* shortcut: ghép lịch bận theo tên giáo viên vì danh sách phân công chỉ có tên; trùng tên thì đối chiếu thêm ở bảng bên dưới */}
        {student && busy.some((b) => b.teacherName === student.teacher) ? (
          <div className="rounded-md border-2 border-marking bg-marking/20 p-3">
            <p className="font-bold">Giáo viên này có lịch bận, nghỉ phép:</p>
            <ul className="list-disc pl-5">
              {busy.filter((b) => b.teacherName === student.teacher).map((b) => (
                <li key={b.id}>{tenLichRanh[b.type]}: {when(b.startsAt)} đến {when(b.endsAt)}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <label className="block font-semibold">
          Xe
          <select name="vehicleId" className={field} disabled={!student}>
            <option value="">Chưa gán xe</option>
            {cars.map((v) => (
              <option key={v.id} value={v.id}>{v.plate}</option>
            ))}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-semibold">
            Bắt đầu
            <input type="datetime-local" name="startsAt" required className={field} />
          </label>
          <label className="block font-semibold">
            Kết thúc
            <input type="datetime-local" name="endsAt" required className={field} />
          </label>
        </div>
        <label className="block font-semibold">
          Nội dung buổi tập
          <input name="content" maxLength={1000} className={field} />
        </label>
        {conflict ? (
          <div role="alert" className="rounded-md border-2 border-stop bg-stop/10 p-3 text-stop">
            <p className="font-extrabold">Trùng lịch, chưa tạo được</p>
            <p>{conflict}. Chọn giờ khác hoặc xe khác.</p>
          </div>
        ) : null}
        <p role="alert" className="text-stop empty:hidden">{error}</p>
        <p role="status" className="text-go empty:hidden">{done}</p>
        {warnings.length ? (
          <div role="alert" className="rounded-md border-2 border-marking bg-marking/20 p-3">
            <p className="font-bold">Lịch đã tạo, nhưng trùng giờ bận của giáo viên:</p>
            <ul className="list-disc pl-5">{warnings.map((b) => <li key={b.id}>{tenLichRanh[b.type]}: {when(b.startsAt)} đến {when(b.endsAt)}</li>)}</ul>
          </div>
        ) : null}
        <button type="submit" disabled={pending} className={button}>Tạo lịch</button>
      </form>
    </details>
  );
}

export function HuyLichHoc({ id }: { id: number }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <>
      <button
        type="button"
        className="rounded-md border border-stop px-4 py-2 font-semibold text-stop"
        onClick={async () => {
          if (!window.confirm("Hủy lịch này?")) return;
          const error = await send(`admin/practice/schedules/${id}`, { status: "CANCELLED" }, "PATCH");
          setMessage(error ?? "");
          if (!error) router.refresh();
        }}
      >
        Hủy lịch
      </button>
      <p role="status" className="text-stop empty:hidden">{message}</p>
    </>
  );
}
