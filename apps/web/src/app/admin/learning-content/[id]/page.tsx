import Link from "next/link";
import { notFound } from "next/navigation";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormBaiHoc, FormSuaChuong, FormTaiLieu, type Lesson } from "./lesson-forms";

type Chuong = { id: number; title: string; isPublished: boolean; lessons: Lesson[] };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // id đến từ URL: chỉ nhận số trước khi ghép vào đường dẫn API
  if (!/^\d+$/.test(id)) notFound();
  taiTruoc(`admin/modules/${id}/lessons`);
  await yeuCauDangNhap("ADMIN");
  const chuong = await layDuLieuXacThuc<Chuong>(`admin/modules/${id}/lessons`);
  const next = (items: { order: number }[]) => Math.max(0, ...items.map((i) => i.order)) + 1;
  return (
    <>
      <Link href="/admin/learning-content" className="underline">Học liệu</Link>
      <h1 className="text-2xl font-extrabold">{chuong.title}</h1>
      <p className="mt-2">Học viên chỉ thấy bài đang hiện trong chương đang hiện. Tắt bài thì bài không còn tính vào tiến độ.</p>
      <FormSuaChuong id={chuong.id} title={chuong.title} isPublished={chuong.isPublished} />

      <h2 className="mt-8 text-xl font-bold">Bài học</h2>
      {chuong.lessons.map((l) => (
        <details key={l.id} className="mt-3 max-w-2xl rounded-md border border-asphalt/20 p-4">
          <summary className="cursor-pointer font-semibold">
            {l.order}. {l.title} ({l.isPublished ? "đang hiện" : "đang tắt"})
          </summary>
          <div className="mt-4">
            <FormBaiHoc moduleId={chuong.id} lesson={l} order={l.order} />
            <h3 className="mt-6 font-bold">Tài liệu</h3>
            {l.resources.map((r) => (
              <FormTaiLieu key={r.id} lessonId={l.id} resource={r} order={r.order} />
            ))}
            <FormTaiLieu lessonId={l.id} order={next(l.resources)} />
          </div>
        </details>
      ))}
      <details className="mt-3 max-w-2xl rounded-md border border-asphalt/20 p-4">
        <summary className="cursor-pointer font-semibold">Thêm bài học</summary>
        <div className="mt-4">
          <FormBaiHoc moduleId={chuong.id} order={next(chuong.lessons)} />
        </div>
      </details>
    </>
  );
}
