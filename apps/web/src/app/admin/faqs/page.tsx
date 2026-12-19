import type { Faq } from "@/lib/cms";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { HanhDongHoiDap, FormHoiDap } from "../cms-forms";

export default async function TrangHoiDap() {
  taiTruoc("admin/cms/faqs");
  await yeuCauDangNhap("ADMIN");
  const faqs = await layDuLieuXacThuc<Faq[]>("admin/cms/faqs");
  const groups = new Map<string, Faq[]>();
  for (const f of faqs) groups.set(f.group, [...(groups.get(f.group) ?? []), f]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Câu hỏi thường gặp</h1>
      <details className="mt-4 max-w-md rounded-md border border-asphalt/20 p-4">
        <summary className="cursor-pointer font-semibold">Thêm câu hỏi</summary>
        <div className="mt-4"><FormHoiDap /></div>
      </details>
      {groups.size ? (
        [...groups].map(([group, rows]) => (
          <section key={group} className="mt-8" aria-label={group}>
            <h2 className="text-xl font-bold">{group}</h2>
            <ul className="mt-3 space-y-3">
              {rows.map((f) => (
                <li key={f.id} className="rounded-md border border-asphalt/20 p-4">
                  <p className="font-semibold">{f.order}. {f.question}</p>
                  <p className="mt-1 whitespace-pre-line">{f.answer}</p>
                  <div className="mt-3"><HanhDongHoiDap faq={f} /></div>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <p className="mt-6">Chưa có câu hỏi nào.</p>
      )}
    </>
  );
}
