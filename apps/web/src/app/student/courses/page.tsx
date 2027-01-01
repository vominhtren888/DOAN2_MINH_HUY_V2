import Link from "next/link";
import { tenTrangThai } from "@/components/student/status";
import { date, gearbox } from "@/lib/api";
import { formatLicenseRankLabel, tinhTrangThaiThi } from "@/lib/exam-progression";
import type { DangKyThi } from "@/lib/groupa";
import { layDuLieuXacThuc } from "@/lib/session";
import type { Overview } from "@/lib/student";

export default async function KhoaHocHocVien() {
  const [rows, examRegs] = await Promise.all([
    layDuLieuXacThuc<Overview[]>("student/overview"),
    layDuLieuXacThuc<DangKyThi[]>("student/exam-registrations").catch(() => [] as DangKyThi[]),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Khóa học hiện tại</h1>
      {rows.length ? (
        <div className="space-y-4">
          {rows.map((r) => {
            const retakeClass = r.retakeClass ?? null;
            const retakeReason =
              r.retakeReason === "INELIGIBLE" || r.retakeReason === "FAILED" ? r.retakeReason : null;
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
              retakeClass ? { id: retakeClass.id, code: retakeClass.code } : null,
              retakeReason,
              formatLicenseRankLabel(r.registration.course.licenseClassCode, r.registration.course.transmission),
            );
            const courseTitle = `Hạng ${r.registration.course.licenseClassCode}, ${gearbox[r.registration.course.transmission].toLowerCase()}`;
            const progBox =
              prog.stage !== "NONE" ? (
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
                    {retakeReason === "INELIGIBLE" ? (
                      <>
                        {" · "}
                        <Link href="/student/progress" className="font-bold underline">
                          Tiến độ &amp; 4 ĐK
                        </Link>
                      </>
                    ) : null}
                  </p>
                </div>
              ) : null;

            if (retakeClass) {
              const isIneligible = retakeReason === "INELIGIBLE";
              return (
                <div key={r.id} className="space-y-3">
                  {/* Khóa mới (hiện tại) */}
                  <section className="space-y-1.5 rounded-xl border border-sky-200 bg-white p-5 shadow-sm ring-1 ring-sky-100">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-lg font-bold text-slate-900">{courseTitle}</p>
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-semibold ring-1 ${
                          isIneligible
                            ? "bg-amber-50 text-amber-800 ring-amber-200"
                            : "bg-sky-50 text-sky-700 ring-sky-200"
                        }`}
                      >
                        {isIneligible ? "Khóa mới · Dời khóa sau" : "Khóa mới · Thi lại"}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700">
                      <strong>Lớp mới:</strong> {retakeClass.name} ({retakeClass.code})
                    </p>
                    {r.retakeAssignedAt ? (
                      <p className="text-sm text-slate-700">
                        <strong>Ngày chuyển vào khóa:</strong> {date(r.retakeAssignedAt)}
                      </p>
                    ) : null}
                    <p className="text-sm text-slate-700">
                      <strong>Thời gian khóa học:</strong> Khai giảng {date(retakeClass.startDate)}
                      {retakeClass.endDate ? ` — Kết thúc ${date(retakeClass.endDate)}` : ""}
                    </p>
                    <p className="text-sm text-slate-700">
                      <strong>Chế độ:</strong>{" "}
                      {isIneligible
                        ? "Dời sang khóa mới do chưa đủ 100% 4 điều kiện — cần hoàn thành đủ 4 điều kiện trước ngày thi của khóa mới."
                        : "Chỉ thi lại phần chưa đạt chung với khóa mới (bảo lưu phần Đạt, không cần học lại)."}
                    </p>
                    {progBox}
                  </section>

                  {/* Khóa cũ (giữ nguyên lịch sử) */}
                  <section className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-base font-bold text-slate-700">{courseTitle}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          Khóa cũ
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                          {tenTrangThai[r.status] ?? r.status}
                        </span>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600">
                      <strong>Lớp cũ:</strong> {r.class ? `${r.class.name} (${r.class.code})` : "Chưa xếp lớp"}
                    </p>
                    <p className="text-sm text-slate-600">
                      <strong>Ngày đăng ký:</strong> {date(r.enrolledAt)}
                    </p>
                    {r.class ? (
                      <p className="text-sm text-slate-600">
                        <strong>Thời gian khóa học:</strong> Khai giảng {date(r.class.startDate)}
                        {r.class.endDate ? ` — Kết thúc ${date(r.class.endDate)}` : ""}
                      </p>
                    ) : null}
                    <p className="text-sm text-slate-600">
                      <strong>Giáo viên phụ trách:</strong> {r.teacher ?? "Chưa phân công"}
                    </p>
                    <p className="pt-1 text-xs text-slate-500">
                      Đã chuyển sang khóa <strong>{retakeClass.code}</strong>
                      {r.retakeAssignedAt ? ` ngày ${date(r.retakeAssignedAt)}` : ""} (lịch sử học tập và tiến độ DAT cũ vẫn được bảo lưu).
                    </p>
                  </section>
                </div>
              );
            }

            return (
              <section key={r.id} className="space-y-1.5 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-lg font-bold text-slate-900">{courseTitle}</p>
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
                {progBox}
              </section>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Tài khoản này chưa được đăng ký vào khóa học nào.
        </p>
      )}
    </div>
  );
}
