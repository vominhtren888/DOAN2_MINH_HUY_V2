import { layDuLieuXacThuc } from "@/lib/session";
import { OTim } from "./o-tim";
import { KetQuaCauHoi, type Ket } from "./ket-qua";

// Tra cứu câu hỏi và đáp án trong ngân hàng 600 câu lý thuyết (dùng chung cho mọi hạng); lọc ở API (STUDENT), hiện tối đa 50 câu
export default async function TraCuuCauHoi({ searchParams }: { searchParams: Promise<{ q?: string; top?: string }> }) {
  const { q = "", top } = await searchParams;
  const qs = new URLSearchParams();
  if (q.trim()) qs.set("q", q.trim().slice(0, 100));
  if (top) qs.set("sort", "wrong");
  const rows = q.trim() || top ? await layDuLieuXacThuc<Ket[]>(`practice/search?${qs}`) : null;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tra cứu câu hỏi</h1>
        <p className="mt-1 text-sm text-slate-500">Tìm nhanh câu hỏi và đáp án trong ngân hàng 600 câu lý thuyết.</p>
      </div>
      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <OTim q={q} top={!!top} />
      </div>
      {rows === null ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Nhập từ khóa để tra cứu câu hỏi và đáp án trong ngân hàng 600 câu.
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
