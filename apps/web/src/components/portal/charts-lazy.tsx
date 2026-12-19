"use client";

// recharts nặng (~400 KB): chỉ tải sau khi trang hiện; bảng số liệu đi kèm đã có sẵn trong HTML.
import dynamic from "next/dynamic";

export type { Series } from "./charts";

const cho = () => <div className="mt-3 h-64 w-full animate-pulse rounded-md bg-mist" aria-hidden="true" />;

export const CotTheoThang = dynamic(() => import("./charts").then((m) => m.CotTheoThang), { ssr: false, loading: cho });
export const ThanhTienDo = dynamic(() => import("./charts").then((m) => m.ThanhTienDo), { ssr: false, loading: cho });
