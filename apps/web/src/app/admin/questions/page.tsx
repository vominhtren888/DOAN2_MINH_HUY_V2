import Link from "next/link";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { row, Table } from "../table";
import { FormCauHinh, FormTaoCauHoi, type CauHoiSuaDuoc, FormNhap, HanhDongBoDe, CauHoiHoatDong } from "./question-forms";

type Question = {
  id: number;
  content: string;
  isCritical: boolean;
  isActive: boolean;
  module: { title: string } | null;
  licenseClasses: { licenseClassCode: string }[];
  answers: { id: number; content: string; isCorrect: boolean }[];
} & CauHoiSuaDuoc;
type Page = { total: number; page: number; pageSize: number; items: Question[] };
type Module = { id: number; title: string };
type Config = {
  id: number;
  licenseClassCode: string;
  effectiveFrom: string;
  questionCount: number;
  criticalCount: number;
  durationMinutes: number;
  passScore: number;
  papers: { id: number; number: number; isActive: boolean }[];
};

const chip = "rounded-full border border-sign px-3 py-1 text-sm aria-[current=page]:bg-sign aria-[current=page]:text-white";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ licenseClassCode?: string; critical?: string; q?: string; page?: string }>;
}) {
  taiTruoc("admin/modules", "admin/exam-configs");
  await yeuCauDangNhap("ADMIN");
  const sp = await searchParams;
  const cls = sp.licenseClassCode === "B" || sp.licenseClassCode === "C1" ? sp.licenseClassCode : undefined;
  const critical = sp.critical === "true" ? "true" : undefined;
  const q = sp.q?.trim().slice(0, 200) || undefined;
  const pageNo = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const qs = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries(o).filter((e): e is [string, string] => !!e[1]));
    return p.size ? `?${p}` : "";
  };
  const [{ items, total, pageSize }, modules, configs] = await Promise.all([
    layDuLieuXacThuc<Page>(`admin/questions${qs({ licenseClassCode: cls, critical, q, page: String(pageNo) })}`),
    layDuLieuXacThuc<Module[]>("admin/modules"),
    layDuLieuXacThuc<Config[]>("admin/exam-configs"),
  ]);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const link = (o: Record<string, string | undefined>) => `/admin/questions${qs({ licenseClassCode: cls, critical, q, ...o })}`;
  return (
    <>
      <h1 className="text-2xl font-extrabold">Ngân hàng câu hỏi</h1>

      <section className="mt-6">
        <h2 className="text-xl font-bold">Cấu hình đề thi thử</h2>
        <p className="mt-1">Cấu hình đã có bộ đề hoặc bài thi thì không sửa, chỉ thêm cấu hình mới với ngày hiệu lực mới.</p>
        <FormCauHinh />
        {configs.length ? (
          <Table head={["Hạng", "Hiệu lực từ", "Số câu", "Điểm liệt", "Thời gian", "Đạt từ", "Bộ đề cố định"]}>
            {configs.map((c) => (
              <tr key={c.id} className={row}>
                <td className="p-2">{c.licenseClassCode}</td>
                <td className="p-2">{c.effectiveFrom.slice(0, 10)}</td>
                <td className="p-2">{c.questionCount}</td>
                <td className="p-2">{c.criticalCount}</td>
                <td className="p-2">{c.durationMinutes} phút</td>
                <td className="p-2">{c.passScore}</td>
                <td className="p-2"><HanhDongBoDe configId={c.id} papers={c.papers} /></td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="mt-4">Chưa có cấu hình nào: học viên chưa thi thử được.</p>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">Câu hỏi ({total})</h2>
        <FormTaoCauHoi modules={modules} />
        <FormNhap />
        <form method="get" className="mt-4 flex max-w-md gap-2">
          <input name="q" defaultValue={q} placeholder="Tìm trong nội dung câu hỏi" aria-label="Tìm câu hỏi" className="w-full rounded-md border border-asphalt/30 px-3 py-2" />
          {cls ? <input type="hidden" name="licenseClassCode" value={cls} /> : null}
          {critical ? <input type="hidden" name="critical" value="true" /> : null}
          <button className="rounded-md bg-sign px-4 py-2 font-semibold text-white">Tìm</button>
        </form>
        <nav aria-label="Lọc" className="mt-3 flex flex-wrap gap-2">
          <Link href={link({ licenseClassCode: undefined, critical: undefined })} className={chip} aria-current={!cls && !critical ? "page" : undefined}>Tất cả</Link>
          {["B", "C1"].map((c) => (
            <Link key={c} href={link({ licenseClassCode: c })} className={chip} aria-current={cls === c ? "page" : undefined}>Hạng {c}</Link>
          ))}
          <Link href={link({ critical: "true" })} className={chip} aria-current={critical ? "page" : undefined}>Điểm liệt</Link>
        </nav>
        {items.length ? (
          <Table head={["Câu hỏi", "Đáp án đúng", "Chương", "Hạng", "Trạng thái", "Thao tác"]}>
            {items.map((x) => (
              <tr key={x.id} className={row}>
                <td className="max-w-md p-2">{x.isCritical ? <strong className="text-stop">[Điểm liệt] </strong> : null}{x.content}</td>
                <td className="p-2">{x.answers.find((a) => a.isCorrect)?.content}</td>
                <td className="p-2">{x.module?.title ?? "—"}</td>
                <td className="p-2">{x.licenseClasses.map((l) => l.licenseClassCode).join(", ")}</td>
                <td className="p-2">{x.isActive ? "Đang dùng" : "Ngừng dùng"}</td>
                <td className="p-2"><CauHoiHoatDong id={x.id} isActive={x.isActive} /><FormTaoCauHoi modules={modules} question={x} /></td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="mt-6">Không có câu hỏi phù hợp.</p>
        )}
        <p className="mt-4">Trang {pageNo}/{pages}</p>
        <div className="mt-2 flex gap-4">
          {pageNo > 1 && <Link href={link({ page: String(pageNo - 1) })} className="underline">Trang trước</Link>}
          {pageNo < pages && <Link href={link({ page: String(pageNo + 1) })} className="underline">Trang sau</Link>}
        </div>
        <p className="mt-4 text-sm">Câu đã nằm trong bài thi của học viên thì không xóa được đáp án: hãy ngừng dùng và tạo câu mới.</p>
      </section>
    </>
  );
}
