"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { type LoaiKyThi, tenLoaiKyThi, type DangKyThi, type KetQuaThi, tenKetQua } from "@/lib/groupa";
import { send } from "@/lib/send";

const field = `${input} font-normal`;

function useAct() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const act = async (request: Promise<string | null>) => {
    setError(null);
    const err = await request;
    if (err) setError(err);
    else router.refresh();
    return err;
  };
  return { error, act };
}

export function FormKyThi() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <details className="mt-4 max-w-xl rounded-md border border-asphalt/20 p-4" open>
      <summary className="cursor-pointer font-semibold">Tạo kỳ thi</summary>
      <form
        method="post"
        className="mt-4 grid gap-3 sm:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
          setError(null);
          // Cột DATE đọc theo phần ngày UTC: gửi 0h UTC của đúng ngày đã chọn để không lệch ngày
          const vn = (v: string) => `${v}T00:00:00Z`;
          const err = await send("admin/exam-sessions", {
            kind: d.kind,
            licenseClassCode: d.licenseClassCode,
            examDate: vn(d.examDate),
            tuitionDueDate: vn(d.tuitionDueDate),
            ...(d.location ? { location: d.location } : {}),
            ...(d.note ? { note: d.note } : {}),
          });
          if (err) return setError(err);
          form.reset();
          router.refresh();
        }}
      >
        <label className="block font-semibold">
          Loại kỳ thi
          <select name="kind" className={field}>
            {(Object.keys(tenLoaiKyThi) as LoaiKyThi[]).map((k) => <option key={k} value={k}>{tenLoaiKyThi[k]}</option>)}
          </select>
        </label>
        <label className="block font-semibold">
          Hạng
          <select name="licenseClassCode" className={field}><option>B</option><option>C1</option></select>
        </label>
        <label className="block font-semibold">Ngày thi<input name="examDate" type="date" required className={field} /></label>
        <label className="block font-semibold">Hạn đóng 50% học phí đợt 2<input name="tuitionDueDate" type="date" required className={field} /></label>
        <label className="block font-semibold sm:col-span-2">Địa điểm<input name="location" maxLength={300} className={field} /></label>
        <label className="block font-semibold sm:col-span-2">Ghi chú<input name="note" maxLength={1000} className={field} /></label>
        <p role="alert" className="text-stop empty:hidden sm:col-span-2">{error}</p>
        <button type="submit" className={`${button} sm:col-span-2`}>Tạo kỳ thi</button>
      </form>
    </details>
  );
}

export function ThemHocVien({ sessionId, options }: { sessionId: number; options: { id: number; label: string }[] }) {
  const { error, act } = useAct();
  if (!options.length) return <p className="mt-4">Không còn học viên đúng hạng để thêm.</p>;
  return (
    <form
      method="post"
      className="mt-4 flex max-w-xl flex-wrap items-end gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const f = event.currentTarget;
        const err = await act(send(`admin/exam-sessions/${sessionId}/registrations`, { enrollmentId: Number(new FormData(f).get("enrollmentId")) }));
        if (!err) f.reset();
      }}
    >
      <label className="block min-w-60 flex-1 font-semibold">
        Thêm học viên vào kỳ thi
        <select name="enrollmentId" required className={field}>
          <option value="">Chọn học viên</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      <button type="submit" className={button}>Thêm</button>
      <p role="alert" className="w-full text-stop empty:hidden">{error}</p>
    </form>
  );
}

// Một dòng học viên: nhập điểm mô phỏng, duyệt dự thi (chỉ khi đủ điều kiện), nhập kết quả
export function HanhDongDangKy({ reg }: { reg: DangKyThi }) {
  const { error, act } = useAct();
  const eligible = !!reg.eligibility?.allMet;
  return (
    <div className="space-y-2">
      {reg.status === "PENDING" ? (
        <>
          <form
            method="post"
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void act(send(`admin/exam-registrations/${reg.id}/simulation`, { score: Number(new FormData(event.currentTarget).get("score")) }, "PATCH"));
            }}
          >
            <label className="block text-sm font-semibold">
              Điểm mô phỏng
              <input name="score" type="number" min={0} max={10} step={0.01} required defaultValue={reg.simulationScore ?? ""} className="mt-1 block w-24 rounded-md border border-asphalt/30 bg-white px-2 py-2 font-normal" />
            </label>
            <button type="submit" className="rounded-md border-2 border-sign px-3 py-2 font-semibold text-sign">Lưu</button>
          </form>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!eligible} title={eligible ? undefined : "Chưa đủ điều kiện hoặc giáo viên chưa xác nhận"} className={button} onClick={() => act(send(`admin/exam-registrations/${reg.id}/review`, { approve: true }))}>Duyệt dự thi</button>
            <button type="button" className="rounded-md border-2 border-stop px-3 py-2 font-semibold text-stop" onClick={() => window.confirm("Không cho học viên này dự thi?") && act(send(`admin/exam-registrations/${reg.id}/review`, { approve: false }))}>Từ chối</button>
            <button type="button" className="rounded-md border-2 border-asphalt/30 px-3 py-2 font-semibold" onClick={() => window.confirm("Gỡ học viên khỏi kỳ thi?") && act(send(`admin/exam-registrations/${reg.id}`, undefined, "DELETE"))}>Gỡ</button>
          </div>
        </>
      ) : null}
      {reg.status === "APPROVED" ? (
        <form
          method="post"
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const d = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
            void act(send(`admin/exam-registrations/${reg.id}/result`, { result: d.result, ...(d.note ? { note: d.note } : {}) }, "PATCH"));
          }}
        >
          <label className="block text-sm font-semibold">
            Kết quả
            <select name="result" defaultValue={reg.result ?? "PASSED"} className="mt-1 block rounded-md border border-asphalt/30 bg-white px-2 py-2 font-normal">
              {(Object.keys(tenKetQua) as KetQuaThi[]).map((r) => <option key={r} value={r}>{tenKetQua[r]}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">Ghi chú<input name="note" maxLength={500} defaultValue={reg.resultNote ?? ""} className="mt-1 block w-40 rounded-md border border-asphalt/30 bg-white px-2 py-2 font-normal" /></label>
          <button type="submit" className={button}>Lưu kết quả</button>
        </form>
      ) : null}
      <p role="alert" className="text-sm text-stop empty:hidden">{error}</p>
    </div>
  );
}
