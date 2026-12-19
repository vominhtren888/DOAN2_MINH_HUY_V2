import Link from "next/link";
import { FileSpreadsheet, Info } from "lucide-react";
import { BangTienDoDat, DanhSachPhienDat, TheTienDoDat, tenGoi } from "@/components/portal/dat";
import { NhapDatHangLoat } from "@/components/portal/dat-bulk-import";
import { gearbox } from "@/lib/api";
import type { DatEnrollment, DatEnrollmentDetail } from "@/lib/dat";
import type { Vehicle } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { FormTeacherNhapDat } from "./form-nhap-dat";
import { NutTaiFile } from "@/components/portal/tai-file";

export default async function TrangDatGiaoVien() {
  taiTruoc("dat/progress");
  taiTruoc("vehicles");
  await yeuCauDangNhap("TEACHER");
  const [rows, vehicles] = await Promise.all([
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<Vehicle[]>("vehicles"),
  ]);
  const details = await Promise.all(rows.map((e) => layDuLieuXacThuc<DatEnrollmentDetail>(`dat/progress/${e.id}`)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tiến độ DAT học viên</h1>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-500">
            <Info className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              Chỉ hiển thị học viên bạn đang phụ trách và đã kích hoạt (đủ Đợt 1). Phiên đã nhập không thể tự sửa hoặc xóa;
              nếu nhập nhầm, hãy{" "}
              <Link href="/teacher/requests" className="font-semibold text-[#0279b8] underline">
                gửi yêu cầu điều chỉnh cho Admin
              </Link>
              .
            </span>
          </p>
        </div>
        <NutTaiFile
          href="/api/export/excel?kind=dat"
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
        >
          <FileSpreadsheet className="size-4" aria-hidden="true" />
          Xuất Excel tiến độ DAT
        </NutTaiFile>
      </div>

      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Nhập dữ liệu DAT</h2>
        <NhapDatHangLoat />
        <FormTeacherNhapDat
          enrollments={rows.map((e) => ({ id: e.id, label: `${e.student.user.name} — ${tenGoi(e)} (#${e.id})` }))}
          vehicles={vehicles
            .filter((v) => v.isActive)
            .map((v) => ({ id: v.id, label: `${v.plate} — Hạng ${v.licenseClassCode} (${gearbox[v.transmission]})` }))}
        />
      </div>

      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="mb-2 text-base font-bold text-slate-900">Bảng tổng hợp tiến độ DAT</h2>
        <BangTienDoDat rows={rows} />
      </div>

      {details.length ? (
        <section className="space-y-4" aria-label="Chi tiết tiến độ và phiên DAT từng học viên">
          <h2 className="text-lg font-bold text-slate-900">Chi tiết &amp; các phiên DAT theo học viên</h2>
          {details.map((e) => (
            <details
              key={e.id}
              open={e.datSessions.length > 0}
              className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
            >
              <summary className="cursor-pointer text-base font-bold text-slate-900">
                {e.student.user.name} — <span className="font-medium text-slate-600">{tenGoi(e)}</span>{" "}
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                  {e.datSessions.length} phiên
                </span>
              </summary>
              <div className="mt-4 border-t border-slate-100 pt-4">
                <TheTienDoDat dat={e.dat} />
                <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-slate-500">Các phiên DAT</h3>
                <DanhSachPhienDat sessions={e.datSessions} />
              </div>
            </details>
          ))}
        </section>
      ) : null}
    </div>
  );
}
