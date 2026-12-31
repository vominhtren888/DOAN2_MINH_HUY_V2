import Link from "next/link";
import { notFound } from "next/navigation";
import { BangBaoDenHan, BangDieuKien } from "@/components/portal/eligibility";
import type { Transmission } from "@/lib/api";
import { tinhTrangThaiThi, type ExamRegSummary } from "@/lib/exam-progression";
import {
  day,
  type DangKyThi,
  type KetQuaThi,
  type KyThi,
  type LoaiKyThi,
  tenLoaiKyThi,
  tenTrangThaiHoSo,
  tenKetQua,
  type TrangThaiHoSo,
} from "@/lib/groupa";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { ThemHocVien, HanhDongDangKy } from "../exam-forms";

type Detail = KyThi & { registrations: DangKyThi[] };
type Enrollment = {
  id: number;
  status: string;
  student: { user: { name: string } };
  class: { name: string } | null;
  registration: { course: { licenseClassCode: string; transmission: Transmission } };
};

export default async function ChiTietKyThi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  taiTruoc(`admin/exam-sessions/${id}`, "admin/assignments");
  await yeuCauDangNhap("ADMIN");
  const sb = await supabaseServer();
  const [s, enrollments, allExamRegsRes] = await Promise.all([
    layDuLieuXacThuc<Detail>(`admin/exam-sessions/${id}`),
    layDuLieuXacThuc<Enrollment[]>("admin/assignments"),
    sb
      .from("dang_ky_du_thi")
      .select("id, enrollmentId, status, result, theoryResult, saHinhResult, ky_thi!inner(id, kind, examDate)"),
  ]);

  type AllExamRegRow = {
    id: number;
    enrollmentId: number;
    status: string;
    result: string | null;
    theoryResult: string | null;
    saHinhResult: string | null;
    ky_thi: { id: number; kind: string; examDate: string | null } | { id: number; kind: string; examDate: string | null }[] | null;
  };
  const regsByEnroll = new Map<number, ExamRegSummary[]>();
  for (const r of (allExamRegsRes.data ?? []) as unknown as AllExamRegRow[]) {
    const ky = Array.isArray(r.ky_thi) ? r.ky_thi[0] : r.ky_thi;
    if (!ky) continue;
    const item: ExamRegSummary = {
      id: r.id,
      kind: ky.kind as LoaiKyThi,
      examDate: String(ky.examDate ?? ""),
      status: r.status as TrangThaiHoSo,
      result: (r.result ?? null) as KetQuaThi | null,
      theoryResult: (r.theoryResult ?? null) as KetQuaThi | null,
      saHinhResult: (r.saHinhResult ?? null) as KetQuaThi | null,
    };
    const list = regsByEnroll.get(r.enrollmentId);
    if (list) list.push(item);
    else regsByEnroll.set(r.enrollmentId, [item]);
  }

  const sessionDateYmd = s.examDate.slice(0, 10);
  const passedGradSet = new Set<number>();
  for (const [enrId, list] of regsByEnroll.entries()) {
    if (list.some((x) => x.status === "APPROVED" && x.kind === "GRADUATION" && x.result === "PASSED")) {
      passedGradSet.add(enrId);
    }
  }

  const added = new Set(s.registrations.map((r) => r.enrollmentId));
  const options = enrollments
    .filter((e) => {
      if (added.has(e.id)) return false;
      if (e.registration.course.licenseClassCode !== s.licenseClassCode) return false;
      if (!["STUDYING", "COMPLETED", "EXAMINING"].includes(e.status)) return false;
      const regs = regsByEnroll.get(e.id) ?? [];
      const prog = tinhTrangThaiThi(regs, e.status);
      if (prog.isFinished) return false;
      if (s.kind === "GRADUATION") {
        // Đã đậu Tốt nghiệp thì không xếp thi Tốt nghiệp nữa
        if (prog.canTakeLicensing) return false;
        return true;
      }
      // Kỳ Thi sát hạch: cho phép nếu đã đậu Tốt nghiệp HOẶC đang có lịch Thi tốt nghiệp (chưa trượt) trước ngày sát hạch
      if (prog.canTakeLicensing) return true;
      if (prog.stage === "RETAKE_GRADUATION_WAITING") return false;
      const latestGrad = regs
        .filter((x) => x.status === "APPROVED" && x.kind === "GRADUATION")
        .sort((a, b) => b.examDate.localeCompare(a.examDate) || b.id - a.id)[0];
      return !!latestGrad && latestGrad.result === null && latestGrad.examDate.slice(0, 10) < sessionDateYmd;
    })
    .map((e) => {
      const prog = tinhTrangThaiThi(regsByEnroll.get(e.id) ?? [], e.status);
      const isRetakeForThisKind = prog.retakeKind === s.kind;
      const retakeTag = isRetakeForThisKind
        ? s.kind === "GRADUATION"
          ? `⚠ Thi lại ${prog.retakePartsLabel ? `phần ${prog.retakePartsLabel}` : "Tốt nghiệp"} khóa sau (chỉ thi lại, không học lại)`
          : "⚠ Thi lại Sát hạch chung khóa sau (chỉ thi lại, không học lại)"
        : null;
      return {
        id: e.id,
        label: e.student.user.name,
        isRetake: isRetakeForThisKind,
        meta: [
          retakeTag,
          e.class?.name,
          `${e.registration.course.licenseClassCode} ${e.registration.course.transmission === "AUTO" ? "số tự động" : "số sàn"}`,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    })
    .sort((a, b) => Number(b.isRetake) - Number(a.isRetake) || a.label.localeCompare(b.label, "vi"));

  return (
    <div className="space-y-4">
      <Link href="/admin/exam-sessions" className="text-sm font-semibold text-sign underline">
        ← Về danh sách kỳ thi
      </Link>
      <div>
        <h1 className="text-2xl font-extrabold">
          {tenLoaiKyThi[s.kind]}, hạng {s.licenseClassCode}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Ngày thi <strong>{day(s.examDate)}</strong>
          {s.location ? ` · ${s.location}` : ""}. Hạn đóng học phí: {day(s.tuitionDueDate)}.
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Quy định: Học viên <strong>trượt Thi tốt nghiệp</strong> sẽ <strong>không được dự Thi sát hạch</strong>, kết thúc khóa hiện tại và chỉ xếp lịch thi lại Tốt nghiệp vào khóa sau (<strong>không cần học lại</strong>). Đậu Tốt nghiệp mới tiếp tục Thi sát hạch; rớt Sát hạch sẽ vào lịch thi chung với khóa sau, đậu thì kết thúc (Đã cấp bằng).
        </p>
      </div>

      <ThemHocVien sessionId={s.id} options={options} />

      {s.registrations.length ? (
        <ul className="space-y-4">
          {s.registrations.map((r) => (
            <li key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">{r.enrollment.student.user.name}</h2>
                  {r.teacherComment?.startsWith("Thi lại") ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                      Thi lại từ khóa trước · Không học lại
                    </span>
                  ) : null}
                </div>
                <p className="text-sm font-bold">
                  {tenTrangThaiHoSo[r.status]}
                  {r.result ? (
                    <span className={r.result === "PASSED" ? " text-go" : " text-stop"}>
                      {" "}· {tenKetQua[r.result]}
                    </span>
                  ) : null}
                </p>
              </div>
              {r.status === "PENDING" && r.eligibility ? (
                <div className="my-2">
                  <BangBaoDenHan dueDate={s.tuitionDueDate} debt={r.eligibility.tuition.debt} />
                </div>
              ) : null}
              <BangDieuKien e={r.eligibility} />
              {r.theoryResult || r.saHinhResult ? (
                <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
                  <span
                    className={`rounded-full px-2.5 py-1 ring-1 ${
                      r.theoryResult === "PASSED"
                        ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                        : r.theoryResult === "RETAKE"
                          ? "bg-red-50 text-red-800 ring-red-200"
                          : "bg-slate-50 text-slate-600 ring-slate-200"
                    }`}
                  >
                    Lý thuyết: {r.theoryResult === "PASSED" ? "✓ Đậu" : r.theoryResult === "RETAKE" ? "✕ Trượt" : "Chưa chấm"}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 ring-1 ${
                      r.saHinhResult === "PASSED"
                        ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                        : r.saHinhResult === "RETAKE"
                          ? "bg-red-50 text-red-800 ring-red-200"
                          : "bg-slate-50 text-slate-600 ring-slate-200"
                    }`}
                  >
                    {s.kind === "GRADUATION" ? "Thực hành (Sa hình)" : "Thực hành"}:{" "}
                    {r.saHinhResult === "PASSED" ? "✓ Đậu" : r.saHinhResult === "RETAKE" ? "✕ Trượt" : "Chưa chấm"}
                  </span>
                </div>
              ) : null}
              {s.kind === "LICENSING" ? (
                <p
                  className={`mt-2 rounded-lg border px-3 py-2 text-xs font-bold ${
                    passedGradSet.has(r.enrollmentId)
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-800"
                  }`}
                >
                  {passedGradSet.has(r.enrollmentId)
                    ? "✓ Đã đậu Thi tốt nghiệp — Đủ điều kiện dự Thi sát hạch."
                    : "✕ Chưa đậu Thi tốt nghiệp — Không được dự Thi sát hạch (chờ đậu Tốt nghiệp)."}
                </p>
              ) : null}
              {r.teacherComment ? <p className="mt-2 text-sm text-slate-600">Ghi chú: {r.teacherComment}</p> : null}
              <div className="mt-3">
                <HanhDongDangKy
                  reg={r}
                  examKind={s.kind}
                  requiresGraduationPass={s.kind === "LICENSING"}
                  graduationPassed={passedGradSet.has(r.enrollmentId)}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">Chưa có thí sinh nào trong kỳ thi này.</p>
      )}
    </div>
  );
}
