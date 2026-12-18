import Link from "next/link";
import { notFound } from "next/navigation";
import type { AttemptView, ReviewQuestion, TakingQuestion } from "@/lib/exam";
import { layDuLieuXacThuc } from "@/lib/session";
import { PhongThiHocVien } from "./exam-room";
import { Review } from "./review";

export default async function TrangLuotThi({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  if (!/^\d+$/.test(attemptId)) notFound();
  const a = await layDuLieuXacThuc<AttemptView>(`student/exams/${attemptId}`);
  const user = a.submittedAt ? null : await layDuLieuXacThuc<{ name: string }>("auth/me");
  return a.submittedAt ? (
    <>
      <p><Link href="/student/exams" className="text-sign underline">Về trang thi thử</Link></p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/student" className="rounded-md border-2 border-sign px-5 py-3 font-semibold text-sign">Về trang chủ</Link>
        <Link href="/student/exams" className="rounded-md bg-sign px-5 py-3 font-semibold text-white">Thi lại</Link>
      </div>
      <Review attempt={a} questions={a.questions as ReviewQuestion[]} />
    </>
  ) : (
    <PhongThiHocVien name={user!.name} attemptId={a.id} deadline={a.deadline} config={a.examConfig} questions={a.questions as TakingQuestion[]} />
  );
}
