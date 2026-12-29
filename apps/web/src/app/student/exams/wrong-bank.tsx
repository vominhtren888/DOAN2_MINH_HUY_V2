import Link from "next/link";
import { NoiDungCauHoi } from "@/components/student/question";
import type { AttemptView, ReviewQuestion } from "@/lib/exam";

export type WrongQuestionItem = {
  question: ReviewQuestion;
  attemptId: number;
  licenseClassCode: string;
  paperNumber: number | null;
  startedAt: string;
};

function taoGiaiThich(q: ReviewQuestion): string {
  const correctAns = q.answers.find((a) => a.id === q.correctAnswerId);
  const selectedAns = q.answers.find((a) => a.id === q.selectedAnswerId);
  const baseExpl = (q.explanation ?? "").trim();
  const isGeneric = !baseExpl || baseExpl.startsWith("Đáp án đúng theo Bộ 600 câu hỏi");

  const lines: string[] = [];
  if (correctAns) {
    lines.push(`Đáp án đúng là: "${correctAns.content}".`);
  }
  if (selectedAns) {
    lines.push(`Bạn đã chọn "${selectedAns.content}" — phương án này chưa chính xác.`);
  } else {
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

export function tongHopCauSai(attempts: AttemptView[]): WrongQuestionItem[] {
  const seen = new Set<number>();
  const items: WrongQuestionItem[] = [];
  for (const a of attempts) {
    if (!a.submittedAt || !Array.isArray(a.questions)) continue;
    for (const raw of a.questions) {
      const q = raw as ReviewQuestion;
      if (!q || q.isCorrect || seen.has(q.id)) continue;
      seen.add(q.id);
      items.push({
        question: q,
        attemptId: a.id,
        licenseClassCode: a.examConfig.licenseClassCode,
        paperNumber: a.paper?.number ?? null,
        startedAt: a.startedAt,
      });
    }
  }
  return items;
}

export function DanhSachCauSai({ items }: { items: WrongQuestionItem[] }) {
  if (!items.length) {
    return (
      <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
        Chưa ghi nhận câu làm sai nào từ các bài thi thử đã nộp.
      </p>
    );
  }
  return (
    <ol className="mt-3 space-y-4">
      {items.map((item, idx) => {
        const q = item.question;
        const selected = q.answers.find((a) => a.id === q.selectedAnswerId);
        const correct = q.answers.find((a) => a.id === q.correctAnswerId);
        return (
          <li key={`${q.id}-${item.attemptId}`} className="rounded-lg border border-red-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-bold text-red-800">
                  Câu sai #{idx + 1}
                </span>
                {q.isCritical ? (
                  <span className="rounded bg-marking px-2 py-0.5 font-bold text-navy">Điểm liệt</span>
                ) : null}
                <span className="text-slate-500">
                  Hạng {item.licenseClassCode}
                  {item.paperNumber ? ` · Đề số ${item.paperNumber}` : " · Đề ngẫu nhiên"}
                </span>
              </div>
              <Link href={`/student/exams/${item.attemptId}`} className="font-semibold text-sign underline">
                Xem lại cả đề →
              </Link>
            </div>
            <div className="font-medium text-slate-900">
              <NoiDungCauHoi content={q.content} imageUrl={q.imageUrl} />
            </div>
            <div className="mt-2 space-y-1.5 text-sm">
              <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                <strong>Bạn đã chọn:</strong> {selected ? selected.content : "(Bỏ trống)"}
              </p>
              <p className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900">
                <strong>Đáp án đúng:</strong> {correct ? correct.content : "—"}
              </p>
            </div>
            <p className="mt-3 whitespace-pre-line rounded-md border border-slate-200 bg-mist p-3 text-sm leading-relaxed text-slate-800">
              <span className="font-bold text-navy">Giải thích: </span>
              {taoGiaiThich(q)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
