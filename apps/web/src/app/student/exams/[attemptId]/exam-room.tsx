"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { NoiDungCauHoi } from "@/components/student/question";
import type { AttemptRow, TakingQuestion } from "@/lib/exam";
import { send } from "@/lib/send";

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

type Answers = { questionId: number; answerId: number | null }[];
type Props = {
  storageKey: string;
  deadline: string;
  config: AttemptRow["examConfig"];
  questions: TakingQuestion[];
  /** Tên hiện ở đầu phòng thi. */
  name: string;
  onExit: () => void;
  /** Trả về câu báo lỗi, hoặc null khi đã nộp xong. */
  onSubmit: (answers: Answers) => Promise<string | null>;
};

export function PhongThiHocVien({ attemptId, ...props }: Omit<Props, "storageKey" | "onSubmit" | "onExit"> & { attemptId: number }) {
  const router = useRouter();
  return (
    <PhongThi
      {...props}
      onExit={() => router.push("/student/exams")}
      storageKey={`exam-${attemptId}`}
      onSubmit={async (answers) => {
        const err = await send(`student/exams/${attemptId}/submit`, { answers });
        if (err && !/đã nộp/.test(err)) return err;
        router.refresh();
        return null;
      }}
    />
  );
}

/** Phòng thi dùng chung cho học viên và khách. */
export function PhongThi({ storageKey: key, deadline, config, questions, name, onExit, onSubmit }: Props) {
  const end = new Date(deadline).getTime();
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [left, setLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const latest = useRef(picks);
  const submitRef = useRef<() => Promise<void>>(async () => {});
  const fired = useRef(false);
  useEffect(() => {
    latest.current = picks;
  }, [picks]);

  // Khôi phục đáp án đã chọn nếu lỡ tải lại trang (chỉ lưu trên máy này)
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage chỉ có ở trình duyệt, đọc lúc render sẽ lệch HTML server
      if (saved) setPicks(JSON.parse(saved));
    } catch {}
  }, [key]);

  const submit = useCallback(async () => {
    setSending(true);
    setError(null);
    const answers = questions.map((q) => ({ questionId: q.id, answerId: latest.current[q.id] ?? null }));
    const err = await onSubmit(answers);
    if (err) {
      setError(err);
      setSending(false);
      return;
    }
    sessionStorage.removeItem(key);
  }, [key, onSubmit, questions]);

  useEffect(() => {
    submitRef.current = submit;
  }, [submit]);

  // Hết giờ thì tự nộp đúng một lần
  useEffect(() => {
    const tick = () => {
      const remain = end - Date.now();
      setLeft(remain);
      if (remain <= 0 && !fired.current) {
        fired.current = true;
        void submitRef.current();
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [end]);

  const q = questions[i];
  const answered = Object.keys(picks).length;
  const low = left !== null && left < 5 * 60_000;

  const pick = useCallback(
    (questionId: number, answerId: number) =>
      setPicks((p) => {
        const next = { ...p, [questionId]: answerId };
        sessionStorage.setItem(key, JSON.stringify(next));
        return next;
      }),
    [key],
  );

  // Phím 1–4 chọn đáp án, ← → chuyển câu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || confirming || sending) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault(); // không để mũi tên đổi ô radio đang focus
        setI((n) => Math.min(questions.length - 1, Math.max(0, n + (e.key === "ArrowLeft" ? -1 : 1))));
      } else {
        const a = q.answers[Number(e.key) - 1];
        if (a) pick(q.id, a.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirming, sending, q, questions.length, pick]);

  const the = "rounded-2xl border border-slate-200 bg-white shadow-sm";
  const nutChuyen = "cursor-pointer rounded-xl border border-slate-400 bg-white px-5 py-3 font-bold disabled:cursor-default disabled:opacity-40";
  return (
    // Phủ kín màn hình để che menu cổng học viên trong lúc làm bài
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-50 text-left">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <div className="min-w-0 leading-tight">
          <p className="truncate text-lg font-extrabold">{name}</p>
          <p className="text-sm">Thi thử hạng {config.licenseClassCode}</p>
        </div>
        <button type="button" disabled={sending} className={nutChuyen} onClick={onExit}>Thoát</button>
      </header>

      <div className="flex flex-1 flex-col gap-4 p-3 sm:p-4 lg:min-h-0 lg:flex-row">
        <div className={`${the} order-2 flex min-w-0 flex-1 flex-col p-4 sm:p-6 lg:order-none lg:overflow-y-auto`}>
          <div className="mb-3 flex flex-wrap items-center gap-2.5">
            <p className="text-lg font-extrabold text-sign tabular-nums">
              Câu {String(i + 1).padStart(2, "0")}/{questions.length}
            </p>
            {q.isCritical ? (
              <span
                role="note"
                className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-3 py-0.5 text-xs font-extrabold text-red-700"
              >
                ⚠ Câu điểm liệt (sai câu này sẽ trượt ngay)
              </span>
            ) : null}
          </div>
          <NoiDungCauHoi content={q.content} imageUrl={q.imageUrl} />
          <ul className="mt-4 space-y-3">
            {q.answers.map((a, n) => {
              const chon = picks[q.id] === a.id;
              return (
                <li key={a.id}>
                  <label className={`relative flex cursor-pointer items-center gap-4 rounded-xl border-2 px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-marking ${chon ? "border-sign bg-sign/10" : "border-slate-200 bg-white hover:border-sign/50"}`}>
                    {/* radio trong suốt phủ cả dòng: vẫn bấm, đọc màn hình và kiểm thử được */}
                    <input type="radio" name={`q-${q.id}`} className="absolute inset-0 cursor-pointer opacity-0" checked={chon} disabled={sending} onChange={() => pick(q.id, a.id)} />
                    <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-xl border font-bold ${chon ? "border-sign bg-sign text-white" : "border-slate-400"}`}>
                      {String.fromCharCode(65 + n)}<sub>{n + 1}</sub>
                    </span>
                    <span>{a.content}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="mt-auto flex items-center justify-between gap-3 pt-6">
            <button type="button" disabled={i === 0} className={nutChuyen} onClick={() => setI(i - 1)}><span aria-hidden="true">← </span>Câu trước</button>
            <p className="hidden text-center text-sm md:block">Phím 1–4 chọn đáp án, phím ← → chuyển câu</p>
            <button type="button" disabled={i === questions.length - 1} className={nutChuyen} onClick={() => setI(i + 1)}>Câu sau<span aria-hidden="true"> →</span></button>
          </div>
        </div>

        {/* Điện thoại: đồng hồ dính trên cùng, lưới câu nằm dưới câu hỏi */}
        <aside className="contents lg:flex lg:w-96 lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-white lg:p-4 lg:shadow-sm">
          <p role="timer" aria-label="Thời gian còn lại" className={`sticky top-0 z-10 order-1 shrink-0 rounded-xl border py-2 text-center text-4xl font-extrabold tabular-nums lg:static lg:py-4 lg:text-6xl ${low ? "border-stop bg-red-50 text-stop" : "border-sign/30 bg-sky-100 text-sign"}`}>
            {left === null ? "--:--" : clock(left)}
          </p>
          <div className={`${the} order-3 flex flex-1 flex-col p-4 lg:border-0 lg:p-0 lg:pt-4 lg:shadow-none`}>
            <p className="flex justify-between font-bold"><span>Đã làm {answered}/{questions.length}</span><span>Đạt từ {config.passScore}/{config.questionCount}</span></p>
            <nav aria-label="Lưới câu hỏi" className="mt-3">
              <ul className="grid grid-cols-6 gap-2">
                {questions.map((x, n) => {
                  const daLam = Boolean(picks[x.id]);
                  const diemLiet = Boolean(x.isCritical);
                  return (
                    <li key={x.id}>
                      <button
                        type="button"
                        aria-label={`Câu ${n + 1}${diemLiet ? ", câu điểm liệt" : ""}${daLam ? ", đã chọn" : ", chưa chọn"}`}
                        aria-current={n === i}
                        title={diemLiet ? `Câu ${n + 1} — Câu điểm liệt` : `Câu ${n + 1}`}
                        onClick={() => setI(n)}
                        className={`relative flex h-14 w-full cursor-pointer flex-col items-center justify-center rounded-lg border font-bold leading-tight ${
                          n === i
                            ? "border-sign bg-sign text-white outline-2 outline-offset-1 outline-sign"
                            : daLam
                              ? "border-go bg-go text-white"
                              : diemLiet
                                ? "border-red-400 bg-red-50 text-red-800"
                                : "border-slate-400 bg-white"
                        }`}
                      >
                        {diemLiet ? (
                          <span
                            aria-hidden="true"
                            className="absolute top-1 right-1 size-2 rounded-full bg-red-600 ring-1 ring-white"
                          />
                        ) : null}
                        <span>{n + 1}</span>
                        <span aria-hidden="true">{daLam ? "✓" : n === i ? "●" : "–"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <p className="mt-3 text-sm">
              Ô xanh dương: đang chọn. Ô xanh lá ✓: đã trả lời. Chấm đỏ góc trên: <strong className="text-red-700">câu điểm liệt</strong>.
            </p>

            <div className="mt-auto pt-4">
              <p role="alert" className="mb-2 text-stop empty:hidden">{error}</p>
              {confirming ? (
                <div className="rounded-xl border-2 border-marking p-4">
                  <p className="font-semibold">
                    {answered < questions.length ? `Còn ${questions.length - answered} câu chưa chọn. ` : ""}Nộp bài bây giờ? Nộp rồi không sửa được.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" disabled={sending} className="flex-1 cursor-pointer rounded-xl bg-stop px-4 py-3 font-semibold text-white disabled:opacity-60" onClick={() => void submit()}>{sending ? "Đang nộp…" : "Nộp bài"}</button>
                    <button type="button" disabled={sending} className={`flex-1 ${nutChuyen}`} onClick={() => setConfirming(false)}>Làm tiếp</button>
                  </div>
                </div>
              ) : (
                <button type="button" className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-sign to-navy px-4 py-4 text-lg font-bold text-white hover:brightness-110" onClick={() => setConfirming(true)}>Nộp bài</button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
