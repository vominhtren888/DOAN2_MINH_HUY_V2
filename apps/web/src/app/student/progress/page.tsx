import { Bar } from "@/components/student/bar";
import { gearbox } from "@/lib/api";
import type { DatEnrollment } from "@/lib/dat";
import { type AttemptRow, dateTime, scoreText, verdict } from "@/lib/exam";
import { layDuLieuXacThuc } from "@/lib/session";
import { chuGio, type Overview, percent } from "@/lib/student";

export default async function TienDoHocVien() {
  const [courses, dat, exams] = await Promise.all([
    layDuLieuXacThuc<Overview[]>("student/overview"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<{ attempts: AttemptRow[] }>("student/exams"),
  ]);
  const datOf = new Map(dat.map((d) => [d.id, d.dat.counted]));
  return (
    <>
      <h1 className="text-2xl font-extrabold">Tiến độ học</h1>
      {courses.map((c) => {
        const d = datOf.get(c.id);
        return (
          <section key={c.id} className="mt-6 rounded-lg border border-asphalt/20 bg-white p-4" aria-label={`Hạng ${c.registration.course.licenseClassCode}`}>
            <h2 className="text-lg font-bold">Hạng {c.registration.course.licenseClassCode}, {gearbox[c.registration.course.transmission].toLowerCase()}</h2>
            <div className="mt-3 space-y-3">
              <Bar label="Lý thuyết" value={percent(c.theory.done, c.theory.total)} text={`${c.theory.done}/${c.theory.total} bài`} />
              <p><span className="font-semibold">Thực hành: </span>{c.practice.sessions} buổi có mặt, {chuGio(c.practice.minutes)}</p>
              {d ? (
                <>
                  <Bar label="DAT: quãng đường" value={d.kmPercent ?? 0} text={d.kmPercent === null ? `${d.km} km` : `${d.km} km (${d.kmPercent}%)`} />
                  <Bar label="DAT: thời gian" value={d.hoursPercent ?? 0} text={d.hoursPercent === null ? `${d.hours} giờ` : `${d.hours} giờ (${d.hoursPercent}%)`} />
                </>
              ) : null}
            </div>
          </section>
        );
      })}
      <h2 className="mt-8 text-xl font-bold">Kết quả thi thử</h2>
      {exams.attempts.length ? (
        <ul className="mt-2 space-y-2">
          {exams.attempts.map((a) => (
            <li key={a.id} className="rounded-md border border-asphalt/20 bg-white px-4 py-3">
              <p className="font-semibold">Hạng {a.examConfig.licenseClassCode}, {dateTime(a.startedAt)}</p>
              <p>{scoreText(a)}, {verdict(a)}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2">Bạn chưa thi thử lần nào.</p>
      )}
    </>
  );
}
