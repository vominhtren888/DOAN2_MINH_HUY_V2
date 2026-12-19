import type { Category } from "@/lib/cms";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormBaiViet } from "../../cms-forms";

export default async function TrangThemBaiViet() {
  taiTruoc("admin/cms/categories");
  await yeuCauDangNhap("ADMIN");
  const categories = await layDuLieuXacThuc<Category[]>("admin/cms/categories");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Viết bài mới</h1>
      <div className="mt-6 max-w-3xl"><FormBaiViet categories={categories} /></div>
    </>
  );
}
