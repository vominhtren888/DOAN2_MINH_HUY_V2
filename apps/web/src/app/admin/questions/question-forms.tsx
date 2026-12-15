"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, Field, Form } from "@/components/portal/form";
import { send } from "@/lib/send";
import { select } from "../table";

const ANSWERS = 4;

export type CauHoiSuaDuoc = {
  id: number;
  content: string;
  explanation: string | null;
  isCritical: boolean;
  moduleId: number | null;
  licenseClasses: { licenseClassCode: string }[];
  answers: { id: number; content: string; isCorrect: boolean }[];
};

// Không có `question` thì thêm mới (POST), có thì sửa (PUT, giữ id đáp án cũ)
export function FormTaoCauHoi({ modules, question: q }: { modules: { id: number; title: string }[]; question?: CauHoiSuaDuoc }) {
  const router = useRouter();
  return (
    <details className={q ? "rounded-md border border-asphalt/20 p-2" : "mt-4 max-w-xl rounded-md border border-asphalt/20 p-4"}>
      <summary className="cursor-pointer font-semibold">{q ? "Sửa" : "Thêm câu hỏi"}</summary>
      <div className="mt-4">
        <Form
          submit={q ? "Lưu câu hỏi" : "Thêm câu"}
          onSubmit={async (d, form) => {
            const data = new FormData(form);
            const answers = Array.from({ length: ANSWERS }, (_, i) => ({
              content: String(data.get(`answer${i}`) ?? "").trim(),
              isCorrect: data.get("correct") === String(i),
              ...(q?.answers[i] ? { id: q.answers[i].id } : {}),
            })).filter((a) => a.content);
            const moduleId = Number(d.moduleId);
            const error = await send(q ? `admin/questions/${q.id}` : "admin/questions", {
              content: d.content.trim(),
              explanation: d.explanation?.trim() || null,
              isCritical: data.get("isCritical") === "on",
              moduleId: moduleId || null,
              licenseClassCodes: data.getAll("classes").map(String),
              answers,
            }, q ? "PUT" : "POST");
            if (!error) {
              if (!q) form.reset();
              router.refresh();
            }
            return error;
          }}
        >
          <label className="block font-semibold">
            Nội dung câu hỏi
            <textarea name="content" required maxLength={4000} rows={3} defaultValue={q?.content} className={select} />
          </label>
          {Array.from({ length: ANSWERS }, (_, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name="correct" value={i} defaultChecked={q ? !!q.answers[i]?.isCorrect : i === 0} aria-label={`Đáp án ${i + 1} đúng`} />
              <input name={`answer${i}`} required={i < 2} defaultValue={q?.answers[i]?.content} maxLength={1000} placeholder={`Đáp án ${i + 1}`} aria-label={`Đáp án ${i + 1}`} className={select} />
            </div>
          ))}
          <p className="text-sm">Chọn nút tròn ở đáp án đúng. Cần ít nhất 2 đáp án.</p>
          <Field label="Giải thích" name="explanation" required={false} maxLength={4000} defaultValue={q?.explanation ?? ""} />
          <label className="block font-semibold">
            Chương
            <select name="moduleId" className={select} defaultValue={q?.moduleId ?? ""}>
              <option value="">Không chọn</option>
              {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </label>
          <fieldset className="flex gap-4">
            <legend className="font-semibold">Hạng</legend>
            {["B", "C1"].map((c) => (
              <label key={c}><input type="checkbox" name="classes" value={c} defaultChecked={!q || q.licenseClasses.some((l) => l.licenseClassCode === c)} /> {c}</label>
            ))}
          </fieldset>
          <label className="block"><input type="checkbox" name="isCritical" defaultChecked={q?.isCritical} /> Câu điểm liệt</label>
        </Form>
      </div>
    </details>
  );
}

// Nhập CSV: đọc file ở trình duyệt, gửi nội dung; API kiểm tra cả file rồi mới ghi
export function FormNhap() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <details className="mt-4 max-w-xl rounded-md border border-asphalt/20 p-4">
      <summary className="cursor-pointer font-semibold">Nhập từ file CSV</summary>
      <form
        className="mt-4 space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const file = new FormData(event.currentTarget).get("file");
          if (!(file instanceof File) || !file.size) return setMessage("Chưa chọn file.");
          if (file.size > 4_000_000) return setMessage("File quá lớn (tối đa 4 MB).");
          setMessage("Đang nhập...");
          let created = 0;
          const error = await send<{ created: number }>("admin/questions/import", { csv: await file.text() }, "POST", (r) => (created = r.created));
          setMessage(error ?? `Đã nhập ${created} câu.`);
          if (!error) router.refresh();
        }}
      >
        <input type="file" name="file" accept=".csv,text/csv" aria-label="File CSV" />
        <button type="submit" className={button}>Nhập</button>
        <p role="status" className="whitespace-pre-line">{message}</p>
      </form>
    </details>
  );
}

export function CauHoiHoatDong({ id, isActive }: { id: number; isActive: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <>
      <button
        type="button"
        className={button}
        onClick={async () => {
          const error = await send(`admin/questions/${id}/active`, { isActive: !isActive }, "PATCH");
          setMessage(error ?? "");
          if (!error) router.refresh();
        }}
      >
        {isActive ? "Ngừng dùng" : "Dùng lại"}
      </button>
      <p role="status" className="text-stop empty:hidden">{message}</p>
    </>
  );
}

export function FormCauHinh() {
  const router = useRouter();
  return (
    <details className="mt-4 max-w-sm rounded-md border border-asphalt/20 p-4">
      <summary className="cursor-pointer font-semibold">Thêm cấu hình đề</summary>
      <div className="mt-4">
        <Form
          submit="Thêm cấu hình"
          onSubmit={async (d, form) => {
            const error = await send("admin/exam-configs", {
              licenseClassCode: d.licenseClassCode,
              effectiveFrom: d.effectiveFrom,
              questionCount: Number(d.questionCount),
              criticalCount: Number(d.criticalCount),
              durationMinutes: Number(d.durationMinutes),
              passScore: Number(d.passScore),
            });
            if (!error) {
              form.reset();
              router.refresh();
            }
            return error;
          }}
        >
          <label className="block font-semibold">
            Hạng
            <select name="licenseClassCode" className={select}>
              <option value="B">B</option>
              <option value="C1">C1</option>
            </select>
          </label>
          <Field label="Hiệu lực từ ngày" name="effectiveFrom" type="date" />
          <Field label="Số câu của đề" name="questionCount" type="number" min={1} max={200} />
          <Field label="Số câu điểm liệt" name="criticalCount" type="number" min={0} max={200} defaultValue={1} />
          <Field label="Thời gian (phút)" name="durationMinutes" type="number" min={1} max={240} />
          <Field label="Số câu đúng để đạt" name="passScore" type="number" min={1} max={200} />
        </Form>
      </div>
    </details>
  );
}

export function HanhDongBoDe({ configId, papers }: { configId: number; papers: { id: number; number: number; isActive: boolean }[] }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const run = async (error: string | null) => {
    setMessage(error ?? "");
    if (!error) router.refresh();
  };
  return (
    <div className="space-y-2">
      {papers.map((p) => (
        <div key={p.id} className="flex items-center gap-2">
          <span>Đề {p.number}: {p.isActive ? "đang dùng" : "ngừng"}</span>
          <button type="button" className="underline" onClick={async () => run(await send(`admin/papers/${p.id}/active`, { isActive: !p.isActive }, "PATCH"))}>
            {p.isActive ? "Ngừng" : "Dùng lại"}
          </button>
        </div>
      ))}
      <button type="button" className={button} onClick={async () => run(await send(`admin/exam-configs/${configId}/papers`, {}))}>
        Tạo bộ đề ngẫu nhiên
      </button>
      <p role="status" className="text-stop empty:hidden">{message}</p>
    </div>
  );
}
