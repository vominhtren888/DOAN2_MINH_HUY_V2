import { FileSpreadsheet } from "lucide-react";
import { NutTaiFile } from "@/components/portal/tai-file";
import { gearbox } from "@/lib/format";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { type DongGhiDanh, trangThaiGhiDanh } from "../table";
import { DanhSachHocVienTheoKhoa, type StudentListRow } from "./student-list-client";

function extractCohort(e: DongGhiDanh): { key: string; label: string } {
  if (e.class?.name) {
    const m = e.class.name.match(/^(Khóa\s+\d+)/i);
    if (m) return { key: `khoa-${m[1].replace(/\D+/g, "")}`, label: m[1] };
    return { key: `class-${e.class.code}`, label: e.class.name };
  }
  return { key: "chua-xep-khoa", label: "Chưa xếp khóa" };
}

// AD03: học viên toàn trung tâm theo ghi danh. API không trả CCCD, ngày sinh, SĐT.
export default async function Page() {
  taiTruoc("enrollments");
  await yeuCauDangNhap("ADMIN");
  const list = await layDuLieuXacThuc<DongGhiDanh[]>("enrollments");

  const rows: StudentListRow[] = list.map((e) => {
    const cohort = extractCohort(e);
    return {
      id: e.id,
      name: e.student.user.name,
      classCode: e.class?.code ?? "",
      className: e.class?.name ?? "",
      cohortKey: cohort.key,
      cohortLabel: cohort.label,
      licenseClassCode: e.registration.course.licenseClassCode,
      transmissionLabel: gearbox[e.registration.course.transmission],
      statusLabel: trangThaiGhiDanh[e.status] ?? e.status,
    };
  });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-extrabold">Học viên</h1>
          <p className="mt-1 text-sm text-slate-600">
            Hồ sơ cá nhân (CCCD, ngày sinh) xem ở mục Hồ sơ đăng ký, mỗi lần xem được ghi nhật ký.
          </p>
        </div>
        <NutTaiFile
          href="/api/export/excel?kind=students"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
        >
          <FileSpreadsheet className="size-4" aria-hidden="true" />
          Xuất Excel học viên
        </NutTaiFile>
      </div>
      {rows.length ? (
        <DanhSachHocVienTheoKhoa rows={rows} />
      ) : (
        <p className="mt-8">Chưa có học viên nào.</p>
      )}
    </>
  );
}
