import Link from "next/link";
import { Info } from "lucide-react";
import { tenGoi } from "@/components/portal/dat";
import { XuatExcelDat, type DatCohortOption } from "@/components/portal/dat-export-picker";
import { TienDoDatCoTimKiem } from "@/components/portal/dat-search";
import { gearbox } from "@/lib/api";
import type { DatEnrollment, DatEnrollmentDetail } from "@/lib/dat";
import type { Vehicle } from "@/lib/practice";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { FormTeacherNhapDat } from "./form-nhap-dat";

function extractCohort(cls: { code: string; name: string } | null | undefined): { key: string; label: string } {
  if (cls?.name) {
    const m = cls.name.match(/^(Khóa\s+\d+)/i);
    if (m) return { key: `khoa-${m[1].replace(/\D+/g, "")}`, label: m[1] };
    return { key: `class-${cls.code}`, label: cls.name };
  }
  return { key: "chua-xep-khoa", label: "Chưa xếp khóa" };
}

export default async function TrangDatGiaoVien() {
  taiTruoc("dat/progress");
  taiTruoc("vehicles");
  await yeuCauDangNhap("TEACHER");
  const sb = await supabaseServer();
  const [rows, vehicles, enrsRes] = await Promise.all([
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    layDuLieuXacThuc<Vehicle[]>("vehicles"),
    sb.from("enrollments").select("id, classes(code, name)"),
  ]);
  const details = await Promise.all(rows.map((e) => layDuLieuXacThuc<DatEnrollmentDetail>(`dat/progress/${e.id}`)));

  const activeIds = new Set(rows.map((r) => r.id));
  const cohortMap = new Map<string, DatCohortOption>();
  for (const e of enrsRes.data ?? []) {
    if (!activeIds.has(e.id)) continue;
    const cls = Array.isArray(e.classes) ? e.classes[0] : e.classes;
    const c = extractCohort(cls);
    const cur = cohortMap.get(c.key) ?? { key: c.key, label: c.label, count: 0 };
    cur.count += 1;
    cohortMap.set(c.key, cur);
  }
  const cohorts = [...cohortMap.values()].sort((a, b) => b.label.localeCompare(a.label, "vi"));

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
        <XuatExcelDat cohorts={cohorts} />
      </div>

      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Nhập dữ liệu DAT</h2>
        <FormTeacherNhapDat
          enrollments={rows.map((e) => ({ id: e.id, label: `${e.student.user.name} — ${tenGoi(e)} (#${e.id})` }))}
          vehicles={vehicles
            .filter((v) => v.isActive)
            .map((v) => ({ id: v.id, label: `${v.plate} — Hạng ${v.licenseClassCode} (${gearbox[v.transmission]})` }))}
        />
      </div>

      <TienDoDatCoTimKiem rows={rows} details={details} />
    </div>
  );
}
