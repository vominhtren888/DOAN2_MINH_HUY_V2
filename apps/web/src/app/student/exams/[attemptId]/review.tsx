import { LuaChon, NoiDungCauHoi } from "@/components/student/question";
import { type AttemptRow, type ReviewQuestion, dateTime, scoreText, verdict } from "@/lib/exam";

type KetQua = Pick<AttemptRow, "submittedAt" | "correctCount" | "passed" | "failedCritical" | "examConfig">;

export function Review({ attempt, questions }: { attempt: KetQua; questions: ReviewQuestion[] }) {
  const passed = attempt.passed;
  return (
    <div className="max-w-3xl">
      <h1 className="mt-4 text-2xl font-extrabold">Kết quả thi thử hạng {attempt.examConfig.licenseClassCode}</h1>
      <div className={`mt-3 rounded-lg border-2 p-4 ${passed ? "border-go bg-go/10" : "border-stop bg-stop/10"}`}>
        <p className={`text-3xl font-extrabold ${passed ? "text-go" : "text-stop"}`}>{scoreText(attempt)} câu đúng</p>
        <p className="font-semibold">{verdict(attempt)}</p>
        <p className="text-sm">Đạt từ {attempt.examConfig.passScore} câu đúng. Nộp lúc {dateTime(attempt.submittedAt!)}.</p>
      </div>
      <ul className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-10" aria-label="Kết quả từng câu">
        {questions.map((q, n) => (
          <li key={q.id}>
            <a href={`#q${n + 1}`} aria-label={`Câu ${n + 1}: ${q.isCorrect ? "đúng" : q.selectedAnswerId ? "sai" : "bỏ trống"}`} className={`flex h-11 items-center justify-center rounded-md font-bold text-white ${q.isCorrect ? "bg-go" : "bg-stop"}`}>
              {n + 1}
            </a>
          </li>
        ))}
      </ul>
      <ol className="mt-6 space-y-6">
        {questions.map((q, n) => (
          <li key={q.id} id={`q${n + 1}`} className="scroll-mt-4 rounded-lg border border-asphalt/20 bg-white p-4">
            <p className="mb-2 font-bold">
              Câu {n + 1}: <span className={q.isCorrect ? "text-go" : "text-stop"}>{q.isCorrect ? "Đúng" : q.selectedAnswerId ? "Sai" : "Bỏ trống"}</span>
              {q.isCritical ? <span className="ml-2 rounded bg-marking px-2 py-0.5 text-sm text-navy">Điểm liệt</span> : null}
            </p>
            <NoiDungCauHoi content={q.content} imageUrl={q.imageUrl} />
            <LuaChon name={`r-${q.id}`} answers={q.answers} selectedId={q.selectedAnswerId} correctId={q.correctAnswerId} disabled />
            {q.explanation ? <p className="mt-3 whitespace-pre-line rounded-md bg-mist p-3"><span className="font-semibold">Giải thích: </span>{q.explanation}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
