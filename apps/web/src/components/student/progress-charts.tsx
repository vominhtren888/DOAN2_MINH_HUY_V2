"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

export type StudentProgressChartData = {
  courseLabel: string;
  theory: { done: number; passed: number; failed?: number; total: number };
  dat: {
    km: number;
    minKm: number;
    kmPercent: number;
    hours: number;
    minHours: number;
    hoursPercent: number;
    night: "DONE" | "MISSING" | "NO_DATA" | null;
    nightHours?: number;
    minNightHours?: number;
    done: boolean;
  } | null;
  saHinh?: {
    hours: number;
    minHours: number;
    percent: number;
    ok: boolean;
  } | null;
  night?: {
    hours: number;
    minHours: number;
    percent: number;
    ok: boolean;
  } | null;
  recentAttempts?: {
    label: string;
    score: number;
    total: number;
    passScore: number;
    passed: boolean;
  }[];
};

const pctOf = (done: number, total: number) =>
  total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

const fmtNum = (v: number) =>
  new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(v);

export function BieuDoTienDoBanThan({
  data,
}: {
  data: StudentProgressChartData;
  compact?: boolean;
}) {
  const { theory, dat } = data;

  // 1. Tiến độ Lý thuyết (chỉ tính đề làm ĐẠT / 20 đề; làm trượt không cộng vào tiến độ)
  const theoryPassed = Math.min(theory.passed, theory.total);
  const theoryFailed = Math.min(
    theory.failed ?? Math.max(0, theory.done - theoryPassed),
    Math.max(0, theory.total - theoryPassed),
  );
  const theoryLeft = Math.max(0, theory.total - theoryPassed - theoryFailed);
  const theoryPct = pctOf(theoryPassed, theory.total);
  const theoryOk = theory.total > 0 && theoryPassed >= theory.total;

  const theorySlices =
    theory.total > 0
      ? [
          { name: "Đạt (tính tiến độ)", value: theoryPassed, color: "#10b981" },
          { name: "Trượt (chưa tính)", value: theoryFailed, color: "#f59e0b" },
          { name: "Chưa làm", value: theoryLeft, color: "#e2e8f0" },
        ].filter((s) => s.value > 0)
      : [{ name: "Chưa có đề", value: 1, color: "#e2e8f0" }];

  // 2. Tiến độ chạy DAT (km)
  const datKm = dat?.km ?? 0;
  const datMinKm = dat?.minKm ?? 0;
  const datKmPct = dat ? Math.min(100, Math.max(0, dat.kmPercent)) : 0;
  const datKmDone = datMinKm > 0 ? Math.min(datKm, datMinKm) : datKm > 0 ? datKm : 0;
  const datKmLeft = datMinKm > 0 ? Math.max(0, Number((datMinKm - datKmDone).toFixed(1))) : 0;
  const datKmOk = datMinKm > 0 && datKm >= datMinKm;
  const datColor = datKmOk ? "#10b981" : "#0284c7";

  const datSlices =
    dat && datMinKm > 0
      ? [
          { name: "Đã chạy", value: datKmDone, color: datColor },
          { name: "Còn thiếu", value: datKmLeft, color: "#e2e8f0" },
        ].filter((s) => s.value > 0)
      : dat && datKm > 0
        ? [{ name: "Đã chạy", value: datKm, color: datColor }]
        : [{ name: "Chưa có dữ liệu", value: 1, color: "#e2e8f0" }];

  // 3. Tiến độ 2 giờ Sa hình
  const saHinhHours = data.saHinh?.hours ?? 0;
  const saHinhMin = data.saHinh?.minHours ?? 2;
  const saHinhPct = data.saHinh?.percent ?? pctOf(saHinhHours, saHinhMin);
  const saHinhDone = Math.min(saHinhHours, saHinhMin);
  const saHinhLeft = Math.max(0, Number((saHinhMin - saHinhDone).toFixed(1)));
  const saHinhOk = data.saHinh?.ok ?? saHinhHours >= saHinhMin;
  const saHinhColor = saHinhOk ? "#10b981" : "#f59e0b";

  const saHinhSlices =
    saHinhHours > 0
      ? [
          { name: "Đã tập sa hình", value: saHinhDone, color: saHinhColor },
          { name: "Còn thiếu", value: saHinhLeft, color: "#e2e8f0" },
        ].filter((s) => s.value > 0)
      : [{ name: "Chưa có dữ liệu", value: 1, color: "#e2e8f0" }];

  // 4. Tiến độ 2 giờ Chạy đêm
  const nightHours = data.night?.hours ?? dat?.nightHours ?? (dat?.night === "DONE" ? 2 : 0);
  const nightMin = data.night?.minHours ?? dat?.minNightHours ?? 2;
  const nightPct = data.night?.percent ?? pctOf(nightHours, nightMin);
  const nightDone = Math.min(nightHours, nightMin);
  const nightLeft = Math.max(0, Number((nightMin - nightDone).toFixed(1)));
  const nightOk = data.night?.ok ?? nightHours >= nightMin;
  const nightColor = nightOk ? "#10b981" : "#6366f1";

  const nightSlices =
    nightHours > 0
      ? [
          { name: "Đã chạy ban đêm", value: nightDone, color: nightColor },
          { name: "Còn thiếu", value: nightLeft, color: "#e2e8f0" },
        ].filter((s) => s.value > 0)
      : [{ name: "Chưa có dữ liệu", value: 1, color: "#e2e8f0" }];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* 1. Donut Lý thuyết */}
      <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-sky-50/60 via-white to-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">1. Tiến độ Lý thuyết</h3>
            <p className="text-xs text-slate-500">Chỉ tính bộ đề làm ĐẠT (trượt không tính)</p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              theoryOk ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"
            }`}
          >
            {theoryOk ? "Đạt 100%" : `${theoryPassed}/${theory.total} đề đạt`}
          </span>
        </div>

        <div className="relative mx-auto mt-2 h-44 w-full max-w-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={theorySlices}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={74}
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
              {theoryPassed}/{theory.total} đề đạt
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
            <span className="text-amber-800/80">Trượt</span>
          </div>
          <div className="rounded-lg bg-slate-100 px-2 py-1.5">
            <span className="block font-extrabold text-slate-700">{theoryLeft}</span>
            <span className="text-slate-600">Chưa làm</span>
          </div>
        </div>
      </div>

      {/* 2. Donut Chạy DAT */}
      <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-emerald-50/60 via-white to-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">2. Tiến độ chạy DAT</h3>
            <p className="text-xs text-slate-500">Quãng đường đường trường đã xác minh</p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              datKmOk ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"
            }`}
          >
            {datKmOk ? "Đạt 100%" : `${datKmPct}% km`}
          </span>
        </div>

        <div className="relative mx-auto mt-2 h-44 w-full max-w-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={datSlices}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={74}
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
          <div className="rounded-lg bg-emerald-50 px-2 py-1.5">
            <span className="block font-extrabold text-emerald-700">{fmtNum(datKm)} km</span>
            <span className="text-emerald-800/80">Đã chạy</span>
          </div>
          <div className="rounded-lg bg-slate-100 px-2 py-1.5">
            <span className="block font-extrabold text-slate-700">{fmtNum(datKmLeft)} km</span>
            <span className="text-slate-600">Còn thiếu</span>
          </div>
          <div className="rounded-lg bg-sky-50 px-2 py-1.5">
            <span className="block font-extrabold text-sky-700">
              {fmtNum(dat?.hours ?? 0)}
              {dat?.minHours ? `/${fmtNum(dat.minHours)}h` : "h"}
            </span>
            <span className="text-sky-800/80">Thời gian</span>
          </div>
        </div>
      </div>

      {/* 3. Donut 2 giờ Sa hình */}
      <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-amber-50/60 via-white to-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">3. Tiến độ 2 giờ Sa hình</h3>
            <p className="text-xs text-slate-500">Thực hành trên sân sa hình (mốc {fmtNum(saHinhMin)} giờ)</p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              saHinhOk ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
            }`}
          >
            {saHinhOk ? "Đạt 100%" : `${fmtNum(saHinhHours)}/${fmtNum(saHinhMin)} giờ`}
          </span>
        </div>

        <div className="relative mx-auto mt-2 h-44 w-full max-w-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={saHinhSlices}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={74}
                startAngle={90}
                endAngle={-270}
                paddingAngle={saHinhSlices.length > 1 ? 2 : 0}
                stroke="none"
              >
                {saHinhSlices.map((s) => (
                  <Cell key={s.name} fill={s.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v, name) => [`${fmtNum(Number(v ?? 0))} giờ`, String(name ?? "")]}
                contentStyle={{ borderRadius: "0.75rem", borderColor: "#e2e8f0", fontSize: "0.75rem" }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-extrabold tracking-tight text-slate-900">{saHinhPct}%</span>
            <span className="text-xs font-medium text-slate-500">
              {fmtNum(saHinhHours)}/{fmtNum(saHinhMin)} giờ
            </span>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-amber-50 px-2 py-1.5">
            <span className="block font-extrabold text-amber-700">{fmtNum(saHinhHours)} giờ</span>
            <span className="text-amber-800/80">Đã tập</span>
          </div>
          <div className="rounded-lg bg-slate-100 px-2 py-1.5">
            <span className="block font-extrabold text-slate-700">{fmtNum(saHinhLeft)} giờ</span>
            <span className="text-slate-600">Còn thiếu</span>
          </div>
          <div className="rounded-lg bg-emerald-50 px-2 py-1.5">
            <span className="block font-extrabold text-emerald-700">{fmtNum(saHinhMin)} giờ</span>
            <span className="text-emerald-800/80">Mốc đạt</span>
          </div>
        </div>
      </div>

      {/* 4. Donut 2 giờ Chạy đêm */}
      <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-indigo-50/60 via-white to-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">4. Tiến độ 2 giờ Chạy đêm</h3>
            <p className="text-xs text-slate-500">Thời gian lái xe buổi tối (mốc {fmtNum(nightMin)} giờ)</p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              nightOk ? "bg-emerald-100 text-emerald-800" : "bg-indigo-100 text-indigo-800"
            }`}
          >
            {nightOk ? "Đạt 100%" : `${fmtNum(nightHours)}/${fmtNum(nightMin)} giờ`}
          </span>
        </div>

        <div className="relative mx-auto mt-2 h-44 w-full max-w-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nightSlices}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={74}
                startAngle={90}
                endAngle={-270}
                paddingAngle={nightSlices.length > 1 ? 2 : 0}
                stroke="none"
              >
                {nightSlices.map((s) => (
                  <Cell key={s.name} fill={s.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v, name) => [`${fmtNum(Number(v ?? 0))} giờ`, String(name ?? "")]}
                contentStyle={{ borderRadius: "0.75rem", borderColor: "#e2e8f0", fontSize: "0.75rem" }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-extrabold tracking-tight text-slate-900">{nightPct}%</span>
            <span className="text-xs font-medium text-slate-500">
              {fmtNum(nightHours)}/{fmtNum(nightMin)} giờ
            </span>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-indigo-50 px-2 py-1.5">
            <span className="block font-extrabold text-indigo-700">{fmtNum(nightHours)} giờ</span>
            <span className="text-indigo-800/80">Đã chạy</span>
          </div>
          <div className="rounded-lg bg-slate-100 px-2 py-1.5">
            <span className="block font-extrabold text-slate-700">{fmtNum(nightLeft)} giờ</span>
            <span className="text-slate-600">Còn thiếu</span>
          </div>
          <div className="rounded-lg bg-emerald-50 px-2 py-1.5">
            <span className="block font-extrabold text-emerald-700">{fmtNum(nightMin)} giờ</span>
            <span className="text-emerald-800/80">Mốc đạt</span>
          </div>
        </div>
      </div>
    </div>
  );
}
