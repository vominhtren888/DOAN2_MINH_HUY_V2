import Link from "next/link";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { row, Table } from "../table";
import { FormChuong } from "./module-form";

type Module = { id: number; title: string; licenseClassCode: string | null; isPublished: boolean };

export default async function Page() {
  taiTruoc("admin/modules");
  await yeuCauDangNhap("ADMIN");
  const modules = await layDuLieuXacThuc<Module[]>("admin/modules");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Học liệu</h1>
      <p className="mt-2">Chương dùng chung cho ngân hàng câu hỏi. Bấm tên chương để quản lý bài học và tài liệu.</p>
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
