import Link from "next/link";
import { getExamOverview } from "@/lib/api";
import { type AttemptRow, dateTime, scoreText, verdict } from "@/lib/exam";
import { layDuLieuXacThuc } from "@/lib/session";
import { BatDauThi, LoTrinhThi } from "./exam-start";

export default async function ThiHocVien() {
  const [overview, history] = await Promise.all([
    getExamOverview(),
    layDuLieuXacThuc<{ enrollments: { id: number; licenseClassCode: string }[]; attempts: AttemptRow[] }>("student/exams"),
  ]);
  const options = history.enrollments.flatMap((e) => {
    const o = overview.find((x) => x.licenseClassCode === e.licenseClassCode);
    return o?.config ? [{ enrollmentId: e.id, ...o }] : [];
  });
  return (
    <>
      <h1 className="text-2xl font-extrabold">Thi thử</h1>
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
      <p className="mt-4">
        <Link href="/student/practice-questions?tab=wrong" className="font-semibold text-sign underline">Ôn các câu hay làm sai</Link>
      </p>
      <h2 className="mt-8 text-xl font-bold">Lịch sử thi thử</h2>
      {history.attempts.length ? (
        <ul className="mt-2 space-y-2">
          {history.attempts.map((a) => (
            <li key={a.id}>
              <Link href={`/student/exams/${a.id}`} className="block rounded-md border border-asphalt/20 bg-white px-4 py-3">
                <span className="block font-semibold">Hạng {a.examConfig.licenseClassCode}{a.paper ? `, đề số ${a.paper.number}` : ", đề ngẫu nhiên"}</span>
                <span className="block">{dateTime(a.startedAt)}: {scoreText(a)}, {verdict(a)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2">Bạn chưa thi thử lần nào.</p>
      )}
    </>
  );
}
