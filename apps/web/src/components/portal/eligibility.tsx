import { type DieuKienDuThi, mauDenHan, mucDenHan, soNgayDen, chuDenHan, day } from "@/lib/groupa";

const badge = (ok: boolean) =>
  ok ? (
    <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
      Đạt 100%
    </span>
  ) : (
    <span className="inline-block rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700 ring-1 ring-red-200">
      Chưa đạt
    </span>
  );

// Bảng điều kiện dự thi theo chuẩn 100% cả 3 tiến độ: Lý thuyết (20/20 đề đạt), DAT (100% km + 2h ban đêm), Sa hình (2h)
export function BangDieuKien({ e, hideBanner = false }: { e: DieuKienDuThi | null; hideBanner?: boolean }) {
  if (!e) return <p className="text-sm text-slate-500">Chưa tính được điều kiện dự thi.</p>;

  const kmOk = e.dat.kmOk ?? e.dat.ok;
  const nightOk = e.dat.nightOk ?? e.dat.ok;
  const saHinhOk = e.saHinh?.ok ?? false;

  const rows: { name: string; ok: boolean; detail: string; pct: string }[] = [
    {
      name: "1. Tiến độ Lý thuyết (100% — 20 bộ đề làm ĐẠT)",
      ok: e.theory.ok,
      detail: `${e.theory.done}/${e.theory.total} bộ đề đạt (đề trượt không tính)`,
      pct: `${e.theory.percent}%`,
    },
    {
      name: "2. Tiến độ chạy DAT — Quãng đường (100% km)",
      ok: kmOk,
      detail:
        e.dat.minKm !== undefined && e.dat.km !== undefined
          ? `${e.dat.km}/${e.dat.minKm} km`
          : kmOk
            ? "Đã đủ 100% km"
            : "Chưa đủ km",
      pct: e.dat.kmPercent !== undefined ? `${e.dat.kmPercent}%` : kmOk ? "100%" : "0%",
    },
    {
      name: "3. Tiến độ chạy DAT — Chạy ban đêm (tối thiểu 2 giờ)",
      ok: nightOk,
      detail:
        e.dat.nightHours !== undefined
          ? `${e.dat.nightHours}/${e.dat.minNightHours ?? 2} giờ buổi tối`
          : nightOk
            ? "Đã đủ 2 giờ ban đêm"
            : "Chưa đủ 2 giờ ban đêm",
      pct:
        e.dat.nightHours !== undefined
          ? `${Math.min(100, Math.round((e.dat.nightHours / (e.dat.minNightHours ?? 2)) * 100))}%`
          : nightOk
            ? "100%"
            : "0%",
    },
    {
      name: "4. Tiến độ Sa hình (100% — tối thiểu 2 giờ sân sa hình)",
      ok: saHinhOk,
      detail: e.saHinh ? `${e.saHinh.hours}/${e.saHinh.minHours} giờ tập sân sa hình` : "0/2 giờ",
      pct: e.saHinh?.percent !== undefined ? `${e.saHinh.percent}%` : saHinhOk ? "100%" : "0%",
    },
  ];

  return (
    <div className="space-y-3">
      {!hideBanner ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm font-semibold ${
            e.allMet
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {e.allMet
            ? "KẾT LUẬN: ĐỦ ĐIỀU KIỆN DỰ THI — Đã đạt 100% các tiến độ bắt buộc."
            : "KẾT LUẬN: CHƯA ĐỦ ĐIỀU KIỆN DỰ THI — Cần tiếp tục ôn luyện đến khi đạt 100% các tiến độ bắt buộc."}
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Điều kiện dự thi</caption>
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-2.5">Tiêu chí điều kiện dự thi</th>
              <th scope="col" className="px-4 py-2.5">Tiến độ</th>
              <th scope="col" className="px-4 py-2.5">Trạng thái</th>
              <th scope="col" className="px-4 py-2.5">Chi tiết</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {rows.map((r) => (
              <tr key={r.name} className="hover:bg-slate-50/60">
                <th scope="row" className="px-4 py-3 font-semibold text-slate-900">
                  {r.name}
                </th>
                <td className="px-4 py-3 font-bold text-slate-800">{r.pct}</td>
                <td className="px-4 py-3">{badge(r.ok)}</td>
                <td className="px-4 py-3 text-slate-600">{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Cảnh báo nổi bật khi học viên còn công nợ học phí trước ngày thi
export function BangBaoDenHan({ dueDate, debt }: { dueDate: string; debt: number }) {
  const days = soNgayDen(dueDate);
  const level = mucDenHan(days);
  if (!debt || !level) return null;
  return (
    <p role="alert" className={`rounded-md border-l-8 p-3 font-semibold ${mauDenHan[level]}`}>
      Còn nợ học phí {debt.toLocaleString("vi-VN")}đ (hạn hoàn tất trước {day(dueDate)}: {chuDenHan(days)}).
    </p>
  );
}
