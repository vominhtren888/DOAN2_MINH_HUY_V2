"use client";

import { useState } from "react";
import { LuaChon, NoiDungCauHoi } from "@/components/student/question";
import { type AttemptRow, type ReviewQuestion, dateTime, scoreText, verdict } from "@/lib/exam";

type KetQua = Pick<AttemptRow, "submittedAt" | "correctCount" | "passed" | "failedCritical" | "examConfig">;

export function taoGiaiThichCau(q: ReviewQuestion): string {
  const correctAns = q.answers.find((a) => a.id === q.correctAnswerId);
  const selectedAns = q.answers.find((a) => a.id === q.selectedAnswerId);
  const baseExpl = (q.explanation ?? "").trim();
  const isGeneric =
    !baseExpl || baseExpl.startsWith("Đáp án đúng theo Bộ 600 câu hỏi");

  const lines: string[] = [];
  if (correctAns) {
    lines.push(`Đáp án đúng là: "${correctAns.content}".`);
  }
  if (!q.isCorrect && selectedAns) {
    lines.push(`Bạn đã chọn "${selectedAns.content}" — phương án này chưa chính xác.`);
  } else if (!q.isCorrect && !q.selectedAnswerId) {
    lines.push("Bạn đã bỏ trống câu này khi nộp bài.");
  }
  if (q.isCritical) {
    lines.push("Lưu ý: Đây là câu điểm liệt — làm sai câu này sẽ bị đánh TRƯỢT ngay cả khi đủ điểm.");
  }
  lines.push(
    isGeneric
      ? "Ghi nhớ nội dung này theo Bộ 600 câu hỏi dùng cho sát hạch lái xe cơ giới đường bộ (2025)."
      : baseExpl,
  );
  return lines.join("\n");
}

export function Review({ attempt, questions }: { attempt: KetQua; questions: ReviewQuestion[] }) {
  const passed = attempt.passed;
  const safeQuestions = Array.isArray(questions) ? questions : [];
  const wrongQuestions = safeQuestions
    .map((q, idx) => ({ q, number: idx + 1 }))
    .filter(({ q }) => !q.isCorrect);
  const [tab, setTab] = useState<"all" | "wrong">("all");
  const shown =
    tab === "wrong"
      ? wrongQuestions
      : safeQuestions.map((q, idx) => ({ q, number: idx + 1 }));

  return (
    <div className="max-w-3xl">
      <h1 className="mt-4 text-2xl font-extrabold">Kết quả thi thử hạng {attempt.examConfig.licenseClassCode}</h1>
      <div className={`mt-3 rounded-lg border-2 p-4 ${passed ? "border-go bg-go/10" : "border-stop bg-stop/10"}`}>
        <p className={`text-3xl font-extrabold ${passed ? "text-go" : "text-stop"}`}>{scoreText(attempt)} câu đúng</p>
        <p className="font-semibold">{verdict(attempt)}</p>
        <p className="text-sm">Đạt từ {attempt.examConfig.passScore} câu đúng. Nộp lúc {dateTime(attempt.submittedAt!)}.</p>
      </div>

      {/* Thanh chuyển mục Tất cả / Câu làm sai */}
      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Chế độ xem lại bài thi">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "all"}
          onClick={() => setTab("all")}
          className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-bold ${
            tab === "all"
              ? "border-[#0279b8] bg-[#0279b8] text-white"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Tất cả câu hỏi ({safeQuestions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "wrong"}
          onClick={() => setTab("wrong")}
          className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-bold ${
            tab === "wrong"
              ? "border-stop bg-stop text-white"
              : wrongQuestions.length > 0
                ? "border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
                : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          Những câu làm sai ({wrongQuestions.length})
        </button>
      </div>

      {tab === "all" && safeQuestions.length > 0 ? (
        <ul className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-10" aria-label="Kết quả từng câu">
          {safeQuestions.map((q, n) => (
            <li key={q.id}>
              <a
                href={`#q${n + 1}`}
                aria-label={`Câu ${n + 1}: ${q.isCorrect ? "đúng" : q.selectedAnswerId ? "sai" : "bỏ trống"}`}
                className={`flex h-11 items-center justify-center rounded-md font-bold text-white ${q.isCorrect ? "bg-go" : "bg-stop"}`}
              >
                {n + 1}
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      {shown.length === 0 ? (
        <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-800">
          {safeQuestions.length === 0
            ? "Lượt thi này không có dữ liệu chi tiết từng câu hỏi."
            : "Tuyệt vời! Bạn không làm sai câu nào trong đề thi này."}
        </div>
      ) : (
        <ol className="mt-6 space-y-6">
          {shown.map(({ q, number }) => (
            <li key={q.id} id={`q${number}`} className="scroll-mt-4 rounded-lg border border-asphalt/20 bg-white p-4">
              <p className="mb-2 font-bold">
                Câu {number}:{" "}
                <span className={q.isCorrect ? "text-go" : "text-stop"}>
                  {q.isCorrect ? "Đúng" : q.selectedAnswerId ? "Sai" : "Bỏ trống"}
                </span>
                {q.isCritical ? (
                  <span className="ml-2 rounded bg-marking px-2 py-0.5 text-sm text-navy">Điểm liệt</span>
                ) : null}
              </p>
              <NoiDungCauHoi content={q.content} imageUrl={q.imageUrl} />
              <LuaChon name={`r-${q.id}`} answers={q.answers} selectedId={q.selectedAnswerId} correctId={q.correctAnswerId} disabled />
              <div className="mt-3 whitespace-pre-line rounded-md border border-slate-200 bg-mist p-3 text-sm leading-relaxed text-slate-800">
                <span className="font-bold text-navy">Giải thích: </span>
                {taoGiaiThichCau(q)}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
