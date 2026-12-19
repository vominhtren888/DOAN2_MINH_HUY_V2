import Link from "next/link";
import { notFound } from "next/navigation";
import { dateTime, scoreText, type AttemptView, type ReviewQuestion, verdict } from "@/lib/exam";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id)) notFound();
  taiTruoc(`admin/exam-results/${id}`);
  await yeuCauDangNhap("ADMIN");
  const a = await layDuLieuXacThuc<AttemptView>(`admin/exam-results/${id}`);
  const done = !!a.submittedAt;
  return (
    <>
      <Link href="/admin/exam-results" className="underline">← Kết quả thi thử</Link>
      <h1 className="mt-2 text-2xl font-extrabold">Bài thi #{a.id}, hạng {a.examConfig.licenseClassCode}</h1>
      <p className="mt-2">Bắt đầu {dateTime(a.startedAt)}. {done ? `${scoreText(a)}, ${verdict(a)}.` : "Chưa nộp bài."}</p>
      {done ? (
        <ol className="mt-6 space-y-6">
          {(a.questions as ReviewQuestion[]).map((q) => (
            <li key={q.id} className="rounded-md border border-asphalt/20 p-4">
              <p className="font-semibold">{q.isCritical ? <strong className="text-stop">[Điểm liệt] </strong> : null}{q.content}</p>
              <ul className="mt-2 space-y-1">
                {q.answers.map((x) => (
                  <li key={x.id}>
                    {x.content}
                    {x.isCorrect ? " (đáp án đúng)" : ""}
                    {x.id === q.selectedAnswerId ? " (học viên chọn)" : ""}
                  </li>
                ))}
              </ul>
              <p className="mt-2 font-semibold">{q.selectedAnswerId === null ? "Bỏ trống" : q.isCorrect ? "Đúng" : "Sai"}</p>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
}
