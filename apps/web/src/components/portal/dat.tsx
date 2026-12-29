import { Car, Flag } from "lucide-react";
import { gearbox } from "@/lib/format";
import {
  bucketName,
  type DatEnrollment,
  type DatProgress,
  type DatSessionRow,
  type DatSource,
  type DatVerification,
  hours,
  km,
  nightName,
  sourceName,
  verificationName,
} from "@/lib/dat";
import { slot } from "@/lib/practice";

// Màu cố định: xanh lá = đã xác minh (tính tiến độ), xám = chưa xác minh, vàng = nhập tay
const sourceStyle: Record<DatSource, string> = {
  API: "border-sign text-sign",
  FILE: "border-sign text-sign",
  MANUAL: "border-marking bg-marking/25 text-asphalt",
};
const verificationStyle: Record<DatVerification, string> = {
  VERIFIED: "border-go bg-go text-white",
  UNVERIFIED: "border-asphalt/40 text-asphalt",
  REJECTED: "border-stop text-stop line-through",
};
const badge = "inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold";

export function NhanNguon({ source, teacherId }: { source: DatSource; teacherId?: number | null }) {
  const label = source === "MANUAL" && teacherId != null ? "Giáo viên nhập tay" : sourceName[source];
  return <span className={`${badge} ${sourceStyle[source]}`}>{label}</span>;
}

export function NhanXacMinh({ verification }: { verification: DatVerification }) {
  return <span className={`${badge} ${verificationStyle[verification]}`}>{verificationName[verification]}</span>;
}

export const tenGoi = (e: DatEnrollment) =>
  `Hạng ${e.registration.course.licenseClassCode}, ${gearbox[e.registration.course.transmission].toLowerCase()}`;

const segments = (dat: DatProgress, field: "distanceMeters" | "durationSeconds" | "nightSeconds") => {
  const t = dat.totals;
  return [
    { label: "Đã xác minh (đồng bộ/file)", value: t.syncedVerified[field], className: "bg-go" },
    { label: "Nhập tay, đã xác minh", value: t.manualVerified[field], className: "bg-marking" },
    { label: "Chưa xác minh", value: t.syncedUnverified[field] + t.manualUnverified[field], className: "bg-asphalt/30" },
  ];
};

// Ba đoạn màu cạnh nhau kèm đường chạy, icon chiếc xe di chuyển theo % tiến độ hướng về cờ đích
function Bar({
  label,
  done,
  goal,
  goalValue,
  percent,
  parts,
  night = false,
}: {
  label: string;
  done: string;
  goal: string;
  goalValue: number;
  percent: number;
  parts: { label: string; value: number; className: string }[];
  night?: boolean;
}) {
  // Mỗi đoạn chỉ lấp phần còn lại của 100%
  const widths = parts.reduce<number[]>(
    (acc, p) => [...acc, Math.min(100 - acc.reduce((a, b) => a + b, 0), (p.value * 100) / goalValue)],
    [],
  );
  const clampedPct = Math.min(100, Math.max(0, percent));
  return (
    <div>
      <p className="flex flex-wrap justify-between gap-2 font-semibold text-slate-800">
        <span>{label}</span>
        <span>
          {done} / {goal} ({clampedPct}%)
        </span>
      </p>
      <div className="relative mt-4 mb-1 pt-4">
        {/* Icon chiếc xe chạy dọc theo thanh tiến độ về đích */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 z-10 flex -translate-x-1/2 items-center transition-all duration-500"
          style={{ left: `clamp(16px, ${clampedPct}%, calc(100% - 16px))` }}
        >
          <span
            className={`inline-flex size-8 items-center justify-center rounded-full border-2 shadow-sm ${
              clampedPct >= 100
                ? "border-emerald-600 bg-emerald-500 text-white"
                : night
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-sky-600 bg-white text-sky-700"
            }`}
          >
            <Car className="size-4" strokeWidth={2.25} />
          </span>
        </div>

        {/* Cờ đích ở mốc 100% */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 z-0 flex items-center"
        >
          <span
            className={`inline-flex size-7 items-center justify-center rounded-full ${
              clampedPct >= 100 ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"
            }`}
          >
            <Flag className="size-3.5" strokeWidth={2.25} />
          </span>
        </div>

        {/* Thanh đường chạy */}
        <div
          role="progressbar"
          aria-label={`${label}, chỉ tính phần đã xác minh`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clampedPct}
          className="relative mt-2 flex h-4 overflow-hidden rounded-full bg-slate-200/90"
        >
          {/* Vạch kẻ đường mờ */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2 top-1/2 h-0 -translate-y-1/2 border-t-2 border-dashed border-white/60"
          />
          {parts.map((p, i) =>
            widths[i] > 0 ? (
              <div key={p.label} className={`relative z-[1] h-full ${p.className}`} style={{ width: `${widths[i]}%` }} />
            ) : null,
          )}
        </div>
      </div>
    </div>
  );
}

export function TheTienDoDat({ dat }: { dat: DatProgress }) {
  const req = dat.requirement;
  if (!req) return <p className="mt-2">Chưa có mốc DAT cho gói học này.</p>;
  const c = dat.counted;
  const manual = dat.totals.manualVerified.sessions + dat.totals.manualUnverified.sessions;
  return (
    <div className="mt-3 space-y-4">
      <Bar
        label="Quãng đường"
        done={km(c.km * 1000)}
        goal={`${req.minKm} km`}
        goalValue={req.minKm * 1000}
        percent={c.kmPercent ?? 0}
        parts={segments(dat, "distanceMeters")}
      />
      <Bar
        label="Giờ lái đường trường"
        done={hours(c.hours * 3600)}
        goal={`${req.minHours} giờ`}
        goalValue={req.minHours * 3600}
        percent={c.hoursPercent ?? 0}
        parts={segments(dat, "durationSeconds")}
      />
      {req.requiresNight ? (() => {
        const minNight = c.minNightHours && c.minNightHours > 0 ? c.minNightHours : 2;
        const nightHours = c.nightHours ?? 0;
        const nightPct = Math.min(100, Math.round((nightHours * 100) / minNight));
        return (
          <Bar
            label="Giờ chạy ban đêm"
            done={hours(nightHours * 3600)}
            goal={`${minNight} giờ`}
            goalValue={minNight * 3600}
            percent={nightPct}
            parts={segments(dat, "nightSeconds")}
            night
          />
        );
      })() : null}
      {c.night ? (
        <p className={`text-sm font-semibold ${c.night === "DONE" ? "text-go" : c.night === "MISSING" ? "text-stop" : "text-slate-600"}`}>
          Trạng thái chạy ban đêm: {nightName[c.night]}
        </p>
      ) : null}
      <ul className="flex flex-wrap gap-4 text-sm" aria-label="Chú thích màu">
        <li><span className="mr-1 inline-block size-3 rounded-full bg-go" />Đồng bộ/file đã xác minh (tính vào tiến độ)</li>
        <li><span className="mr-1 inline-block size-3 rounded-full bg-marking" />Nhập tay đã xác minh (tính vào tiến độ)</li>
        <li><span className="mr-1 inline-block size-3 rounded-full bg-asphalt/30" />Chưa xác minh (chưa tính)</li>
      </ul>
      {manual ? (
        <p className="rounded-md border border-marking bg-marking/15 p-3 text-sm">
          Có {manual} phiên nhập tay ({dat.totals.manualVerified.sessions} phiên đã xác minh được cộng vào tiến độ DAT).
        </p>
      ) : null}
      <p className="text-sm">
        {c.done ? <strong className="text-go">Đã đủ mốc tối thiểu. </strong> : null}
        Mốc tối thiểu theo hạng và loại số (Thông tư 17/2026/TT-BXD).
      </p>
    </div>
  );
}

export function BangTheoNhom({ dat }: { dat: DatProgress }) {
  return (
    <table className="mt-3 w-full text-left text-sm">
      <thead>
        <tr className="border-b-2 border-navy">
          {["Nhóm số liệu", "Phiên", "Quãng đường", "Thời gian"].map((h) => (
            <th key={h} scope="col" className="p-2">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {(Object.keys(bucketName) as (keyof typeof bucketName)[]).map((key) => {
          const b = dat.totals[key];
          return (
            <tr key={key} className="border-b border-asphalt/20">
              <th scope="row" className="p-2 font-normal">{bucketName[key]}</th>
              <td className="p-2">{b.sessions}</td>
              <td className="p-2">{km(b.distanceMeters)}</td>
              <td className="p-2">{hours(b.durationSeconds)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function DanhSachPhienDat({ sessions }: { sessions: DatSessionRow[] }) {
  if (!sessions.length) return <p className="mt-3">Chưa có phiên DAT nào.</p>;
  return (
    <ul className="mt-3 space-y-3">
      {sessions.map((s) => (
        <li
          key={s.id}
          className={`rounded-md border p-4 ${s.source === "MANUAL" ? "border-marking bg-marking/10" : "border-asphalt/20"}`}
        >
          <p className="font-semibold">{slot(s.startedAt, s.endedAt)}</p>
          <p className="mt-1 flex flex-wrap gap-2">
            <NhanNguon source={s.source} teacherId={s.teacherId} />
            <NhanXacMinh verification={s.verification} />
          </p>
          <p className="mt-1">
            {km(s.distanceMeters)}, {hours(s.durationSeconds)}
            {s.nightSeconds ? `, ban đêm ${hours(s.nightSeconds)}` : ""}
            {s.vehicle ? `, xe ${s.vehicle.plate}` : ""}
          </p>
        </li>
      ))}
    </ul>
  );
}

const nightShort = { DONE: "Có", MISSING: "Chưa có", NO_DATA: "Chưa có dữ liệu" } as const;

// Bảng tiến độ cho giáo viên (học viên phụ trách) và Admin (toàn trung tâm)
export function BangTienDoDat({
  rows,
  onSelectDetail,
}: {
  rows: DatEnrollment[];
  onSelectDetail?: (enrollmentId: number) => void;
}) {
  if (!rows.length) return <p className="mt-6">Chưa có học viên nào.</p>;
  const headers = [
    "Học viên",
    "Gói học",
    "Km đã xác minh",
    "Giờ đã xác minh",
    "Ban đêm",
    "Chưa xác minh",
    "Nhập tay",
    "Kết quả",
    ...(onSelectDetail ? ["Chi tiết"] : []),
  ];
  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full min-w-[780px] text-left text-sm">
        <thead>
          <tr className="border-b-2 border-navy">
            {headers.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap p-2">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const { counted: c, requirement: req, totals: t } = r.dat;
            const manual = t.manualVerified.distanceMeters + t.manualUnverified.distanceMeters;
            return (
              <tr key={r.id} className="border-b border-asphalt/20 align-middle hover:bg-slate-50/70">
                <td className="p-2 font-semibold">
                  {onSelectDetail ? (
                    <button
                      type="button"
                      onClick={() => onSelectDetail(r.id)}
                      className="cursor-pointer text-left text-slate-900 underline-offset-2 hover:text-[#0279b8] hover:underline"
                    >
                      {r.student.user.name}
                    </button>
                  ) : (
                    r.student.user.name
                  )}
                </td>
                <td className="p-2">{tenGoi(r)}</td>
                <td className="whitespace-nowrap p-2 tabular-nums">
                  {km(c.km * 1000)}
                  {req ? ` / ${req.minKm} (${c.kmPercent}%)` : ""}
                </td>
                <td className="whitespace-nowrap p-2 tabular-nums">
                  {hours(c.hours * 3600)}
                  {req ? ` / ${req.minHours} (${c.hoursPercent}%)` : ""}
                </td>
                <td className={`whitespace-nowrap p-2 ${c.night === "DONE" ? "text-go" : c.night === "MISSING" ? "text-stop" : ""}`}>
                  {c.night ? nightShort[c.night] : "Không yêu cầu"}
                </td>
                <td className="whitespace-nowrap p-2 tabular-nums">
                  {t.syncedUnverified.sessions + t.manualUnverified.sessions
                    ? `${t.syncedUnverified.sessions + t.manualUnverified.sessions} phiên, ${km(t.syncedUnverified.distanceMeters + t.manualUnverified.distanceMeters)}`
                    : "-"}
                </td>
                <td className="whitespace-nowrap p-2 tabular-nums">
                  {manual ? <span className={`${badge} ${sourceStyle.MANUAL}`}>{km(manual)}</span> : "-"}
                </td>
                <td className={`whitespace-nowrap p-2 font-semibold ${c.done ? "text-go" : ""}`}>{c.done ? "Đủ mốc" : "Chưa đủ"}</td>
                {onSelectDetail ? (
                  <td className="whitespace-nowrap p-2">
                    <button
                      type="button"
                      onClick={() => onSelectDetail(r.id)}
                      className="cursor-pointer rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-bold text-[#0279b8] hover:bg-sky-100"
                    >
                      Xem chi tiết
                    </button>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
