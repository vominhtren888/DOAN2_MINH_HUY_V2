import dynamic from "next/dynamic";
import Link from "next/link";
import { missingEligibilityLabels, tinhTrangThaiThi, type ExamRegSummary, type RetakeReason } from "@/lib/exam-progression";
import { day, type DieuKienDuThi, type KetQuaThi, type KyThi, type LoaiKyThi, tenLoaiKyThi, type TrangThaiHoSo } from "@/lib/groupa";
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
        "id, enrollmentId, status, attended, studentConfirmedAt, result, theoryResult, saHinhResult, ky_thi!inner(id, kind, classId, licenseClassCode, examDate, location), ghi_danh!inner(status, classId, retakeClassId, retakeReason, ho_so_hoc_vien(nguoi_dung(name, email)), lop_hoc!enrollments_classId_fkey(code, transmission))" as never,
      ),
    sb
      .from("lop_hoc")
      .select("id, code, name, licenseClassCode, transmission, status")
      .order("startDate", { ascending: false })
      .order("code", { ascending: true }),
  ]);

  type CourseOptRow = {
    id: number;
    code: string | null;
    name: string | null;
    licenseClassCode: string | null;
    transmission: string | null;
    status: string | null;
  };
  const courses = ((coursesRes.data ?? []) as CourseOptRow[]).map((c) => ({
    id: Number(c.id),
    code: String(c.code ?? ""),
    name: String(c.name ?? ""),
    licenseClassCode: String(c.licenseClassCode ?? "B"),
    transmission: String(c.transmission ?? "MANUAL"),
    status: String(c.status ?? "OPEN"),
  }));
  const courseCodeById = new Map<number, string>(courses.map((c) => [c.id, c.code]));

  // Map ngày/địa điểm kỳ Thi sát hạch hiện có theo khóa (classId) để mặc định khi Admin chấm Đậu Tốt nghiệp
  const licensingByClassId = new Map<number, { examDate: string; location: string | null }>();
  for (const r of rows) {
    if (r.kind === "LICENSING" && r.classId) {
      const ymd = String(r.examDate ?? "").slice(0, 10);
      const prev = licensingByClassId.get(Number(r.classId));
      if (!prev || ymd >= prev.examDate) {
        licensingByClassId.set(Number(r.classId), { examDate: ymd, location: r.location ?? null });
      }
    }
  }

  type ExamRegRawRow = {
    id: number;
    enrollmentId: number;
    status: string;
    attended?: boolean | null;
    studentConfirmedAt?: string | null;
    result: string | null;
    theoryResult: string | null;
    saHinhResult: string | null;
    ky_thi:
      | { id: number; kind: string; classId?: number | null; licenseClassCode: string | null; examDate: string | null; location?: string | null }
      | { id: number; kind: string; classId?: number | null; licenseClassCode: string | null; examDate: string | null; location?: string | null }[]
      | null;
    ghi_danh:
      | {
          status: string | null;
          classId?: number | null;
          retakeClassId?: number | null;
          retakeReason?: string | null;
          ho_so_hoc_vien:
            | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }
            | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }[]
            | null;
          lop_hoc: { code: string | null; transmission?: string | null } | { code: string | null; transmission?: string | null }[] | null;
        }
      | {
          status: string | null;
          classId?: number | null;
          retakeClassId?: number | null;
          retakeReason?: string | null;
          ho_so_hoc_vien:
            | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }
            | { nguoi_dung: { name: string | null; email: string | null } | { name: string | null; email: string | null }[] | null }[]
            | null;
          lop_hoc: { code: string | null; transmission?: string | null } | { code: string | null; transmission?: string | null }[] | null;
        }[]
      | null;
  };
  const examRegRows = (examRegsRes.data ?? []) as unknown as ExamRegRawRow[];

  // Tải 1 lần batch trạng thái 4 điều kiện cho tất cả hồ sơ chưa chấm (chống N+1)
  const ungradedEnrollIds = [
    ...new Set(examRegRows.filter((r) => r.result === null && r.status === "APPROVED").map((r) => Number(r.enrollmentId))),
  ];
  let eligMap: Record<string, DieuKienDuThi> = {};
  if (ungradedEnrollIds.length > 0) {
    const { data: eligBatch } = await sb.rpc("kiem_tra_dieu_kien_danh_sach" as never, {
      p_enrollment_ids: ungradedEnrollIds,
    } as never);
    if (eligBatch && typeof eligBatch === "object") {
      eligMap = eligBatch as Record<string, DieuKienDuThi>;
    }
  }

  const byEnroll = new Map<
    number,
    {
      name: string;
      classCode: string;
      retakeClassCode: string | null;
      retakeReason: RetakeReason | null;
      licenseClassCode: string;
      enrollmentStatus: string;
      regs: ExamRegSummary[];
    }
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
      retakeReason: (gd.retakeReason === "INELIGIBLE" || gd.retakeReason === "FAILED" ? gd.retakeReason : null) as RetakeReason | null,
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
  const waitingIneligible: { id: number; name: string; classCode: string; retakeClassCode: string | null; licenseClassCode: string }[] = [];
  for (const [id, info] of byEnroll.entries()) {
    const prog = tinhTrangThaiThi(
      info.regs,
      info.enrollmentStatus,
      info.retakeClassCode ? { id: 0, code: info.retakeClassCode } : null,
      info.retakeReason,
    );
    if (prog.stage === "DEFERRED_INELIGIBLE") waitingIneligible.push({ id, ...info });
    else if (prog.retakeKind === "GRADUATION") waitingGradRetake.push({ id, ...info, parts: prog.retakePartsLabel });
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
    .map((r): StudentExamSquareItem | null => {
      const ky = Array.isArray(r.ky_thi) ? r.ky_thi[0] : r.ky_thi;
      const gd = Array.isArray(r.ghi_danh) ? r.ghi_danh[0] : r.ghi_danh;
      if (!ky || !gd) return null;
      const hv = Array.isArray(gd.ho_so_hoc_vien) ? gd.ho_so_hoc_vien[0] : gd.ho_so_hoc_vien;
      const usr = hv ? (Array.isArray(hv.nguoi_dung) ? hv.nguoi_dung[0] : hv.nguoi_dung) : null;
      const cls = Array.isArray(gd.lop_hoc) ? gd.lop_hoc[0] : gd.lop_hoc;
      const elig = eligMap[String(r.enrollmentId)] ?? null;
      const sessionClassId = ky.classId ? Number(ky.classId) : gd.classId ? Number(gd.classId) : null;
      const licInfo = sessionClassId ? licensingByClassId.get(sessionClassId) : undefined;
      return {
        registrationId: Number(r.id),
        enrollmentId: Number(r.enrollmentId),
        studentName: String(usr?.name ?? `HV #${r.enrollmentId}`),
        studentEmail: String(usr?.email ?? ""),
        classId: gd.classId ? Number(gd.classId) : null,
        classCode: String(cls?.code ?? ""),
        transmission: cls?.transmission ? String(cls.transmission) : null,
        sessionId: Number(ky.id),
        kind: ky.kind as LoaiKyThi,
        licenseClassCode: String(ky.licenseClassCode ?? ""),
        examDate: `${String(ky.examDate ?? "").slice(0, 10)}T00:00:00.000Z`,
        location: ky.location ? String(ky.location) : null,
        status: String(r.status ?? ""),
        attended: Boolean(r.attended || r.result !== null),
        studentConfirmedAt: r.studentConfirmedAt
          ? (String(r.studentConfirmedAt).endsWith("Z") ? String(r.studentConfirmedAt) : `${String(r.studentConfirmedAt)}Z`)
          : null,
        result: (r.result ?? null) as KetQuaThi | null,
        theoryResult: (r.theoryResult ?? null) as KetQuaThi | null,
        saHinhResult: (r.saHinhResult ?? null) as KetQuaThi | null,
        hasPassedGraduation: passedGradEnrollmentIds.has(Number(r.enrollmentId)),
        allMet: r.result !== null ? true : r.status !== "APPROVED" ? false : (elig?.allMet ?? true),
        missingLabels: r.result === null && r.status === "APPROVED" && elig && !elig.allMet ? missingEligibilityLabels(elig) : [],
        existingLicensingDate: licInfo?.examDate ?? null,
        existingLicensingLocation: licInfo?.location ?? null,
      };
    })
    .filter((x): x is StudentExamSquareItem => x !== null)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  const pendingStudentConfirmedCount = studentExamItems.filter(
    (x) => Boolean(x.studentConfirmedAt) && x.result === null && x.status === "APPROVED",
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Quản lý kỳ thi</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tạo kỳ thi Tốt nghiệp / Sát hạch (Sát hạch cách Tốt nghiệp 14 ngày), xếp thí sinh (kể cả học viên thi lại từ khóa trước — chỉ thi lại phần trượt, không học lại) và nhập kết quả thi.
        </p>
      </div>

      {pendingStudentConfirmedCount > 0 ? (
        <div className="rounded-xl border-2 border-indigo-300 bg-indigo-50/90 p-4 text-sm text-indigo-950 shadow-2xs">
          <p className="font-extrabold">
            Có {pendingStudentConfirmedCount} học viên vừa xác nhận &ldquo;Tôi đã thi xong&rdquo; — đang chờ Admin xác nhận kết quả!
          </p>
          <p className="mt-0.5 text-xs text-indigo-900">
            Chọn bộ lọc <strong>HV đã báo thi xong ({pendingStudentConfirmedCount})</strong> bên dưới để chấm kết quả 2 phần: Đậu Tốt nghiệp tự tạo/cập nhật lịch <strong>Thi sát hạch (+14 ngày)</strong>; Trượt tự chuyển vào <strong>Danh sách thi trượt &amp; dời khóa sau</strong>.
          </p>
        </div>
      ) : null}

      {waitingGradRetake.length > 0 || waitingLicRetake.length > 0 || waitingIneligible.length > 0 ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 text-sm text-amber-950 shadow-2xs">
          <p className="font-extrabold">
            Học viên chờ dời / thi lại cùng khóa mới:
          </p>
          <ul className="mt-2 space-y-1 text-xs">
            {waitingIneligible.length > 0 ? (
              <li>
                <strong>Dời khóa do chưa đủ 100% 4 điều kiện ({waitingIneligible.length}):</strong>{" "}
                {waitingIneligible
                  .map(
                    (x) =>
                      `${x.name} (${x.classCode || `Hạng ${x.licenseClassCode}`}${
                        x.retakeClassCode ? ` → đã dời khóa ${x.retakeClassCode}` : " · chưa ghép khóa mới"
                      })`,
                  )
                  .join(", ")}{" "}
                — <em>cần hoàn thành đủ 4 điều kiện trước ngày thi khóa mới</em>.
              </li>
            ) : null}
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
            Mở{" "}
            <Link href="/admin/retake-students" className="font-bold text-sign underline">
              Danh sách thi trượt &amp; dời khóa sau
            </Link>{" "}
            để lọc theo hạng/kỳ/phần rớt và chuyển thẳng vào khóa mới mở hoặc đang học; hoặc thao tác tại{" "}
            <Link href="/admin/courses" className="font-bold text-sign underline">
              Quản lý khóa học
            </Link>{" "}
            /{" "}
            <Link href="/admin/students" className="font-bold text-sign underline">
              Quản lý học viên
            </Link>
            .
          </p>
        </div>
      ) : null}

      <FormKyThi courses={courses} />

      <LichThiHocVienGrid items={studentExamItems} courses={courses} />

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
