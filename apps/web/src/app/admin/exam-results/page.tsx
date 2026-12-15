import Link from "next/link";
import { dateTime, scoreText, verdict } from "@/lib/exam";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { row, Table } from "../table";

type Result = {
  total: number;
  page: number;
  pageSize: number;
  items: {
    id: number;
    startedAt: string;
    submittedAt: string | null;
    correctCount: number | null;
    failedCritical: boolean | null;
    passed: boolean | null;
    examConfig: { licenseClassCode: string; questionCount: number; passScore: number; durationMinutes: number };
    enrollment: { student: { user: { name: string } } };
  }[];
};

const chip = "rounded-full border border-sign px-3 py-1 text-sm aria-[current=page]:bg-sign aria-[current=page]:text-white";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ licenseClassCode?: string; passed?: string; page?: string }>;
}) {
  await yeuCauDangNhap("ADMIN");
  const sp = await searchParams;
  // Giá trị lạ trên URL thì bỏ qua, không chuyển xuống API
  const cls = sp.licenseClassCode === "B" || sp.licenseClassCode === "C1" ? sp.licenseClassCode : undefined;
  const passed = sp.passed === "true" || sp.passed === "false" ? sp.passed : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const qs = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries(o).filter((e): e is [string, string] => !!e[1]));
    return p.size ? `?${p}` : "";
  };
  const { items, total, pageSize } = await layDuLieuXacThuc<Result>(
    `admin/exam-results${qs({ licenseClassCode: cls, passed, page: String(page) })}`,
  );
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <>
      <h1 className="text-2xl font-extrabold">Kết quả thi thử</h1>
      <nav aria-label="Lọc" className="mt-4 flex flex-wrap gap-2">
        <Link href="/admin/exam-results" className={chip} aria-current={!cls && !passed ? "page" : undefined}>Tất cả</Link>
        {["B", "C1"].map((c) => (
          <Link key={c} href={`/admin/exam-results${qs({ licenseClassCode: c, passed })}`} className={chip} aria-current={cls === c ? "page" : undefined}>Hạng {c}</Link>
        ))}
        {[["true", "Đạt"], ["false", "Không đạt"]].map(([v, l]) => (
          <Link key={v} href={`/admin/exam-results${qs({ licenseClassCode: cls, passed: v })}`} className={chip} aria-current={passed === v ? "page" : undefined}>{l}</Link>
        ))}
      </nav>
      {items.length ? (
        <Table head={["Học viên", "Hạng", "Bắt đầu", "Điểm", "Kết quả", "Chi tiết"]}>
          {items.map((a) => (
            <tr key={a.id} className={row}>
              <td className="p-2 font-semibold">{a.enrollment.student.user.name}</td>
              <td className="p-2">{a.examConfig.licenseClassCode}</td>
              <td className="p-2">{dateTime(a.startedAt)}</td>
              <td className="p-2">{scoreText(a)} (đạt từ {a.examConfig.passScore})</td>
              <td className="p-2">{verdict(a)}</td>
              <td className="p-2"><Link href={`/admin/exam-results/${a.id}`} className="underline">Xem</Link></td>
            </tr>
          ))}
        </Table>
      ) : (
        <p className="mt-8">Chưa có bài thi nào.</p>
      )}
      <p className="mt-4">Trang {page}/{pages}, tổng {total} bài.</p>
      <div className="mt-2 flex gap-4">
        {page > 1 && <Link href={`/admin/exam-results${qs({ licenseClassCode: cls, passed, page: String(page - 1) })}`} className="underline">Trang trước</Link>}
        {page < pages && <Link href={`/admin/exam-results${qs({ licenseClassCode: cls, passed, page: String(page + 1) })}`} className="underline">Trang sau</Link>}
      </div>
    </>
  );
}
