import Link from "next/link";
import { getExamOverview } from "@/lib/exam";
import type { CauLamSai } from "@/lib/groupa";
import { layDuLieuXacThuc } from "@/lib/session";
import { Practice } from "./practice";

const tab = "rounded-md border px-4 py-2 font-semibold aria-[current=page]:border-navy aria-[current=page]:bg-navy aria-[current=page]:text-white border-asphalt/30";

export default async function TrangOnTap({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const wrong = (await searchParams).tab === "wrong";
  return (
    <>
      <h1 className="text-2xl font-extrabold">Ôn câu hỏi</h1>
      <nav aria-label="Chế độ ôn" className="mt-3 flex flex-wrap gap-2">
        <Link href="/student/practice-questions" aria-current={wrong ? undefined : "page"} className={tab}>Ôn theo chương</Link>
        <Link href="/student/practice-questions?tab=wrong" aria-current={wrong ? "page" : undefined} className={tab}>Ôn các câu hay làm sai</Link>
      </nav>
      {wrong ? <WrongList /> : <Topics />}
    </>
  );
}

async function Topics() {
  const overview = await getExamOverview();
  return (
    <>
      <p className="mt-3">Chọn đáp án để biết đúng hay sai ngay, kèm giải thích nếu có.</p>
      {overview.some((o) => o.questionCount) ? (
        <Practice overview={overview} />
      ) : (
        <p className="mt-4">Kho câu hỏi chưa có nội dung. Bạn quay lại sau nhé.</p>
      )}
    </>
  );
}

// Câu sai nhiều nhất trong các bài thi thử đã nộp; đã nộp bài nên được xem đáp án đúng
async function WrongList() {
  const rows = await layDuLieuXacThuc<CauLamSai[]>("student/wrong-questions");
  if (!rows.length) return <p className="mt-4">Chưa có câu nào làm sai. Hãy làm thêm bài thi thử để có dữ liệu ôn.</p>;
  return (
    <>
      <p className="mt-3">Các câu bạn sai nhiều nhất trong thi thử, xếp từ nhiều lần sai đến ít.</p>
      <ol className="mt-4 max-w-2xl space-y-4">
        {rows.map((q) => (
          <li key={q.id} className="rounded-md border border-asphalt/20 bg-white p-4">
            <p className="text-sm font-semibold text-stop">Sai {q.wrongCount} lần{q.isCritical ? ", câu điểm liệt" : ""}</p>
            <p className="mt-1 whitespace-pre-line font-semibold">{q.content}</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh do Admin nhập, chưa khai báo trong next.config */}
            {q.imageUrl ? <img src={q.imageUrl} alt="Hình minh họa câu hỏi" className="mt-2 max-h-60" /> : null}
            <ul className="mt-2 space-y-1">
              {q.answers.map((a) => (
                <li key={a.id} className={`rounded-md px-3 py-2 ${a.isCorrect ? "bg-go/15 font-semibold" : "bg-mist"}`}>
                  {a.content}{a.isCorrect ? " (đáp án đúng)" : ""}
                </li>
              ))}
            </ul>
            {q.explanation ? <p className="mt-2 whitespace-pre-line text-sm">{q.explanation}</p> : null}
          </li>
        ))}
      </ol>
    </>
  );
}
