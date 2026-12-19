import Link from "next/link";
import { layDuLieuXacThuc } from "@/lib/session";
import { OTim } from "./o-tim";
import { KetQuaCauHoi, type Ket } from "./ket-qua";

const tab = "rounded-md border px-4 py-2 font-semibold aria-[current=page]:border-navy aria-[current=page]:bg-navy aria-[current=page]:text-white border-asphalt/30";

// Tra cứu câu hỏi và đáp án trong ngân hàng câu hỏi; lọc ở API (STUDENT), hiện tối đa 50 câu
export default async function TraCuuCauHoi({ searchParams }: { searchParams: Promise<{ q?: string; hang?: string; top?: string }> }) {
  const { q = "", hang = "", top } = await searchParams;
  const hangHopLe = hang === "B" || hang === "C1" ? hang : "";
  const qs = new URLSearchParams();
  if (q.trim()) qs.set("q", q.trim().slice(0, 100));
  if (hangHopLe) qs.set("licenseClassCode", hangHopLe);
  if (top) qs.set("sort", "wrong");
  const rows = q.trim() || hangHopLe || top ? await layDuLieuXacThuc<Ket[]>(`practice/search?${qs}`) : null;
  const href = (h: string, t?: string) => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (h) p.set("hang", h);
    if (t) p.set("top", "1");
    return `/student/theory?${p}`;
  };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tra cứu câu hỏi</h1>
        <p className="mt-1 text-sm text-slate-500">Tìm nhanh câu hỏi và đáp án trong ngân hàng 600 câu lý thuyết.</p>
      </div>
      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <OTim q={q} hang={hangHopLe} top={!!top} />
        <nav aria-label="Bộ lọc" className="mt-3 flex flex-wrap gap-2">
          <Link href={href("", top)} aria-current={hangHopLe ? undefined : "page"} className={tab}>Tất cả hạng</Link>
          <Link href={href("B", top)} aria-current={hangHopLe === "B" ? "page" : undefined} className={tab}>Ô tô hạng B</Link>
          <Link href={href("C1", top)} aria-current={hangHopLe === "C1" ? "page" : undefined} className={tab}>Xe tải C1</Link>
        </nav>
      </div>
      {rows === null ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Nhập từ khóa hoặc chọn hạng để tra cứu câu hỏi và đáp án.
        </p>
      ) : !rows.length ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {top ? "Chưa có dữ liệu làm sai từ các bài thi thử đã nộp." : "Không tìm thấy câu hỏi phù hợp."}
        </p>
      ) : (
        <KetQuaCauHoi rows={rows} />
      )}
    </div>
  );
}
