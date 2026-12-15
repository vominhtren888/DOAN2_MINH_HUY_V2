"use client";

import { useState } from "react";
import { button } from "@/components/portal/form";
import { LuaChon, NoiDungCauHoi } from "@/components/student/question";
import type { ClassOverview } from "@/lib/exam";
import { call } from "@/lib/send";
import type { CauHoiOnTap } from "@/lib/student";

type Check = { correctAnswerId: number | null; isCorrect: boolean; isCritical: boolean; explanation: string | null };
type Session = { questions: CauHoiOnTap[]; i: number; picks: Record<number, number>; checks: Record<number, Check> };

export function Practice({ overview }: { overview: ClassOverview[] }) {
  const classes = overview.filter((o) => o.questionCount);
  const [code, setCode] = useState(classes[0].licenseClassCode);
  const [moduleId, setModuleId] = useState("");
  const [critical, setCritical] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [s, setS] = useState<Session | null>(null);
  const current = classes.find((c) => c.licenseClassCode === code) ?? classes[0];

  async function start() {
    setPending(true);
    setError(null);
    const qs = new URLSearchParams({ licenseClassCode: code });
    if (critical) qs.set("critical", "true");
    else if (moduleId) qs.set("moduleId", moduleId);
    const res = await call<CauHoiOnTap[]>(`practice/questions?${qs}`, undefined, "GET");
    setPending(false);
    if (res.data === null) return setError(res.error);
    if (!res.data.length) return setError("Chưa có câu nào theo lựa chọn này.");
    setS({ questions: res.data, i: 0, picks: {}, checks: {} });
  }

  async function pick(q: CauHoiOnTap, answerId: number) {
    if (!s || s.checks[q.id]) return;
    setError(null);
    const res = await call<Check>("practice/check", { questionId: q.id, answerId });
    if (res.data === null) return setError(res.error);
    setS((p) => p && { ...p, picks: { ...p.picks, [q.id]: answerId }, checks: { ...p.checks, [q.id]: res.data } });
  }

  if (!s)
    return (
      <form
        className="mt-6 max-w-md space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        <fieldset>
          <legend className="font-semibold">Hạng</legend>
          <div className="mt-1 flex gap-2">
            {classes.map((c) => (
              <label key={c.licenseClassCode} className={`flex-1 cursor-pointer rounded-md border-2 px-4 py-3 text-center font-bold ${code === c.licenseClassCode ? "border-sign bg-sign text-white" : "border-asphalt/25 bg-white"}`}>
                <input type="radio" name="class" className="sr-only" checked={code === c.licenseClassCode} onChange={() => { setCode(c.licenseClassCode); setModuleId(""); }} />
                {c.licenseClassCode}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-3 rounded-md border-2 border-marking bg-white px-4 py-3 font-semibold">
          <input type="checkbox" className="size-5" checked={critical} onChange={(e) => setCritical(e.target.checked)} />
          Chỉ ôn câu điểm liệt ({current.criticalCount} câu)
        </label>
        {critical ? null : (
          <label className="block font-semibold">
            Chương
            <select className="mt-1 w-full rounded-md border border-asphalt/30 bg-white px-3 py-3 font-normal" value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
              <option value="">Tất cả ({current.questionCount} câu)</option>
              {current.chapters.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.questionCount})</option>)}
            </select>
          </label>
        )}
        <p role="alert" className="text-stop empty:hidden">{error}</p>
        <button type="submit" disabled={pending} className={`${button} w-full py-3`}>{pending ? "Đang tải…" : "Bắt đầu ôn"}</button>
      </form>
    );

  const q = s.questions[s.i];
  const check = s.checks[q.id];
  const answered = Object.keys(s.checks).length;
  const right = Object.values(s.checks).filter((c) => c.isCorrect).length;
  const last = s.i === s.questions.length - 1;
  return (
    <div className="mt-4 max-w-2xl">
      <p className="font-semibold" aria-live="polite">Câu {s.i + 1}/{s.questions.length}. Đúng {right}/{answered} câu đã làm.</p>
      <div className="mt-3">
        <NoiDungCauHoi content={q.content} imageUrl={q.imageUrl} />
        <LuaChon name={`q-${q.id}`} answers={q.answers} selectedId={s.picks[q.id] ?? null} correctId={check ? check.correctAnswerId : undefined} onPick={(id) => void pick(q, id)} disabled={!!check} />
      </div>
      <p role="alert" className="mt-2 text-stop empty:hidden">{error}</p>
      {check ? (
        <div role="status" className="mt-4 rounded-md bg-mist p-3">
          <p className={`font-bold ${check.isCorrect ? "text-go" : "text-stop"}`}>{check.isCorrect ? "Đúng" : "Sai"}{check.isCritical ? " (câu điểm liệt)" : ""}</p>
          {check.explanation ? <p className="mt-1 whitespace-pre-line">{check.explanation}</p> : null}
        </div>
      ) : null}
      <div className="mt-4 flex gap-2">
        <button type="button" disabled={s.i === 0} className="flex-1 rounded-md border-2 border-asphalt/30 px-4 py-3 font-semibold disabled:opacity-50" onClick={() => setS({ ...s, i: s.i - 1 })}>Câu trước</button>
        <button type="button" className="rounded-md border-2 border-asphalt/30 px-4 py-3 font-semibold" onClick={() => setS(null)}>Thoát</button>
        {last ? (
          <button type="button" className={`${button} flex-1 py-3`} onClick={() => setS(null)}>Kết thúc</button>
        ) : (
          <button type="button" className={`${button} flex-1 py-3`} onClick={() => setS({ ...s, i: s.i + 1 })}>Câu sau</button>
        )}
      </div>
    </div>
  );
}
