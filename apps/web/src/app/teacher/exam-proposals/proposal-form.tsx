"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { day, type DieuKienDuThi, type KyThi, tenLoaiKyThi } from "@/lib/groupa";
import { send } from "@/lib/send";

export type StudentProposalRow = {
  enrollmentId: number;
  studentName: string;
  studentEmail: string;
  licenseClassCode: string;
  transmission: "MANUAL" | "AUTO";
  className: string | null;
  eligibility: DieuKienDuThi;
  registeredSessionIds: number[];
};

function CellProgress({ ok, text }: { ok: boolean; text: string }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
        ok ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200"
      }`}
    >
      {text}
    </span>
  );
}

export function BangDeXuatLichThi({
  sessions,
  students,
}: {
  sessions: KyThi[];
  students: StudentProposalRow[];
}) {
  const router = useRouter();
  const [selectedSession, setSelectedSession] = useState<Record<number, string>>({});
  const [comments, setComments] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const propose = async (st: StudentProposalRow) => {
    const classSessions = sessions.filter(
      (s) => s.licenseClassCode === st.licenseClassCode && !st.registeredSessionIds.includes(s.id),
    );
    const chosenId = Number(selectedSession[st.enrollmentId] || classSessions[0]?.id || 0);
    if (!chosenId) {
      setError(`Chưa có kỳ thi phù hợp cho hạng ${st.licenseClassCode}. Vui lòng báo Admin tạo kỳ thi trước.`);
      return;
    }
    setBusyId(st.enrollmentId);
    setError(null);
    setNotice(null);
    const err = await send("teacher/exam-proposals", {
      sessionId: chosenId,
      enrollmentId: st.enrollmentId,
      comment: comments[st.enrollmentId]?.trim() || undefined,
    });
    setBusyId(null);
    if (err) {
      setError(err);
      return;
    }
    setNotice(`Đã gửi đề xuất lịch thi cho học viên ${st.studentName} tới Admin để duyệt.`);
    router.refresh();
  };

  if (!students.length) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        Bạn chưa phụ trách học viên nào đang học.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {notice}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-3">Học viên</th>
              <th scope="col" className="px-4 py-3">Hạng</th>
              <th scope="col" className="px-4 py-3">Lý thuyết (20 đề đạt)</th>
              <th scope="col" className="px-4 py-3">DAT (100% km + 2h đêm)</th>
              <th scope="col" className="px-4 py-3">Sa hình (2h)</th>
              <th scope="col" className="px-4 py-3">Đề xuất lịch thi gửi Admin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {students.map((st) => {
              const e = st.eligibility;
              const classSessions = sessions.filter(
                (s) => s.licenseClassCode === st.licenseClassCode && !st.registeredSessionIds.includes(s.id),
              );
              const kmText = e.dat.kmPercent !== undefined ? `${e.dat.kmPercent}% km` : e.dat.ok ? "100%" : "Chưa đủ";
              const nightText = e.dat.nightHours !== undefined ? `${e.dat.nightHours}h đêm` : "";
              return (
                <tr key={st.enrollmentId} className="align-top hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{st.studentName}</p>
                    <p className="text-xs text-slate-500">{st.className ?? st.studentEmail}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                      Hạng {st.licenseClassCode}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <CellProgress ok={e.theory.ok} text={`${e.theory.done}/${e.theory.total} (${e.theory.percent}%)`} />
                  </td>
                  <td className="px-4 py-3">
                    <CellProgress ok={e.dat.ok} text={`${kmText}${nightText ? ` · ${nightText}` : ""}`} />
                  </td>
                  <td className="px-4 py-3">
                    <CellProgress
                      ok={e.saHinh?.ok ?? false}
                      text={`${e.saHinh?.hours ?? 0}/${e.saHinh?.minHours ?? 2}h`}
                    />
                  </td>
                  <td className="px-4 py-3">
                    {!e.allMet ? (
                      <p className="text-xs font-semibold text-amber-800">
                        Chưa đạt 100% cả 3 tiến độ — Học viên phải tiếp tục ôn tập.
                      </p>
                    ) : !classSessions.length ? (
                      <p className="text-xs font-medium text-emerald-700">
                        Đã đủ 100% điều kiện (đã đề xuất hết kỳ thi hiện có hoặc chờ Admin mở kỳ thi mới).
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <select
                          aria-label={`Chọn kỳ thi cho ${st.studentName}`}
                          className={`${input} mt-0 py-1.5 text-xs`}
                          value={selectedSession[st.enrollmentId] ?? String(classSessions[0].id)}
                          onChange={(ev) =>
                            setSelectedSession((prev) => ({ ...prev, [st.enrollmentId]: ev.target.value }))
                          }
                        >
                          {classSessions.map((s) => (
                            <option key={s.id} value={s.id}>
                              {tenLoaiKyThi[s.kind]} · {day(s.examDate)}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Nhận xét giáo viên (tùy chọn)"
                          maxLength={300}
                          className={`${input} mt-0 py-1.5 text-xs`}
                          value={comments[st.enrollmentId] ?? ""}
                          onChange={(ev) =>
                            setComments((prev) => ({ ...prev, [st.enrollmentId]: ev.target.value }))
                          }
                        />
                        <button
                          type="button"
                          disabled={busyId === st.enrollmentId}
                          onClick={() => void propose(st)}
                          className={`${button} w-full py-1.5 text-xs`}
                        >
                          {busyId === st.enrollmentId ? "Đang gửi..." : "Đề xuất lịch thi gửi Admin"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
