import Link from "next/link";
import { getExamOverview } from "@/lib/api";
import { type AttemptRow, type ReviewQuestion, dateTime, scoreText, verdict } from "@/lib/exam";
import { layDuLieuXacThuc, taiTruoc } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { BatDauThi, LoTrinhThi } from "./exam-start";
import { DanhSachCauSai, type WrongQuestionItem } from "./wrong-bank";

export default async function ThiHocVien() {
  taiTruoc("student/exams");
  const [overview, history, sb] = await Promise.all([
    getExamOverview(),
    layDuLieuXacThuc<{ enrollments: { id: number; licenseClassCode: string }[]; attempts: AttemptRow[] }>("student/exams"),
    supabaseServer(),
  ]);
  const options = history.enrollments.flatMap((e) => {
    const o = overview.find((x) => x.licenseClassCode === e.licenseClassCode);
    return o?.config ? [{ enrollmentId: e.id, ...o }] : [];
  });

  // 1 truy vấn gom nhóm duy nhất thay cho tối đa 10 RPC student/exams/{id} (xóa hoàn toàn N+1)
  const submittedAttempts = history.attempts.filter((a) => a.submittedAt).slice(0, 30);
  const submittedIds = submittedAttempts.map((a) => a.id);
  const wrongItems: WrongQuestionItem[] = [];

  if (submittedIds.length) {
    const attemptById = new Map(submittedAttempts.map((a) => [a.id, a]));
    const attemptRank = new Map(submittedIds.map((id, idx) => [id, idx]));
    const { data: wrongRows } = await sb
      .from("chi_tiet_bai_thi_thu")
      .select(
        "attemptId, order, selectedAnswerId, isCorrect, isCritical, cau_hoi!inner(id, content, imageUrl, isCritical, explanation, dap_an(id, content, isCorrect, order))",
      )
      .in("attemptId", submittedIds)
      .eq("isCorrect", false);

    type RawWrong = {
      attemptId: number;
      order: number;
      selectedAnswerId: number | null;
      isCorrect: boolean | null;
      isCritical: boolean;
      cau_hoi:
        | {
            id: number;
            content: string;
            imageUrl: string | null;
            isCritical: boolean;
            explanation: string | null;
            dap_an: { id: number; content: string; isCorrect: boolean; order: number }[] | null;
          }
        | {
            id: number;
            content: string;
            imageUrl: string | null;
            isCritical: boolean;
            explanation: string | null;
            dap_an: { id: number; content: string; isCorrect: boolean; order: number }[] | null;
          }[]
        | null;
    };

    const sorted = ((wrongRows ?? []) as unknown as RawWrong[]).sort((a, b) => {
      const ra = attemptRank.get(a.attemptId) ?? 999;
      const rb = attemptRank.get(b.attemptId) ?? 999;
      return ra !== rb ? ra - rb : a.order - b.order;
    });

    const seenQuestionIds = new Set<number>();
    for (const r of sorted) {
      const q = Array.isArray(r.cau_hoi) ? r.cau_hoi[0] : r.cau_hoi;
      const attempt = attemptById.get(r.attemptId);
      if (!q || !attempt || seenQuestionIds.has(q.id)) continue;
      seenQuestionIds.add(q.id);
      const answers = [...(q.dap_an ?? [])].sort((a, b) => a.order - b.order);
      const correctAns = answers.find((a) => a.isCorrect);
      const reviewQ: ReviewQuestion = {
        id: q.id,
        content: q.content,
        imageUrl: q.imageUrl,
        isCritical: Boolean(q.isCritical || r.isCritical),
        answers: answers.map((a) => ({ id: a.id, content: a.content, isCorrect: a.isCorrect })),
        selectedAnswerId: r.selectedAnswerId,
        correctAnswerId: correctAns?.id ?? 0,
        isCorrect: false,
        explanation: q.explanation,
      };
      wrongItems.push({
        question: reviewQ,
        attemptId: attempt.id,
        licenseClassCode: attempt.examConfig.licenseClassCode,
        paperNumber: attempt.paper?.number ?? null,
        startedAt: attempt.startedAt,
      });
    }
  }

  return (
    <>
      <h1 className="text-2xl font-extrabold">Tự ôn &amp; Thi thử 20 bộ đề</h1>
      <p className="mt-1 text-sm text-slate-600">
        Khu vực <strong>Tự ôn &amp; Thi thử</strong>: hoàn thành <strong>Đạt đủ 20/20 bộ đề</strong> (không sai câu điểm liệt) để đạt 100% tiêu chí Lý thuyết. Đề làm <strong>trượt không được tính vào tiến độ</strong>. Lịch học Lý thuyết cố định cùng giảng viên xem tại{" "}
        <Link href="/student/schedule" className="font-semibold text-sign underline">Lịch học</Link>.
      </p>
      {options.length ? (
        <BatDauThi options={options} />
      ) : (
        <p className="mt-4">Chưa có đề thi thử cho khóa học của bạn. Bạn quay lại sau nhé.</p>
      )}
      {options.length ? (
        <>
          <h2 className="mt-8 text-xl font-bold">Lộ trình thi theo bộ đề</h2>
          {options.map((o) => <LoTrinhThi key={o.enrollmentId} option={o} attempts={history.attempts} />)}
        </>
      ) : null}

      <h2 className="mt-8 text-xl font-bold">Lịch sử thi thử (xem toàn bộ câu hỏi &amp; đáp án)</h2>
      {history.attempts.length ? (
        <ul className="mt-2 space-y-2">
          {history.attempts.map((a) => (
            <li key={a.id}>
              <Link href={`/student/exams/${a.id}`} className="block rounded-md border border-asphalt/20 bg-white px-4 py-3 hover:border-sign/50">
                <span className="block font-semibold">Hạng {a.examConfig.licenseClassCode}{a.paper ? `, đề số ${a.paper.number}` : ", đề ngẫu nhiên"}</span>
                <span className="block text-sm text-slate-600">{dateTime(a.startedAt)}: {scoreText(a)}, {verdict(a)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2">Bạn chưa thi thử lần nào.</p>
      )}

      <h2 className="mt-8 text-xl font-bold">Những câu làm sai để tự ôn ({wrongItems.length})</h2>
      <p className="mt-1 text-sm text-slate-600">
        Tổng hợp các câu bạn đã chọn sai hoặc bỏ trống từ các bài thi thử gần nhất, kèm đáp án đúng và giải thích ở dưới.
      </p>
      <DanhSachCauSai items={wrongItems} />
    </>
  );
}
