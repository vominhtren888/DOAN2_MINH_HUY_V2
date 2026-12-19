import type { Category, ChiTietBaiViet } from "@/lib/cms";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormBaiViet } from "../../cms-forms";

export default async function TrangSuaBaiViet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  taiTruoc(`admin/cms/posts/${Number(id) || 0}`, "admin/cms/categories");
  await yeuCauDangNhap("ADMIN");
  const [post, categories] = await Promise.all([
    layDuLieuXacThuc<ChiTietBaiViet>(`admin/cms/posts/${Number(id) || 0}`),
    layDuLieuXacThuc<Category[]>("admin/cms/categories"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Sửa bài viết</h1>
      <div className="mt-6 max-w-3xl"><FormBaiViet post={post} categories={categories} /></div>
    </>
  );
}
