import Link from "next/link";
import { tenTrangThai } from "@/components/student/status";
import { date, gearbox } from "@/lib/api";
import { tinhTrangThaiThi, type RetakeReason } from "@/lib/exam-progression";
import type { DangKyThi } from "@/lib/groupa";
import { layDuLieuXacThuc } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import type { Overview } from "@/lib/student";

export default async function KhoaHocHocVien() {
  const [rows, examRegs, sb] = await Promise.all([
    layDuLieuXacThuc<Overview[]>("student/overview"),
    layDuLieuXacThuc<DangKyThi[]>("student/exam-registrations").catch(() => [] as DangKyThi[]),
    supabaseServer(),
  ]);
  const retakeClassMap = new Map<number, { id: number; code: string }>();
  const retakeReasonMap = new Map<number, RetakeReason | null>();
  if (rows.length > 0) {
    const { data: enrRows } = await sb
      .from("ghi_danh")
      .select("id, retakeClassId, retakeReason" as never)
      .in("id", rows.map((r) => r.id));
    const typedEnr = (enrRows ?? []) as unknown as {
      id: number;
      retakeClassId?: number | null;
      retakeReason?: string | null;
    }[];
    const rcIds = [...new Set(typedEnr.map((e) => e.retakeClassId).filter((v): v is number => Boolean(v)))];
    const codeById = new Map<number, string>();
    if (rcIds.length > 0) {
      const { data: clsRows } = await sb.from("lop_hoc").select("id, code").in("id", rcIds);
      for (const c of (clsRows ?? []) as { id: number; code: string }[]) codeById.set(Number(c.id), String(c.code));
    }
    for (const e of typedEnr) {
      if (e.retakeClassId && codeById.has(Number(e.retakeClassId))) {
        retakeClassMap.set(Number(e.id), { id: Number(e.retakeClassId), code: codeById.get(Number(e.retakeClassId))! });
      }
      retakeReasonMap.set(
        Number(e.id),
        e.retakeReason === "INELIGIBLE" || e.retakeReason === "FAILED" ? e.retakeReason : null,
      );
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Khóa học hiện tại</h1>
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((r) => {
            const prog = tinhTrangThaiThi(
              examRegs
                .filter((x) => x.enrollmentId === r.id)
                .map((x) => ({
                  id: x.id,
                  kind: x.session.kind,
                  examDate: x.session.examDate,
                  status: x.status,
                  result: x.result,
                  theoryResult: x.theoryResult ?? null,
                  saHinhResult: x.saHinhResult ?? null,
                })),
              r.status,
              retakeClassMap.get(r.id) ?? null,
              retakeReasonMap.get(r.id) ?? null,
            );
            return (
              <li key={r.id} className="space-y-1.5 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-lg font-bold text-slate-900">
                    Hạng {r.registration.course.licenseClassCode}, {gearbox[r.registration.course.transmission].toLowerCase()}
                  </p>
                  <span className="rounded-full bg-sky-50 px-3 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
                    {tenTrangThai[r.status] ?? r.status}
                  </span>
                </div>
                <p className="text-sm text-slate-700">
                  <strong>Lớp:</strong> {r.class ? `${r.class.name} (${r.class.code})` : "Chưa xếp lớp"}
                </p>
                <p className="text-sm text-slate-700">
                  <strong>Ngày đăng ký:</strong> {date(r.enrolledAt)}
                </p>
                {r.class ? (
                  <p className="text-sm text-slate-700">
                    <strong>Thời gian khóa học:</strong> Khai giảng {date(r.class.startDate)}
                    {r.class.endDate ? ` — Kết thúc ${date(r.class.endDate)}` : ""}
                  </p>
                ) : null}
                <p className="text-sm text-slate-700">
                  <strong>Giáo viên phụ trách:</strong> {r.teacher ?? "Chưa phân công"}
                </p>
                {prog.stage !== "NONE" ? (
                  <div
                    className={`mt-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                      prog.tone === "emerald"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : prog.tone === "red"
                          ? "border-red-200 bg-red-50 text-red-900"
                          : prog.tone === "amber"
                            ? "border-amber-200 bg-amber-50 text-amber-900"
                            : "border-sky-200 bg-sky-50 text-sky-900"
                    }`}
                  >
                    <p>
                      <strong>Tiến trình thi:</strong> {prog.badgeLabel} — {prog.detail}{" "}
                      <Link href="/student/exam-schedule" className="font-bold underline">
                        Xem lịch thi
                      </Link>
                    </p>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Tài khoản này chưa được đăng ký vào khóa học nào.
        </p>
      )}
    </div>
  );
}
