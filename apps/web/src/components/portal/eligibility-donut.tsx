import { CheckCircle2, Clock } from "lucide-react";
import { BangDieuKien } from "@/components/portal/eligibility";
import type { DieuKienDuThi } from "@/lib/groupa";

function VongTronPhanTram({
  percent,
  size = 84,
  strokeWidth = 8,
  color,
  label,
  sublabel,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  label?: string;
  sublabel?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped / 100);

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className="font-extrabold leading-none tabular-nums text-slate-900"
          style={{ fontSize: size >= 120 ? 28 : 16 }}
        >
          {label ?? `${clamped}%`}
        </span>
        {sublabel ? (
          <span className="mt-1 text-[11px] font-semibold text-slate-500">{sublabel}</span>
        ) : null}
      </div>
    </div>
  );
}

export function BieuDoBonDieuKien({ e }: { e: DieuKienDuThi | null }) {
  if (!e) {
    return (
      <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
        Chưa tính được 4 điều kiện dự thi cho học viên này.
      </div>
    );
  }

  const kmOk = e.dat.kmOk ?? e.dat.ok;
  const nightOk = e.dat.nightOk ?? e.dat.ok;
  const saHinhOk = e.saHinh?.ok ?? false;

  const minNight = e.dat.minNightHours ?? 2;
  const nightHours = e.dat.nightHours ?? 0;

  const p1 = Math.min(100, Math.max(0, Math.round(e.theory.percent ?? 0)));
  const p2 = Math.min(100, Math.max(0, Math.round(e.dat.kmPercent ?? (kmOk ? 100 : 0))));
  const p3 = Math.min(
    100,
    Math.max(0, Math.round(e.dat.nightHours !== undefined ? (nightHours / minNight) * 100 : nightOk ? 100 : 0)),
  );
  const p4 = Math.min(100, Math.max(0, Math.round(e.saHinh?.percent ?? (saHinhOk ? 100 : 0))));

  const items = [
    {
      title: "1. Lý thuyết",
      pct: p1,
      ok: e.theory.ok,
      detail: `${e.theory.done}/${e.theory.total} đề đạt`,
    },
    {
      title: "2. Quãng đường DAT",
      pct: p2,
      ok: kmOk,
      detail:
        e.dat.minKm !== undefined && e.dat.km !== undefined
          ? `${e.dat.km}/${e.dat.minKm} km`
          : kmOk
            ? "Đủ 100% km"
            : "Chưa đủ km",
    },
    {
      title: "3. Chạy ban đêm",
      pct: p3,
      ok: nightOk,
      detail: `${nightHours}/${minNight} giờ tối`,
    },
    {
      title: "4. Sa hình",
      pct: p4,
      ok: saHinhOk,
      detail: e.saHinh ? `${e.saHinh.hours}/${e.saHinh.minHours} giờ` : "0/2 giờ",
    },
  ];

  const overallPct = Math.round((p1 + p2 + p3 + p4) / 4);
  const metCount = items.filter((x) => x.ok).length;

  return (
    <div
      className={`rounded-2xl border-2 p-5 shadow-md sm:p-6 ${
        e.allMet
          ? "border-emerald-400 bg-gradient-to-br from-emerald-50/90 via-white to-white"
          : "border-[#0279b8]/50 bg-gradient-to-br from-sky-50/90 via-white to-white"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="bon-dieu-kien" className="text-xl font-extrabold tracking-tight text-slate-900">
            4 Điều kiện dự thi Tốt nghiệp &amp; Sát hạch
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            4 điều kiện bắt buộc để dự thi Tốt nghiệp &amp; Sát hạch
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide ring-1 ${
            e.allMet
              ? "bg-emerald-100 text-emerald-800 ring-emerald-300"
              : "bg-amber-100 text-amber-900 ring-amber-300"
          }`}
        >
          {e.allMet ? (
            <>
              <CheckCircle2 className="size-4" aria-hidden="true" />
              ĐỦ ĐIỀU KIỆN DỰ THI
            </>
          ) : (
            <>
              <Clock className="size-4" aria-hidden="true" />
              CHƯA ĐỦ ĐIỀU KIỆN DỰ THI
            </>
          )}
        </span>
      </div>

      {/* Biểu đồ hình tròn phần trăm tổng hợp + 4 vòng tròn từng điều kiện */}
      <div className="mt-5 grid items-center gap-5 lg:grid-cols-[200px_1fr]">
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <VongTronPhanTram
            percent={overallPct}
            size={144}
            strokeWidth={13}
            color={e.allMet ? "#10b981" : "#0279b8"}
            sublabel={`${metCount}/4 tiêu chí đạt`}
          />
          <p className="mt-2.5 text-center text-xs font-bold uppercase tracking-wide text-slate-600">
            Tổng tiến độ 4 điều kiện
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => {
            const ringColor = item.ok ? "#10b981" : item.pct > 0 ? "#0279b8" : "#cbd5e1";
            return (
              <div
                key={item.title}
                className={`flex flex-col items-center rounded-xl border p-3.5 text-center shadow-xs ${
                  item.ok
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-slate-200/80 bg-white"
                }`}
              >
                <VongTronPhanTram percent={item.pct} size={82} strokeWidth={8} color={ringColor} />
                <p className="mt-2.5 text-sm font-bold text-slate-900">{item.title}</p>
                <p className="mt-0.5 text-xs font-medium text-slate-600 tabular-nums">{item.detail}</p>
                <span
                  className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    item.ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {item.ok ? "Đạt 100%" : "Chưa đạt"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bảng đối chiếu chi tiết 4 điều kiện ngay bên trong khung nổi bật */}
      <div className="mt-5">
        <BangDieuKien e={e} hideBanner />
      </div>
    </div>
  );
}
