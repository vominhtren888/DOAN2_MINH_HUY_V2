import Link from "next/link";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { row, Table } from "../table";
import { FormChuong } from "./module-form";
import { QuanLyTaiLieuPdf, type PdfResourceItem } from "./pdf-manager";

type Module = { id: number; title: string; licenseClassCode: string | null; isPublished: boolean };

export default async function Page() {
  taiTruoc("admin/modules");
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();
  const [modules, resRes, lessonsRes] = await Promise.all([
    layDuLieuXacThuc<Module[]>("admin/modules"),
    sb.from("learning_resources").select("id,lessonId,title,url,type,createdAt").eq("type", "PDF").order("createdAt", { ascending: false }),
    sb.from("lessons").select("id,moduleId"),
  ]);

  const moduleTitleById = new Map(modules.map((m) => [m.id, m.title]));
  const lessonToModule = new Map((lessonsRes.data ?? []).map((l) => [l.id, l.moduleId]));
  const pdfs: PdfResourceItem[] = (resRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    url: r.url,
    moduleTitle: moduleTitleById.get(lessonToModule.get(r.lessonId) ?? -1) ?? "Chung",
    createdAt: r.createdAt,
  }));

  return (
    <>
      <h1 className="text-2xl font-extrabold">Học liệu</h1>
      <p className="mt-2 text-sm text-slate-600">
        Tải tài liệu PDF hiển thị bên học viên, hoặc bấm tên chương để quản lý bài học chi tiết.
      </p>
      <QuanLyTaiLieuPdf modules={modules.map((m) => ({ id: m.id, title: m.title }))} pdfs={pdfs} />

      <h2 className="mt-8 text-lg font-bold text-slate-900">Danh sách chương học</h2>
      <FormChuong />
      {modules.length ? (
        <Table head={["Mã", "Tên chương", "Hạng", "Trạng thái"]}>
          {modules.map((m) => (
            <tr key={m.id} className={row}>
              <td className="p-2">{m.id}</td>
              <td className="p-2 font-semibold">
                <Link href={`/admin/learning-content/${m.id}`} className="underline">{m.title}</Link>
              </td>
              <td className="p-2">{m.licenseClassCode ?? "Dùng chung"}</td>
              <td className="p-2">{m.isPublished ? "Đang hiện" : "Đang tắt"}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <p className="mt-8">Chưa có chương nào.</p>
      )}
    </>
  );
}
