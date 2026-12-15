import type { CauLamSai } from "@/lib/groupa";

export type Ket = Omit<CauLamSai, "wrongCount"> & { wrongCount?: number };

export function KetQuaCauHoi({ rows }: { rows: Ket[] }) {
  return (
    <ol className="mt-4 max-w-2xl space-y-4">
      {rows.map((r) => (
        <li key={r.id} className="rounded-md border border-asphalt/20 bg-white p-4">
          {r.wrongCount ? <p className="text-sm font-semibold text-stop">Làm sai {r.wrongCount} lượt{r.isCritical ? ", câu điểm liệt" : ""}</p> : r.isCritical ? <p className="text-sm font-semibold text-stop">Câu điểm liệt</p> : null}
          <p className="mt-1 whitespace-pre-line font-semibold">{r.content}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- ảnh do Admin nhập, chưa khai báo trong next.config */}
          {r.imageUrl ? <img src={r.imageUrl} alt="Hình minh họa câu hỏi" className="mt-2 max-h-60" /> : null}
          <ul className="mt-2 space-y-1">
            {r.answers.map((a) => (
              <li key={a.id} className={`rounded-md px-3 py-2 ${a.isCorrect ? "bg-go/15 font-semibold" : "bg-mist"}`}>
                {a.content}{a.isCorrect ? " (đáp án đúng)" : ""}
              </li>
            ))}
          </ul>
          {r.explanation ? <p className="mt-2 whitespace-pre-line text-sm">{r.explanation}</p> : null}
        </li>
      ))}
    </ol>
  );
}
