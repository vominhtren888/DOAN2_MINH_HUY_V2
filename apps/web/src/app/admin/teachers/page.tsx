import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { QuanLyGiaoVienClient, type TeacherAdminRow } from "./teachers-client";

export default async function TrangQuanLyGiaoVien() {
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();

  const [teachersRes, assignsRes] = await Promise.all([
    sb.from("ho_so_giao_vien").select("id, userId, note, nguoi_dung(id, name, email, isActive)").order("id"),
    sb.from("phan_cong_giao_vien").select("teacherId").is("endedAt", null),
  ]);

  const countByTeacher = new Map<number, number>();
  for (const a of assignsRes.data ?? []) {
    countByTeacher.set(a.teacherId, (countByTeacher.get(a.teacherId) ?? 0) + 1);
  }

  const rows: TeacherAdminRow[] = (teachersRes.data ?? []).map((t) => {
    const u = Array.isArray(t.nguoi_dung) ? t.nguoi_dung[0] : t.nguoi_dung;
    return {
      id: t.id,
      userId: t.userId,
      name: u?.name ?? "Giáo viên",
      email: u?.email ?? "",
      note: t.note ?? null,
      isActive: u?.isActive ?? true,
      activeStudents: countByTeacher.get(t.id) ?? 0,
    };
  });

  return (
    <>
      <h1 className="text-2xl font-extrabold">Quản lý Giáo viên</h1>
      <p className="mt-1 text-sm text-slate-600">
        Thêm, sửa, xóa giáo viên đào tạo và theo dõi số lượng học viên đang phụ trách.
      </p>
      <QuanLyGiaoVienClient rows={rows} />
    </>
  );
}
