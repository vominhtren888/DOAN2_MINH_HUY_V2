"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button } from "@/components/portal/form";
import type { AttemptRow, ClassOverview } from "@/lib/exam";
import { send } from "@/lib/send";

type Option = ClassOverview & { enrollmentId: number };

function useVaoThi() {
  const router = useRouter();
  return (enrollmentId: number, paperId?: number) =>
    send<{ id: number }>("student/exams", { enrollmentId, ...(paperId ? { paperId } : {}) }, "POST", (d) =>
      router.push(`/student/exams/${d.id}`),
    );
}

export function BatDauThi({ options }: { options: Option[] }) {
  const vaoThi = useVaoThi();
  return <ChonDe options={options} onStart={(i, paperId) => vaoThi(options[i].enrollmentId, paperId)} />;
}

/** Chọn hạng và đề cho học viên. */
function ChonDe({
  options,
  onStart,
}: {
  options: ClassOverview[];
  onStart: (index: number, paperId?: number) => Promise<string | null>;
}) {
  const [index, setIndex] = useState(0);
  const [paperId, setPaperId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const o = options[index];
  const c = o.config!;
  return (
    <form
      className="mt-4 max-w-md space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        setError(null);
        const err = await onStart(index, paperId ? Number(paperId) : undefined);
        if (err) {
          setError(err);
          setPending(false);
        }
      }}
    >
      {options.length > 1 ? (
        <fieldset>
          <legend className="font-semibold">Hạng</legend>
          <div className="mt-1 flex gap-2">
            {options.map((x, i) => (
              <label key={i} className={`flex-1 cursor-pointer rounded-md border-2 px-4 py-3 text-center font-bold ${i === index ? "border-sign bg-sign text-white" : "border-asphalt/25 bg-white"}`}>
                <input type="radio" name="class" className="sr-only" checked={i === index} onChange={() => { setIndex(i); setPaperId(""); }} />
                {x.licenseClassCode}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-lg font-bold">Hạng {o.licenseClassCode}</p>
      )}
      <label className="block font-semibold">
        Đề thi
        <select className="mt-1 w-full rounded-md border border-asphalt/30 bg-white px-3 py-3 font-normal" value={paperId} onChange={(e) => setPaperId(e.target.value)}>
          <option value="">Đề ngẫu nhiên</option>
          {o.papers.map((p) => <option key={p.id} value={p.id}>Bộ đề số {p.number}</option>)}
        </select>
      </label>
      <p className="rounded-md border-l-4 border-marking bg-mist p-3 text-sm">
        {c.questionCount} câu, {c.durationMinutes} phút, đạt từ {c.passScore} câu đúng. <strong>Câu điểm liệt được đánh dấu rõ trong đề</strong> — sai câu điểm liệt là không đạt. Chỉ đề làm <strong>ĐẠT</strong> mới được cộng vào tiến độ lý thuyết (làm trượt không được cộng).
      </p>
      <p role="alert" className="text-stop empty:hidden">{error}</p>
      <button type="submit" disabled={pending} className={`${button} w-full py-3`}>{pending ? "Đang tạo đề…" : "Vào phòng thi"}</button>
    </form>
  );
}

/** Lộ trình BR21: làm đủ các bộ đề của hạng. Màu và chữ cho biết đề nào đã đạt. */
export function LoTrinhThi({ option, attempts }: { option: Option; attempts: AttemptRow[] }) {
  const vaoThi = useVaoThi();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const done = attempts.filter((a) => a.submittedAt && a.paper && a.examConfig.licenseClassCode === option.licenseClassCode);
  const rows = option.papers.map((p) => {
    const tries = done.filter((a) => a.paper!.number === p.number);
    return { ...p, state: tries.some((a) => a.passed) ? "Đạt" : tries.length ? "Chưa đạt" : "Chưa làm" };
  });
  const passed = rows.filter((r) => r.state === "Đạt").length;
  const next = rows.find((r) => r.state !== "Đạt");
  const start = async (paperId: number) => {
    setPending(true);
    setError(null);
    const err = await vaoThi(option.enrollmentId, paperId);
    if (err) {
      setError(err);
      setPending(false);
    }
  };
  return (
    <section aria-label={`Lộ trình hạng ${option.licenseClassCode}`} className="mt-4 rounded-lg border border-asphalt/20 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold">
          Hạng {option.licenseClassCode}: Đạt {passed}/{rows.length} đề ({rows.length ? Math.round((passed * 100) / rows.length) : 0}% tiến độ lý thuyết)
        </h3>
        <span className="text-xs font-medium text-slate-500">Chỉ đề Đạt mới cộng vào tiến độ; đề Chưa đạt cần thi lại</span>
      </div>
      <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-10">
        {rows.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              disabled={pending}
              aria-label={`Đề số ${r.number}: ${r.state}`}
              onClick={() => void start(r.id)}
              className={`w-full cursor-pointer rounded-md border-2 py-2 text-center ${r.state === "Đạt" ? "border-go bg-go/10" : r.state === "Chưa đạt" ? "border-stop bg-stop/10" : "border-asphalt/25"}`}
            >
              <span className="block font-bold">{r.number}</span>
              <span className="block text-xs">{r.state}</span>
            </button>
          </li>
        ))}
      </ul>
      <p role="alert" className="mt-2 text-stop empty:hidden">{error}</p>
      {next ? (
        <button type="button" disabled={pending} onClick={() => void start(next.id)} className={`${button} mt-3`}>Làm tiếp đề số {next.number}</button>
      ) : rows.length ? (
        <p className="mt-3 font-semibold text-go">Bạn đã đạt đủ các bộ đề.</p>
      ) : null}
    </section>
  );
}
