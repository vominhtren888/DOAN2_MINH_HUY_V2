import Link from "next/link";
import type { Category, DongBaiViet } from "@/lib/cms";
import { dateTime } from "@/lib/payments";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { HanhDongDanhMuc, FormDanhMuc, XoaBaiViet } from "../cms-forms";

export default async function TrangBaiViet() {
  taiTruoc("admin/cms/posts", "admin/cms/categories");
  await yeuCauDangNhap("ADMIN");
  const [posts, categories] = await Promise.all([
    layDuLieuXacThuc<DongBaiViet[]>("admin/cms/posts"),
    layDuLieuXacThuc<Category[]>("admin/cms/categories"),
  ]);
  return (
    <>
      <h1 className="text-2xl font-extrabold">Bài viết</h1>
      <Link href="/admin/posts/new" className="mt-4 inline-block rounded-md bg-sign px-4 py-2 font-semibold text-white">
        Viết bài mới
      </Link>
      {posts.length ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Tiêu đề", "Danh mục", "Trạng thái", "Sửa lần cuối", "Thao tác"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.id} className="border-b border-asphalt/20 align-top">
                  <td className="p-2">
                    <p className="font-semibold">{p.title}</p>
                    <p className="text-sm">/tin-tuc/{p.slug}</p>
                  </td>
                  <td className="p-2">{p.category.name}</td>
                  <td className={`p-2 ${p.publishedAt ? "text-go" : ""}`}>
                    {p.publishedAt ? `Đã đăng ${dateTime.format(new Date(p.publishedAt))}` : "Bản nháp"}
                  </td>
                  <td className="p-2">{dateTime.format(new Date(p.updatedAt))}</td>
                  <td className="flex flex-wrap items-start gap-2 p-2">
                    <Link href={`/admin/posts/${p.id}`} className="rounded-md border border-sign px-4 py-2 font-semibold text-sign">Sửa</Link>
                    <XoaBaiViet id={p.id} title={p.title} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-6">Chưa có bài viết nào.</p>
      )}
      <h2 className="mt-10 text-xl font-bold">Danh mục</h2>
      <ul className="mt-4 space-y-2">
        {categories.map((c) => (
          <li key={c.id} className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-asphalt/20 p-3">
            <span>
              <strong>{c.name}</strong> ({c.slug}), {c._count.posts} bài
            </span>
            <HanhDongDanhMuc category={c} />
          </li>
        ))}
      </ul>
      <details className="mt-4 max-w-md rounded-md border border-asphalt/20 p-4">
        <summary className="cursor-pointer font-semibold">Thêm danh mục</summary>
        <div className="mt-4"><FormDanhMuc /></div>
      </details>
    </>
  );
}
