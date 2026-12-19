import Link from "next/link";
import { CotTheoThang, type Series } from "@/components/portal/charts-lazy";
import { type DatSource, sourceName, type DatVerification, verificationName } from "@/lib/dat";
import { vnd } from "@/lib/payments";
import {
  type BaoCaoQuanTri,
  type DongBieuDo,
  type Count,
  soThangTu,
  pivot,
  tenTrangThaiDangKy,
  tenTrangThaiHocTap,
} from "@/lib/reports";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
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

export default async function TrangBaoCaoQuanTri({ searchParams }: { searchParams: Promise<{ months?: string }> }) {
  await yeuCauDangNhap("ADMIN");
  const asked = Number((await searchParams).months);
  const months = MONTHS.includes(asked) ? asked : 12;
  const r = await layDuLieuXacThuc<BaoCaoQuanTri>(`reports/admin?months=${months}`);
  const m = soThangTu(r.from);
  const one = (label: string, color: string): Series[] => [{ key: "value", label, color }];
  const consultations = pivot(r.admissions.consultations, m, ["value"]);
  const admissions = pivot(r.admissions.registrations, m, ["value"]).map((row, i) => ({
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
            href={`/admin/reports?months=${n}`}
            aria-current={n === months ? "page" : undefined}
            className={`rounded-md border px-4 py-2 font-semibold ${n === months ? "border-navy bg-navy text-white" : "border-asphalt/30"}`}
          >
            {n} tháng
          </Link>
        ))}
      </nav>
      <p className="mt-2 text-sm">Số liệu gom theo tháng, giờ Việt Nam. Báo cáo nội bộ, không phải báo cáo chính thức gửi cơ quan quản lý.</p>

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
