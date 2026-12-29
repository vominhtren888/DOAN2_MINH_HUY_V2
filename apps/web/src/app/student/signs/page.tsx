import { NHOM_BIEN_BAO } from "@/lib/bien-bao";

export default function BienBao() {
  return (
    <>
      <h1 className="text-2xl font-extrabold">Biển báo</h1>
      {NHOM_BIEN_BAO.map((g) => (
        <details key={g.title} className="mt-4 max-w-2xl rounded-md border border-asphalt/20 bg-white p-3">
          <summary className="cursor-pointer font-bold">{g.title} ({g.signs.length})</summary>
          <ul className="mt-2 space-y-3">
            {g.signs.map((b, i) => (
              <li key={`${b.code}-${i}`} className="flex gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- ảnh tĩnh nhỏ trong public/bien-bao */}
                <img src={`/bien-bao/${encodeURIComponent(b.img)}`} alt={`Biển ${b.code}`} width={72} height={72} decoding="async" loading="lazy" className="h-auto w-[72px] shrink-0 self-start" />
                <div>
                  <p className="font-semibold">{b.code}. {b.name}</p>
                  <p className="text-sm">{b.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </>
  );
}
