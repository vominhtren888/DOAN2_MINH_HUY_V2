import Link from "next/link";
import { CotTheoThang, type Series } from "@/components/portal/charts-lazy";
import { type DatEnrollment, type DatSource, sourceName, type DatVerification, verificationName } from "@/lib/dat";
import { type FeeSummary, vnd } from "@/lib/payments";
import {
  type BaoCaoQuanTri,
  type DongBieuDo,
  type Count,
  soThangTu,
  pivot,
  tenTrangThaiDangKy,
  tenTrangThaiHocTap,
} from "@/lib/reports";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { NutTaiFile } from "@/components/portal/tai-file";

const C = { sign: "var(--color-sign)", go: "var(--color-go)", stop: "var(--color-stop)", marking: "var(--color-marking)", grey: "#9aa3ad" };
const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

// Bảng số liệu đi kèm biểu đồ: người dùng trình đọc màn hình đọc bảng này
function DataTable({ rows, series, money = false }: { rows: DongBieuDo[]; series: Series[]; money?: boolean }) {
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm font-semibold text-sign">Bảng số liệu</summary>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full text-left text-sm">
          <thead>
            <tr className="border-b-2 border-navy">
              <th scope="col" className="p-1">Tháng</th>
              {series.map((s) => (
                <th key={s.key} scope="col" className="p-1">{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month} className="border-b border-asphalt/20">
                <th scope="row" className="p-1 font-normal">{r.month}</th>
                {series.map((s) => (
                  <td key={s.key} className="p-1">{money ? vnd(Number(r[s.key])) : number.format(Number(r[s.key]))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Chart({ title, rows, series, unit, money, stacked, allowDecimals }: { title: string; rows: DongBieuDo[]; series: Series[]; unit?: string; money?: boolean; stacked?: boolean; allowDecimals?: boolean }) {
  return (
    <div className="mt-4 rounded-md border border-asphalt/20 p-4">
      <h3 className="font-bold">{title}</h3>
      <CotTheoThang data={rows} series={series} unit={unit} stacked={stacked} allowDecimals={allowDecimals} />
      <DataTable rows={rows} series={series} money={money} />
    </div>
  );
}

function Counts({ title, rows, names }: { title: string; rows: Count[]; names: Record<string, string> }) {
  return (
    <div className="mt-4 rounded-md border border-asphalt/20 p-4">
      <h3 className="font-bold">{title}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {rows.map((r) => (
          <div key={r.key}>
            <dt className="text-sm">{names[r.key] ?? r.key}</dt>
            <dd className="text-lg font-bold">{r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const MONTHS = [6, 12, 24];

type CohortReportRow = {
  key: string;
  label: string;
  startDate: string;
  isTest: boolean;
  students: number;
  tuitionTotal: number;
  collected: number;
  debt: number;
  paidCount: number;
  datDoneCount: number;
};

const fmtDateShort = (iso: string) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

export default async function TrangBaoCaoQuanTri({
  searchParams,
}: {
  searchParams: Promise<{ months?: string; khoa?: string; month?: string }>;
}) {
  const sp = await searchParams;
  const asked = Number(sp.months);
  const months = MONTHS.includes(asked) ? asked : 12;
  taiTruoc(`reports/admin?months=${months}`, "admin/payments/debts", "dat/progress");
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();
  const [r, debts, datRows, regsRes, intakesRes, classesRes, enrsRes] = await Promise.all([
    layDuLieuXacThuc<BaoCaoQuanTri>(`reports/admin?months=${months}`),
    layDuLieuXacThuc<FeeSummary[]>("admin/payments/debts"),
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    sb.from("registrations").select("id,intakeId"),
    sb.from("intakes").select("id,licenseClassCode,startDate,status"),
    sb.from("classes").select("id,code,name,intakeId"),
    sb.from("enrollments").select("id,registrationId"),
  ]);

  const enrToReg = new Map((enrsRes.data ?? []).map((e) => [e.id, e.registrationId]));

  const regIntake = new Map((regsRes.data ?? []).map((x) => [x.id, x.intakeId]));
  const intakeById = new Map((intakesRes.data ?? []).map((i) => [i.id, i]));
  const classesByIntake = new Map<number, { name: string; code: string }[]>();
  for (const c of classesRes.data ?? []) {
    if (c.intakeId == null) continue;
    const arr = classesByIntake.get(c.intakeId) ?? [];
    arr.push(c);
    classesByIntake.set(c.intakeId, arr);
  }

  const cohortMetaOfReg = (regId: number | null | undefined, fallbackClass?: string) => {
    const intakeId = regId != null ? regIntake.get(regId) : null;
    if (intakeId == null) {
      return { key: "chua-xep-khoa", label: "Chưa xếp khóa", startDate: "", isTest: false };
    }
    const intake = intakeById.get(intakeId);
    const linked = classesByIntake.get(intakeId) ?? [];
    const khoaMatch = linked.map((c) => c.name.match(/^(Khóa\s+\d+)/i)?.[1]).find(Boolean);
    const startDate = intake?.startDate ?? "";
    if (khoaMatch) {
      return {
        key: `khoa-${khoaMatch.replace(/\D+/g, "")}`,
        label: khoaMatch,
        startDate,
        isTest: false,
      };
    }
    const firstClass = linked[0];
    const isTest = Boolean(firstClass?.code.startsWith("TEST-") || firstClass?.name.includes("[TEST]"));
    return {
      key: `intake-${intakeId}`,
      label: firstClass?.name ?? `Hạng ${intake?.licenseClassCode ?? fallbackClass ?? ""} (${fmtDateShort(startDate)})`,
      startDate,
      isTest,
    };
  };

  const cohortMap = new Map<string, CohortReportRow>();
  for (const d of debts) {
    const meta = cohortMetaOfReg(d.id, d.course.licenseClassCode);
    const cur = cohortMap.get(meta.key) ?? {
      key: meta.key,
      label: meta.label,
      startDate: meta.startDate,
      isTest: meta.isTest,
      students: 0,
      tuitionTotal: 0,
      collected: 0,
      debt: 0,
      paidCount: 0,
      datDoneCount: 0,
    };
    cur.students += 1;
    cur.tuitionTotal += d.total;
    cur.collected += d.paid;
    cur.debt += d.debt;
    if (d.debt === 0) cur.paidCount += 1;
    if (meta.startDate && (!cur.startDate || meta.startDate > cur.startDate)) cur.startDate = meta.startDate;
    cohortMap.set(meta.key, cur);
  }

  for (const de of datRows) {
    if (!de.dat.counted.done) continue;
    const meta = cohortMetaOfReg(enrToReg.get(de.id), de.registration.course.licenseClassCode);
    const cur = cohortMap.get(meta.key);
    if (cur) cur.datDoneCount += 1;
  }

  const allCohorts = [...cohortMap.values()].sort((a, b) => {
    if (a.isTest !== b.isTest) return a.isTest ? 1 : -1;
    if (a.key === "chua-xep-khoa") return 1;
    if (b.key === "chua-xep-khoa") return -1;
    return b.startDate.localeCompare(a.startDate) || a.label.localeCompare(b.label, "vi");
  });

  const selectedKhoa = sp.khoa && allCohorts.some((c) => c.key === sp.khoa) ? sp.khoa : "";
  const visibleCohorts = selectedKhoa ? allCohorts.filter((c) => c.key === selectedKhoa) : allCohorts;
  const cohortTotals = visibleCohorts.reduce(
    (acc, c) => ({
      students: acc.students + c.students,
      tuitionTotal: acc.tuitionTotal + c.tuitionTotal,
      collected: acc.collected + c.collected,
      debt: acc.debt + c.debt,
      paidCount: acc.paidCount + c.paidCount,
      datDoneCount: acc.datDoneCount + c.datDoneCount,
    }),
    { students: 0, tuitionTotal: 0, collected: 0, debt: 0, paidCount: 0, datDoneCount: 0 },
  );
  const collectionPct =
    cohortTotals.tuitionTotal > 0
      ? Math.round((cohortTotals.collected / cohortTotals.tuitionTotal) * 100)
      : 0;

  const cohortChartRows: DongBieuDo[] = allCohorts.map((c) => ({
    month: c.label,
    collected: c.collected,
    debt: c.debt,
  }));

  const m = soThangTu(r.from);
  const one = (label: string, color: string): Series[] => [{ key: "value", label, color }];
  const consultations = pivot(r.admissions.consultations, m, ["value"]);
  const admissionsRegRows = pivot(r.admissions.registrations, m, ["value"]);
  const admissions = admissionsRegRows.map((row, i) => ({
    ...row,
    consultations: consultations[i].value,
  }));
  const exams: Series[] = [
    { key: "PASSED", label: "Đạt", color: C.go },
    { key: "FAILED", label: "Chưa đạt", color: C.stop },
  ];
  const practice: Series[] = [
    { key: "PRESENT", label: "Có mặt", color: C.go },
    { key: "EXCUSED", label: "Vắng có phép", color: C.marking },
    { key: "ABSENT", label: "Vắng", color: C.stop },
  ];
  const dat: Series[] = [
    { key: "VERIFIED", label: "Đã xác minh", color: C.go },
    { key: "UNVERIFIED", label: "Chưa xác minh", color: C.grey },
    { key: "MANUAL", label: "Nhập tay (không chính thức)", color: C.marking },
  ];
  const revenue: Series[] = [
    { key: "PAYOS", label: "PayOS", color: C.sign },
    { key: "CASH", label: "Tiền mặt", color: C.go },
  ];
  const revenueRows = pivot(r.revenue, m, ["PAYOS", "CASH"]);
  const totalRevenue = revenueRows.reduce((sum, row) => sum + Number(row.PAYOS) + Number(row.CASH), 0);

  const monthlySummary = revenueRows.map((row, i) => {
    const payos = Number(row.PAYOS);
    const cash = Number(row.CASH);
    return {
      month: row.month,
      registrations: Number(admissionsRegRows[i]?.value ?? 0),
      payos,
      cash,
      total: payos + cash,
    };
  });
  const selectedMonth = sp.month && monthlySummary.some((x) => x.month === sp.month) ? sp.month : "";
  const visibleMonthly = selectedMonth ? monthlySummary.filter((x) => x.month === selectedMonth) : monthlySummary;
  const monthlyTotals = visibleMonthly.reduce(
    (acc, x) => ({
      registrations: acc.registrations + x.registrations,
      payos: acc.payos + x.payos,
      cash: acc.cash + x.cash,
      total: acc.total + x.total,
    }),
    { registrations: 0, payos: 0, cash: 0, total: 0 },
  );

  const reportHref = (next: { months?: number; khoa?: string; month?: string }) => {
    const qs = new URLSearchParams();
    qs.set("months", String(next.months ?? months));
    const k = next.khoa !== undefined ? next.khoa : selectedKhoa;
    const mo = next.month !== undefined ? next.month : selectedMonth;
    if (k) qs.set("khoa", k);
    if (mo) qs.set("month", mo);
    return `/admin/reports?${qs}`;
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Báo cáo</h1>
        <div className="flex flex-wrap gap-2">
          <NutTaiFile
            href="/api/export/excel?kind=students"
            className="inline-flex min-h-10 items-center rounded-md border border-go bg-go/10 px-4 py-2 text-sm font-semibold text-go hover:bg-go/20"
          >
            Xuất Excel học viên
          </NutTaiFile>
          <NutTaiFile
            href="/api/export/excel?kind=dat"
            className="inline-flex min-h-10 items-center rounded-md border border-sign bg-sign/10 px-4 py-2 text-sm font-semibold text-sign hover:bg-sign/20"
          >
            Xuất Excel tiến độ DAT
          </NutTaiFile>
        </div>
      </div>
      <nav aria-label="Khoảng thời gian" className="mt-4 flex flex-wrap gap-2">
        {MONTHS.map((n) => (
          <Link
            key={n}
            href={reportHref({ months: n })}
            aria-current={n === months ? "page" : undefined}
            className={`rounded-md border px-4 py-2 font-semibold ${n === months ? "border-navy bg-navy text-white" : "border-asphalt/30"}`}
          >
            {n} tháng
          </Link>
        ))}
      </nav>
      <p className="mt-2 text-sm">Số liệu gom theo tháng và theo khóa, giờ Việt Nam. Báo cáo nội bộ, không phải báo cáo chính thức gửi cơ quan quản lý.</p>

      {/* Báo cáo theo Khóa học / Khóa thi */}
      <section className="mt-8 space-y-4" aria-labelledby="r-cohorts">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="r-cohorts" className="text-xl font-bold">Báo cáo theo Khóa học / Khóa thi</h2>
          <span className="text-sm text-slate-600">
            {selectedKhoa ? visibleCohorts[0]?.label : `${allCohorts.length} khóa`}
          </span>
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Lọc theo khóa">
          <Link
            href={reportHref({ khoa: "" })}
            className={`rounded-full border px-3 py-1 text-sm font-semibold ${
              !selectedKhoa ? "border-navy bg-navy text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Tất cả khóa
          </Link>
          {allCohorts.map((c) => (
            <Link
              key={c.key}
              href={reportHref({ khoa: c.key })}
              className={`rounded-full border px-3 py-1 text-sm font-semibold ${
                selectedKhoa === c.key
                  ? "border-[#0279b8] bg-[#0279b8] text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {c.label} ({c.students})
            </Link>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Số học viên</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{cohortTotals.students}</p>
            <p className="mt-1 text-xs text-slate-500">
              Đủ HP: {cohortTotals.paidCount} · Đủ DAT: {cohortTotals.datDoneCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tổng học phí cam kết</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{vnd(cohortTotals.tuitionTotal)}</p>
            <p className="mt-1 text-xs text-slate-500">Tỷ lệ đã thu: {collectionPct}%</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Doanh thu thực thu</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-800">{vnd(cohortTotals.collected)}</p>
            <p className="mt-1 text-xs text-emerald-700/80">Đã thanh toán</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Còn phải thu</p>
            <p className="mt-1 text-2xl font-extrabold text-rose-800">{vnd(cohortTotals.debt)}</p>
            <p className="mt-1 text-xs text-rose-700/80">Công nợ còn lại</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b-2 border-navy text-xs uppercase tracking-wide text-slate-600">
                <th scope="col" className="p-2">Khóa</th>
                <th scope="col" className="p-2">Khai giảng</th>
                <th scope="col" className="p-2 text-right">Số HV</th>
                <th scope="col" className="p-2 text-right">Tổng học phí</th>
                <th scope="col" className="p-2 text-right">Thực thu</th>
                <th scope="col" className="p-2 text-right">Còn nợ</th>
                <th scope="col" className="p-2 text-right">Tỷ lệ thu</th>
                <th scope="col" className="p-2 text-right">Đủ HP</th>
                <th scope="col" className="p-2 text-right">Đủ DAT</th>
              </tr>
            </thead>
            <tbody>
              {visibleCohorts.map((c) => {
                const pct = c.tuitionTotal > 0 ? Math.round((c.collected / c.tuitionTotal) * 100) : 0;
                return (
                  <tr key={c.key} className="border-b border-slate-100">
                    <td className="p-2 font-semibold text-slate-900">{c.label}</td>
                    <td className="p-2 text-slate-600">{fmtDateShort(c.startDate)}</td>
                    <td className="p-2 text-right font-semibold tabular-nums">{c.students}</td>
                    <td className="p-2 text-right whitespace-nowrap tabular-nums">{vnd(c.tuitionTotal)}</td>
                    <td className="p-2 text-right whitespace-nowrap font-semibold tabular-nums text-emerald-700">{vnd(c.collected)}</td>
                    <td className={`p-2 text-right whitespace-nowrap font-semibold tabular-nums ${c.debt > 0 ? "text-rose-700" : "text-slate-500"}`}>
                      {vnd(c.debt)}
                    </td>
                    <td className="p-2 text-right tabular-nums">{pct}%</td>
                    <td className="p-2 text-right tabular-nums">{c.paidCount}/{c.students}</td>
                    <td className="p-2 text-right tabular-nums">{c.datDoneCount}/{c.students}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-navy bg-slate-50 font-bold text-slate-900">
                <td className="p-2" colSpan={2}>Tổng cộng</td>
                <td className="p-2 text-right">{cohortTotals.students}</td>
                <td className="p-2 text-right">{vnd(cohortTotals.tuitionTotal)}</td>
                <td className="p-2 text-right text-emerald-700">{vnd(cohortTotals.collected)}</td>
                <td className="p-2 text-right text-rose-700">{vnd(cohortTotals.debt)}</td>
                <td className="p-2 text-right">{collectionPct}%</td>
                <td className="p-2 text-right">{cohortTotals.paidCount}/{cohortTotals.students}</td>
                <td className="p-2 text-right">{cohortTotals.datDoneCount}/{cohortTotals.students}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {cohortChartRows.length ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="font-bold text-slate-900">Biểu đồ Thực thu &amp; Còn nợ theo Khóa</h3>
            <CotTheoThang
              data={cohortChartRows}
              series={[
                { key: "collected", label: "Thực thu", color: C.go },
                { key: "debt", label: "Còn nợ", color: C.stop },
              ]}
            />
          </div>
        ) : null}
      </section>

      {/* Bảng tổng hợp theo Tháng */}
      <section className="mt-8 space-y-3" aria-labelledby="r-monthly-table">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="r-monthly-table" className="text-xl font-bold">Tổng hợp doanh thu &amp; hồ sơ theo Tháng</h2>
          <form method="get" className="flex items-center gap-2 text-sm">
            <input type="hidden" name="months" value={String(months)} />
            {selectedKhoa ? <input type="hidden" name="khoa" value={selectedKhoa} /> : null}
            <label className="font-semibold text-slate-700">
              Xem tháng:
              <select
                name="month"
                defaultValue={selectedMonth}
                className="ml-2 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-normal"
              >
                <option value="">Tất cả ({months} tháng)</option>
                {monthlySummary.map((x) => (
                  <option key={x.month} value={x.month}>{x.month}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="rounded-md bg-navy px-3 py-1 font-semibold text-white">Lọc</button>
          </form>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b-2 border-navy text-xs uppercase tracking-wide text-slate-600">
                <th scope="col" className="p-2">Tháng</th>
                <th scope="col" className="p-2 text-right">Hồ sơ đăng ký</th>
                <th scope="col" className="p-2 text-right">Thu PayOS</th>
                <th scope="col" className="p-2 text-right">Thu tiền mặt</th>
                <th scope="col" className="p-2 text-right">Tổng doanh thu</th>
              </tr>
            </thead>
            <tbody>
              {visibleMonthly.map((row) => (
                <tr key={row.month} className="border-b border-slate-100">
                  <td className="p-2 font-semibold tabular-nums">{row.month}</td>
                  <td className="p-2 text-right tabular-nums">{row.registrations}</td>
                  <td className="p-2 text-right whitespace-nowrap tabular-nums">{vnd(row.payos)}</td>
                  <td className="p-2 text-right whitespace-nowrap tabular-nums">{vnd(row.cash)}</td>
                  <td className="p-2 text-right whitespace-nowrap font-bold tabular-nums text-emerald-700">{vnd(row.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-navy bg-slate-50 font-bold text-slate-900">
                <td className="p-2">Tổng cộng</td>
                <td className="p-2 text-right">{monthlyTotals.registrations}</td>
                <td className="p-2 text-right">{vnd(monthlyTotals.payos)}</td>
                <td className="p-2 text-right">{vnd(monthlyTotals.cash)}</td>
                <td className="p-2 text-right text-emerald-700">{vnd(monthlyTotals.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="r-admissions">
        <h2 id="r-admissions" className="text-xl font-bold">Tuyển sinh</h2>
        <Chart
          title="Đăng ký và yêu cầu tư vấn"
          rows={admissions}
          stacked={false}
          allowDecimals={false}
          series={[
            { key: "value", label: "Hồ sơ đăng ký", color: C.sign },
            { key: "consultations", label: "Yêu cầu tư vấn", color: C.marking },
          ]}
        />
        <Counts title="Hồ sơ theo trạng thái (tất cả thời gian)" rows={r.admissions.byStatus} names={tenTrangThaiDangKy} />
      </section>

      <section className="mt-8" aria-labelledby="r-learning">
        <h2 id="r-learning" className="text-xl font-bold">Học tập</h2>
        <Counts title="Học viên theo trạng thái đào tạo" rows={r.learning.enrollments} names={tenTrangThaiHocTap} />
        <Chart title="Bài lý thuyết học viên bấm hoàn thành" rows={pivot(r.learning.lessons, m, ["value"])} series={one("Bài hoàn thành", C.sign)} allowDecimals={false} />
        <Chart title="Bài thi thử đã nộp" rows={pivot(r.learning.exams, m, ["PASSED", "FAILED"])} series={exams} allowDecimals={false} />
      </section>

      <section className="mt-8" aria-labelledby="r-practice">
        <h2 id="r-practice" className="text-xl font-bold">Thực hành</h2>
        <Chart title="Buổi thực hành đã ghi nhận" rows={pivot(r.practice, m, ["PRESENT", "EXCUSED", "ABSENT"])} series={practice} allowDecimals={false} />
      </section>

      <section className="mt-8" aria-labelledby="r-dat">
        <h2 id="r-dat" className="text-xl font-bold">DAT</h2>
        <Chart title="Quãng đường DAT theo nguồn (km)" rows={pivot(r.dat.km, m, ["VERIFIED", "UNVERIFIED", "MANUAL"])} series={dat} unit=" km" />
        <div className="mt-4 rounded-md border border-asphalt/20 p-4">
          <h3 className="font-bold">Số phiên theo nguồn và trạng thái</h3>
          <ul className="mt-2">
            {r.dat.sessions.map((s) => (
              <li key={`${s.source}-${s.verification}`}>
                {sourceName[s.source as DatSource]}, {verificationName[s.verification as DatVerification].toLowerCase()}: {s.value}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="r-revenue">
        <h2 id="r-revenue" className="text-xl font-bold">Doanh thu</h2>
        <p className="mt-2 font-semibold">Tổng đã thu trong {months} tháng: {vnd(totalRevenue)}</p>
        <Chart title="Đã thu theo kênh" rows={revenueRows} series={revenue} money />
      </section>
    </>
  );
}
