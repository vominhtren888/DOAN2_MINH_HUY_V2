"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LuaChon, NoiDungCauHoi } from "@/components/student/question";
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
  /** Trả về câu báo lỗi, hoặc null khi đã nộp xong. */
  onSubmit: (answers: Answers) => Promise<string | null>;
};

export function PhongThiHocVien({ attemptId, ...props }: Omit<Props, "storageKey" | "onSubmit"> & { attemptId: number }) {
  const router = useRouter();
  return (
    <PhongThi
      {...props}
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
export function PhongThi({ storageKey: key, deadline, config, questions, onSubmit }: Props) {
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
  return (
    <div className="w-full max-w-6xl">
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b-4 border-marking bg-navy px-4 py-3 text-white md:mx-0 md:rounded-md">
        <p className="font-semibold">Câu {i + 1}/{questions.length} <span className="font-normal">(đã làm {answered})</span></p>
        <p role="timer" aria-label="Thời gian còn lại" className={`rounded-md px-3 py-1 text-xl font-extrabold tabular-nums ${low ? "bg-stop" : "bg-white/15"}`}>
          {left === null ? "--:--" : clock(left)}
        </p>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div>
        <div>
        <NoiDungCauHoi content={q.content} imageUrl={q.imageUrl} />
        <LuaChon
          name={`q-${q.id}`}
          answers={q.answers}
          selectedId={picks[q.id] ?? null}
          disabled={sending}
          onPick={(id) =>
            setPicks((p) => {
              const next = { ...p, [q.id]: id };
              sessionStorage.setItem(key, JSON.stringify(next));
              return next;
            })
          }
        />
      </div>

      <div className="mt-4 flex gap-2">
        <button type="button" disabled={i === 0} className="flex-1 rounded-md border-2 border-asphalt/30 px-4 py-3 font-semibold disabled:opacity-50" onClick={() => setI(i - 1)}>Câu trước</button>
        <button type="button" disabled={i === questions.length - 1} className="flex-1 rounded-md bg-sign px-4 py-3 font-semibold text-white disabled:opacity-50" onClick={() => setI(i + 1)}>Câu sau</button>
      </div>

      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
      <nav aria-label="Lưới câu hỏi">
        <h2 className="mb-2 font-bold">Bảng câu hỏi</h2>
        <ul className="grid grid-cols-5 gap-2">
          {questions.map((x, n) => (
            <li key={x.id}>
              <button
                type="button"
                aria-label={`Câu ${n + 1}${picks[x.id] ? ", đã chọn" : ", chưa chọn"}`}
                aria-current={n === i}
                onClick={() => setI(n)}
                className={`h-11 w-full rounded-md border-2 font-bold ${n === i ? "border-marking" : "border-transparent"} ${picks[x.id] ? "bg-sign text-white" : "bg-mist"}`}
              >
                {n + 1}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm">Xanh là đã chọn, xám là chưa chọn.</p>
      </nav>

      <p role="alert" className="mt-3 text-stop empty:hidden">{error}</p>
      {confirming ? (
        <div className="mt-6 rounded-md border-2 border-marking bg-white p-4">
          <p className="font-semibold">
            {answered < questions.length ? `Còn ${questions.length - answered} câu chưa chọn. ` : ""}Nộp bài bây giờ? Nộp rồi không sửa được.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={sending} className="flex-1 rounded-md bg-stop px-4 py-3 font-semibold text-white disabled:opacity-60" onClick={() => void submit()}>{sending ? "Đang nộp…" : "Nộp bài"}</button>
            <button type="button" disabled={sending} className="flex-1 rounded-md border-2 border-asphalt/30 px-4 py-3 font-semibold" onClick={() => setConfirming(false)}>Làm tiếp</button>
          </div>
        </div>
      ) : (
        <button type="button" className="group mt-6 w-full cursor-pointer rounded-md bg-marking px-4 py-3 font-bold text-navy transition duration-200 hover:-translate-y-0.5 hover:bg-navy hover:text-marking hover:shadow-lg active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0" onClick={() => setConfirming(true)}><span className="inline-block transition-transform duration-200 group-hover:scale-110 motion-reduce:transform-none">Nộp bài</span></button>
      )}
      <p className="mt-3 text-sm">Hạng {config.licenseClassCode}: {config.questionCount} câu, {config.durationMinutes} phút, đạt từ {config.passScore} câu đúng.</p>
      </aside>
      </div>
    </div>
  );
}
