"use client";

import dynamic from "next/dynamic";

export type { StudentProgressChartData } from "./progress-charts";

const loadingSkeleton = () => (
  <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">
    <div className="h-72 animate-pulse rounded-xl bg-slate-100" />
    <div className="h-72 animate-pulse rounded-xl bg-slate-100" />
  </div>
);

export const BieuDoTienDoBanThan = dynamic(
  () => import("./progress-charts").then((m) => m.BieuDoTienDoBanThan),
  { ssr: false, loading: loadingSkeleton },
);
