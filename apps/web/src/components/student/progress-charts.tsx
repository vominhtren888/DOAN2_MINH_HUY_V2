"use client";

import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type StudentProgressChartData = {
  courseLabel: string;
  theory: { done: number; passed: number; total: number };
  dat: {
    km: number;
    minKm: number;
    kmPercent: number;
    hours: number;
    minHours: number;
    hoursPercent: number;
    night: "DONE" | "MISSING" | "NO_DATA" | null;
    done: boolean;
  } | null;
  recentAttempts?: {
    label: string;
    score: number;
    total: number;
    passScore: number;
    passed: boolean;
  }[];
};

const nightLabel: Record<"DONE" | "MISSING" | "NO_DATA", string> = {
  DONE: "Đã đủ",
  MISSING: "Chưa đủ",
  NO_DATA: "Chưa có dữ liệu",
};

const pctOf = (done: number, total: number) =>
  total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

const fmtNum = (v: number) =>
  new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(v);

export function BieuDoTienDoBanThan({
  data,
  compact = false,
}: {
  data: StudentProgressChartData;
  compact?: boolean;
}) {
  const { theory, dat, recentAttempts = [] } = data;
  const theoryDone = theory.done;
  const theoryPassed = Math.min(theory.passed, theoryDone);
  const theoryFailed = Math.max(0, theoryDone - theoryPassed);
  const theoryLeft = Math.max(0, theory.total - theoryDone);
  const theoryPct = pctOf(theoryDone, theory.total);

  const theorySlices =
    theory.total > 0
      ? [
          { name: "Đạt", value: theoryPassed, color: "#10b981" },
          { name: "Chưa đạt", value: theoryFailed, color: "#f59e0b" },
          { name: "Chưa làm", value: theoryLeft, color: "#e2e8f0" },
        ].filter((s) => s.value > 0)
      : [{ name: "Chưa có đề", value: 1, color: "#e2e8f0" }];

  const datKm = dat?.km ?? 0;
  const datMinKm = dat?.minKm ?? 0;
  const datKmPct = dat ? Math.min(100, Math.max(0, dat.kmPercent)) : 0;
  const datKmDone = datMinKm > 0 ? Math.min(datKm, datMinKm) : datKm > 0 ? datKm : 0;
  const datKmLeft = datMinKm > 0 ? Math.max(0, Number((datMinKm - datKmDone).toFixed(1))) : 0;
  const datColor = datKmPct >= 100 ? "#10b981" : "#0279b8";

  const datSlices =
    dat && datMinKm > 0
      ? [
          { name: "Đã đạt", value: datKmDone, color: datColor },
          { name: "Còn thiếu", value: datKmLeft, color: "#e2e8f0" },
        ].filter((s) => s.value > 0)
      : dat && datKm > 0
        ? [{ name: "Đã đạt", value: datKm, color: datColor }]
        : [{ name: "Chưa có dữ liệu", value: 1, color: "#e2e8f0" }];

  const compareData = [
    {
      name: "Lý thuyết (bộ đề)",
      percent: theoryPct,
      detail: `${theoryDone}/${theory.total} đề`,
      color: "#0284c7",
    },
    ...(dat
      ? [
          {
            name: "DAT quãng đường",
            percent: datKmPct,
            detail: datMinKm > 0 ? `${fmtNum(datKm)}/${fmtNum(datMinKm)} km` : `${fmtNum(datKm)} km`,
            color: "#10b981",
          },
          {
            name: "DAT thời gian",
            percent: Math.min(100, Math.max(0, dat.hoursPercent)),
            detail:
              dat.minHours > 0
                ? `${fmtNum(dat.hours)}/${fmtNum(dat.minHours)} giờ`
                : `${fmtNum(dat.hours)} giờ`,
            color: "#14b8a6",
          },
        ]
      : []),
  ];

  const maxScore = recentAttempts.reduce((m, a) => Math.max(m, a.total), 0);
  const passScoreRef = recentAttempts[recentAttempts.length - 1]?.passScore ?? 0;

  return (
    <div className="space-y-5">
      {/* 2 vòng tròn Donut Lý thuyết & DAT */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Donut Lý thuyết */}
        <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-sky-50/60 via-white to-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Tiến độ lý thuyết</h3>
              <p className="text-xs text-slate-500">Hoàn thành bộ đề thi thử</p>
            </div>
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-800">
              {theoryDone}/{theory.total} đề
            </span>
          </div>

          <div className="relative mx-auto mt-2 h-48 w-full max-w-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={theorySlices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={78}
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={theorySlices.length > 1 ? 2 : 0}
                  stroke="none"
                >
                  {theorySlices.map((s) => (
                    <Cell key={s.name} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v, name) => [`${Number(v ?? 0)} đề`, String(name ?? "")]}
                  contentStyle={{ borderRadius: "0.75rem", borderColor: "#e2e8f0", fontSize: "0.75rem" }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold tracking-tight text-slate-900">{theoryPct}%</span>
              <span className="text-xs font-medium text-slate-500">
                {theoryDone}/{theory.total} đề
              </span>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-emerald-50 px-2 py-1.5">
              <span className="block font-extrabold text-emerald-700">{theoryPassed}</span>
              <span className="text-emerald-800/80">Đạt</span>
            </div>
            <div className="rounded-lg bg-amber-50 px-2 py-1.5">
              <span className="block font-extrabold text-amber-700">{theoryFailed}</span>
              <span className="text-amber-800/80">Chưa đạt</span>
            </div>
            <div className="rounded-lg bg-slate-100 px-2 py-1.5">
              <span className="block font-extrabold text-slate-700">{theoryLeft}</span>
              <span className="text-slate-600">Còn lại</span>
            </div>
          </div>
        </div>

        {/* Donut DAT */}
        <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-emerald-50/60 via-white to-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Tiến độ DAT</h3>
              <p className="text-xs text-slate-500">Đường trường (phiên đã xác minh)</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                dat?.done
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-sky-100 text-sky-800"
              }`}
            >
              {dat?.done ? "Đủ mốc" : dat ? `${datKmPct}% km` : "Chưa có"}
            </span>
          </div>

          <div className="relative mx-auto mt-2 h-48 w-full max-w-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={datSlices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={78}
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={datSlices.length > 1 ? 2 : 0}
                  stroke="none"
                >
                  {datSlices.map((s) => (
                    <Cell key={s.name} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v, name) => [`${fmtNum(Number(v ?? 0))} km`, String(name ?? "")]}
                  contentStyle={{ borderRadius: "0.75rem", borderColor: "#e2e8f0", fontSize: "0.75rem" }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold tracking-tight text-slate-900">{datKmPct}%</span>
              <span className="text-xs font-medium text-slate-500">
                {fmtNum(datKm)}
                {datMinKm > 0 ? `/${fmtNum(datMinKm)} km` : " km"}
              </span>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-sky-50 px-2 py-1.5">
              <span className="block font-extrabold text-sky-700">
                {fmtNum(datKm)}
                {datMinKm > 0 ? `/${fmtNum(datMinKm)}` : ""}
              </span>
              <span className="text-sky-800/80">km</span>
            </div>
            <div className="rounded-lg bg-teal-50 px-2 py-1.5">
              <span className="block font-extrabold text-teal-700">
                {fmtNum(dat?.hours ?? 0)}
                {dat?.minHours ? `/${fmtNum(dat.minHours)}` : ""}
              </span>
              <span className="text-teal-800/80">giờ ({dat?.hoursPercent ?? 0}%)</span>
            </div>
            <div
              className={`rounded-lg px-2 py-1.5 ${
                dat?.night === "DONE"
                  ? "bg-emerald-50 text-emerald-800"
                  : dat?.night === "MISSING"
                    ? "bg-rose-50 text-rose-800"
                    : "bg-slate-100 text-slate-600"
              }`}
            >
              <span className="block font-extrabold">
                {dat?.night ? nightLabel[dat.night] : "Không YC"}
              </span>
              <span className="opacity-80">Ban đêm</span>
            </div>
          </div>
        </div>
      </div>

      {/* Khi không compact: hiển thị thêm biểu đồ cột ngang so sánh + xu hướng điểm thi thử */}
      {!compact ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Biểu đồ cột ngang so sánh tổng hợp */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-4">
            <h3 className="text-sm font-bold text-slate-900">So sánh tổng hợp tiến độ</h3>
            <p className="text-xs text-slate-500">Mức hoàn thành (%) các hạng mục bắt buộc</p>
            <div className="mt-3 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={compareData} layout="vertical" margin={{ top: 8, right: 20, bottom: 0, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{ fontSize: 12, fill: "#475569" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={126}
                    tick={{ fontSize: 12, fill: "#1e293b", fontWeight: 600 }}
                  />
                  <Tooltip
                    formatter={(v, _name, item) => {
                      const detail = (item?.payload as { detail?: string } | undefined)?.detail ?? "";
                      return [`${Number(v ?? 0)}% (${detail})`, "Hoàn thành"];
                    }}
                    contentStyle={{ borderRadius: "0.75rem", borderColor: "#e2e8f0", fontSize: "0.75rem" }}
                  />
                  <Bar dataKey="percent" radius={[0, 8, 8, 0]} barSize={26}>
                    {compareData.map((row) => (
                      <Cell key={row.name} fill={row.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Biểu đồ điểm thi thử gần nhất */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Điểm thi thử gần nhất</h3>
                <p className="text-xs text-slate-500">
                  {recentAttempts.length
                    ? `${recentAttempts.length} lượt nộp gần nhất (mốc đạt: ${passScoreRef} câu)`
                    : "Chưa có lượt thi thử đã nộp"}
                </p>
              </div>
              {recentAttempts.length ? (
                <div className="flex items-center gap-2 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <span className="size-2.5 rounded-full bg-emerald-500" />
                    Đạt
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-700">
                    <span className="size-2.5 rounded-full bg-rose-500" />
                    Chưa đạt
                  </span>
                </div>
              ) : null}
            </div>

            {recentAttempts.length ? (
              <div className="mt-3 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={recentAttempts} margin={{ top: 12, right: 12, bottom: 0, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis domain={[0, Math.max(maxScore, passScoreRef, 10)]} tick={{ fontSize: 11, fill: "#475569" }} />
                    <Tooltip
                      formatter={(v, _name, item) => {
                        const row = item?.payload as { total?: number; passed?: boolean } | undefined;
                        return [
                          `${Number(v ?? 0)}/${row?.total ?? 0} câu (${row?.passed ? "Đạt" : "Chưa đạt"})`,
                          "Điểm",
                        ];
                      }}
                      contentStyle={{ borderRadius: "0.75rem", borderColor: "#e2e8f0", fontSize: "0.75rem" }}
                    />
                    {passScoreRef > 0 ? (
                      <ReferenceLine
                        y={passScoreRef}
                        stroke="#f59e0b"
                        strokeDasharray="4 4"
                        strokeWidth={2}
                        label={{ value: `Đạt ${passScoreRef}`, position: "insideTopRight", fill: "#b45309", fontSize: 11 }}
                      />
                    ) : null}
                    <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={36}>
                      {recentAttempts.map((a, idx) => (
                        <Cell key={`${a.label}-${idx}`} fill={a.passed ? "#10b981" : "#ef4444"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="mt-4 flex h-44 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center">
                <p className="text-sm font-medium text-slate-600">
                  Làm thử một bộ đề để theo dõi biểu đồ điểm qua từng lần thi.
                </p>
                <Link
                  href="/student/exams"
                  className="mt-3 inline-flex items-center rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                >
                  Vào thi thử ngay
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
