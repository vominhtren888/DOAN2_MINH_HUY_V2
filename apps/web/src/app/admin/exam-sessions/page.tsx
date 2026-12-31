import dynamic from "next/dynamic";
import Link from "next/link";
import { tinhTrangThaiThi, type ExamRegSummary } from "@/lib/exam-progression";
import { day, type KetQuaThi, type KyThi, type LoaiKyThi, tenLoaiKyThi, type TrangThaiHoSo } from "@/lib/groupa";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { FormKyThi } from "./exam-forms";
import type { StudentExamSquareItem } from "./student-exam-cards";

const LichThiHocVienGrid = dynamic(
  () => import("./student-exam-cards").then((m) => m.LichThiHocVienGrid),
  {
    loading: () => (
      <div className="h-[360px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
    ),
  },
);

type Row = KyThi & { _count: { registrations: number } };

export default async function TrangKyThi() {
  taiTruoc("admin/exam-sessions");
  const [, sb] = await Promise.all([yeuCauDangNhap("ADMIN"), supabaseServer()]);
  const [rows, examRegsRes, coursesRes] = await Promise.all([
    layDuLieuXacThuc<Row[]>("admin/exam-sessions"),
    sb
      .from("dang_ky_du_thi")
      .select(
        "id, enrollmentId, status, attended, result, theoryResult, saHinhResult, ky_thi!inner(id, kind, licenseClassCode, examDate, location), ghi_danh!inner(status, retakeClassId, ho_so_hoc_vien(nguoi_dung(name, email)), lop_hoc!enrollments_classId_fkey(code))" as never,
      ),
    sb
      .from("lop_hoc")
      .select("id, code, name, licenseClassCode, transmission, status")
      .order("startDate", { ascending: false })
      .order("code", { ascending: true }),
  ]);

  type CourseOptRow = { id: number; code: string | null; name: string | null; licenseClassCode: string | null };
  const courses = ((coursesRes.data ?? []) as CourseOptRow[]).map((c) => ({
    id: Number(c.id),
    code: String(c.code ?? ""),
    name: String(c.name ?? ""),
    licenseClassCode: String(c.licenseClassCode ?? "B"),
  }));
  const courseCodeById = new Map<number, string>(courses.map((c) => [c.id, c.code]));

  type ExamRegRawRow = {
    id: number;
    enrollmentId: number;
    status: string;
    attended?: boolean | null;
    result: string | null;
    theoryResult: string | null;
    saHinhResult: string | null;
    ky_thi:
      | { id: number; kind: string; licenseClassCode: string | null; examDate: string | null; location?: string | null }
      | { id: number; kind: string; licenseClassCode: string | null; examDate: string | null; location?: string | null }[]
      | null;
    ghi_danh:
      | {
          status: string | null;
          retakeClassId?: number | null;
          ho_so_hoc_vien:
            | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }
            | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }[]
            | null;
          lop_hoc: { code: string | null } | { code: string | null }[] | null;
        }
      | {
          status: string | null;
          retakeClassId?: number | null;
          ho_so_hoc_vien:
            | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }
            | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }[]
            | null;
          lop_hoc: { code: string | null } | { code: string | null }[] | null;
        }[]
      | null;
  };
  const examRegRows = (examRegsRes.data ?? []) as unknown as ExamRegRawRow[];
  const byEnroll = new Map<
    number,
    { name: string; classCode: string; retakeClassCode: string | null; licenseClassCode: string; enrollmentStatus: string; regs: ExamRegSummary[] }
  >();
  for (const r of examRegRows) {
    const ky = Array.isArray(r.ky_thi) ? r.ky_thi[0] : r.ky_thi;
    const gd = Array.isArray(r.ghi_danh) ? r.ghi_danh[0] : r.ghi_danh;
    if (!ky || !gd) continue;
    const hv = Array.isArray(gd.ho_so_hoc_vien) ? gd.ho_so_hoc_vien[0] : gd.ho_so_hoc_vien;
    const usr = hv ? (Array.isArray(hv.nguoi_dung) ? hv.nguoi_dung[0] : hv.nguoi_dung) : null;
    const cls = Array.isArray(gd.lop_hoc) ? gd.lop_hoc[0] : gd.lop_hoc;
    const entry = byEnroll.get(r.enrollmentId) ?? {
      name: usr?.name ?? `HV #${r.enrollmentId}`,
      classCode: cls?.code ?? "",
      retakeClassCode: gd.retakeClassId ? (courseCodeById.get(Number(gd.retakeClassId)) ?? null) : null,
      licenseClassCode: String(ky.licenseClassCode ?? ""),
      enrollmentStatus: String(gd.status ?? ""),
      regs: [] as ExamRegSummary[],
    };
    entry.regs.push({
      id: r.id,
      kind: ky.kind as LoaiKyThi,
      examDate: String(ky.examDate ?? ""),
      status: r.status as TrangThaiHoSo,
      result: (r.result ?? null) as KetQuaThi | null,
      theoryResult: (r.theoryResult ?? null) as KetQuaThi | null,
      saHinhResult: (r.saHinhResult ?? null) as KetQuaThi | null,
    });
    byEnroll.set(r.enrollmentId, entry);
  }

  const waitingGradRetake: { id: number; name: string; classCode: string; retakeClassCode: string | null; licenseClassCode: string; parts: string | null }[] = [];
  const waitingLicRetake: { id: number; name: string; classCode: string; retakeClassCode: string | null; licenseClassCode: string }[] = [];
  for (const [id, info] of byEnroll.entries()) {
    const prog = tinhTrangThaiThi(
      info.regs,
      info.enrollmentStatus,
      info.retakeClassCode ? { id: 0, code: info.retakeClassCode } : null,
    );
    if (prog.retakeKind === "GRADUATION") waitingGradRetake.push({ id, ...info, parts: prog.retakePartsLabel });
    else if (prog.retakeKind === "LICENSING") waitingLicRetake.push({ id, ...info });
  }

  const passedGradEnrollmentIds = new Set<number>();
  for (const r of examRegRows) {
    const ky = Array.isArray(r.ky_thi) ? r.ky_thi[0] : r.ky_thi;
    if (ky?.kind === "GRADUATION" && r.result === "PASSED") {
      passedGradEnrollmentIds.add(Number(r.enrollmentId));
    }
  }

  const studentExamItems: StudentExamSquareItem[] = examRegRows
    .map((r) => {
      const ky = Array.isArray(r.ky_thi) ? r.ky_thi[0] : r.ky_thi;
      const gd = Array.isArray(r.ghi_danh) ? r.ghi_danh[0] : r.ghi_danh;
      if (!ky || !gd) return null;
      const hv = Array.isArray(gd.ho_so_hoc_vien) ? gd.ho_so_hoc_vien[0] : gd.ho_so_hoc_vien;
      const usr = hv ? (Array.isArray(hv.nguoi_dung) ? hv.nguoi_dung[0] : hv.nguoi_dung) : null;
      const cls = Array.isArray(gd.lop_hoc) ? gd.lop_hoc[0] : gd.lop_hoc;
      return {
        registrationId: Number(r.id),
        enrollmentId: Number(r.enrollmentId),
        studentName: String(usr?.name ?? `HV #${r.enrollmentId}`),
        studentEmail: String(usr?.email ?? ""),
        classCode: String(cls?.code ?? ""),
        sessionId: Number(ky.id),
        kind: ky.kind as LoaiKyThi,
        licenseClassCode: String(ky.licenseClassCode ?? ""),
        examDate: `${String(ky.examDate ?? "").slice(0, 10)}T00:00:00.000Z`,
        location: ky.location ? String(ky.location) : null,
        status: String(r.status ?? ""),
        attended: Boolean(r.attended || r.result !== null),
        result: (r.result ?? null) as KetQuaThi | null,
        theoryResult: (r.theoryResult ?? null) as KetQuaThi | null,
        saHinhResult: (r.saHinhResult ?? null) as KetQuaThi | null,
        hasPassedGraduation: passedGradEnrollmentIds.has(Number(r.enrollmentId)),
      };
    })
    .filter((x): x is StudentExamSquareItem => x !== null)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Quản lý kỳ thi</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tạo kỳ thi Tốt nghiệp / Sát hạch (Sát hạch cách Tốt nghiệp 14 ngày), xếp thí sinh (kể cả học viên thi lại từ khóa trước — chỉ thi lại phần trượt, không học lại) và nhập kết quả thi.
        </p>
      </div>

      {waitingGradRetake.length > 0 || waitingLicRetake.length > 0 ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 text-sm text-amber-950 shadow-2xs">
          <p className="font-extrabold">
            Học viên chờ dời / thi lại cùng khóa mới (chỉ thi chung, không cần học lại):
          </p>
          <ul className="mt-2 space-y-1 text-xs">
            {waitingGradRetake.length > 0 ? (
              <li>
                <strong>Chờ thi lại Tốt nghiệp ({waitingGradRetake.length}):</strong>{" "}
                {waitingGradRetake
                  .map(
                    (x) =>
                      `${x.name} (${x.classCode || `Hạng ${x.licenseClassCode}`}${x.parts ? ` · rớt ${x.parts}` : ""}${
                        x.retakeClassCode ? ` → đã ghép khóa ${x.retakeClassCode}` : " · chưa ghép khóa mới"
                      })`,
                  )
                  .join(", ")}{" "}
                — <em>chưa được dự Thi sát hạch cho đến khi đậu Tốt nghiệp</em>.
              </li>
            ) : null}
            {waitingLicRetake.length > 0 ? (
              <li>
                <strong>Chờ thi lại Sát hạch ({waitingLicRetake.length}):</strong>{" "}
                {waitingLicRetake
                  .map(
                    (x) =>
                      `${x.name} (${x.classCode || `Hạng ${x.licenseClassCode}`}${
                        x.retakeClassCode ? ` → đã ghép khóa ${x.retakeClassCode}` : " · chưa ghép khóa mới"
                      })`,
                  )
                  .join(", ")}{" "}
                — <em>thi lại chung kỳ Sát hạch với khóa mới</em>.
              </li>
            ) : null}
          </ul>
          <p className="mt-2 text-xs">
            Admin có thể{" "}
            <Link href="/admin/courses" className="font-bold text-sign underline">
              mở khóa mới &amp; thêm HV thi lại
            </Link>{" "}
            hoặc thao tác tại{" "}
            <Link href="/admin/students" className="font-bold text-sign underline">
              Quản lý học viên
            </Link>
            . Khi tạo kỳ thi cho khóa đã ghép, hệ thống sẽ tự xếp họ vào danh sách dự thi &amp; gửi thông báo.
          </p>
        </div>
      ) : null}

      <FormKyThi courses={courses} />

      <LichThiHocVienGrid items={studentExamItems} />

      {rows.length ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b-2 border-navy bg-slate-50 text-xs uppercase text-slate-600">
                {["Kỳ thi", "Khóa học", "Hạng", "Ngày thi", "Địa điểm", "Số thí sinh", "Thao tác"].map((h) => (
                  <th key={h} scope="col" className="p-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                  <td className="p-3">
                    <Link href={`/admin/exam-sessions/${r.id}`} className="font-bold text-sign underline">
                      {tenLoaiKyThi[r.kind]}
                    </Link>
                  </td>
                  <td className="p-3">
                    {r.course ? (
                      <div>
                        <span className="inline-block rounded bg-sky-100 px-2 py-0.5 font-mono text-xs font-bold text-sky-900">
                          {r.course.code}
                        </span>
                        <div className="mt-0.5 text-xs text-slate-500">{r.course.name}</div>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="p-3 font-semibold">{r.licenseClassCode}</td>
                  <td className="p-3">{day(r.examDate)}</td>
                  <td className="p-3">{r.location ?? "—"}</td>
                  <td className="p-3 font-bold">{r._count.registrations}</td>
                  <td className="p-3">
                    <Link
                      href={`/admin/exam-sessions/${r.id}`}
                      className="inline-block rounded-lg border border-sign px-3 py-1.5 text-xs font-bold text-sign hover:bg-sign hover:text-white"
                    >
                      Xếp thí sinh &amp; Nhập kết quả
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-slate-500">Chưa có kỳ thi nào.</p>
      )}
    </div>
  );
}
