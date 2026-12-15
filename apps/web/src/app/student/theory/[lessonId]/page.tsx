import Link from "next/link";
import { notFound } from "next/navigation";
import { dateTime } from "@/lib/exam";
import { layDuLieuXacThuc } from "@/lib/session";
import { type XemBaiHoc, urlAnToan } from "@/lib/student";
import { NutHoanThanh } from "./complete-button";

export default async function TrangBaiHoc({
  params,
  searchParams,
}: {
  params: Promise<{ lessonId: string }>;
  searchParams: Promise<{ enrollmentId?: string }>;
}) {
  const { lessonId } = await params;
  const { enrollmentId } = await searchParams;
  if (!/^\d+$/.test(lessonId)) notFound();
  const query = enrollmentId && /^\d+$/.test(enrollmentId) ? `?enrollmentId=${enrollmentId}` : "";
  const lesson = await layDuLieuXacThuc<XemBaiHoc>(`student/lessons/${lessonId}${query}`);
  return (
    <article className="max-w-2xl">
      <p><Link href="/student/theory" className="text-sign underline">Quay lại danh sách bài</Link></p>
      <p className="mt-4 text-sm font-semibold">{lesson.module.title}</p>
      <h1 className="text-2xl font-extrabold">{lesson.title}</h1>
      {lesson.content ? <div className="mt-4 whitespace-pre-line leading-relaxed">{lesson.content}</div> : <p className="mt-4">Bài này chưa có nội dung chữ.</p>}
      {lesson.resources.length ? (
        <>
          <h2 className="mt-6 font-bold">Tài liệu</h2>
          <ul className="mt-2 space-y-2">
            {lesson.resources.map((r) => {
              const href = urlAnToan(r.url);
              return (
                <li key={r.id}>
                  {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="text-sign underline">{r.title}</a> : r.title}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
      <div className="mt-8">
        {lesson.completedAt ? (
          <p className="font-semibold text-go">Bạn đã học xong bài này lúc {dateTime(lesson.completedAt)}.</p>
        ) : (
          <NutHoanThanh lessonId={lesson.id} enrollmentId={lesson.enrollmentId} />
        )}
      </div>
    </article>
  );
}
