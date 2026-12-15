import { layDuLieuXacThuc } from "@/lib/session";
import { KetQuaCauHoi, type Ket } from "../theory/ket-qua";

// 50 câu bị làm sai nhiều nhất trong các bài thi thử đã nộp ở trung tâm (dữ liệu thật từ database)
export default async function Top50() {
  const rows = await layDuLieuXacThuc<Ket[]>("practice/search?sort=wrong");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Top 50 câu hay sai</h1>
      <p className="mt-3">Xếp theo số lượt làm sai trong các bài thi thử đã nộp của học viên trung tâm.</p>
      {rows.length ? <KetQuaCauHoi rows={rows} /> : <p className="mt-4">Chưa có dữ liệu làm sai từ các bài thi thử đã nộp.</p>}
    </>
  );
}
