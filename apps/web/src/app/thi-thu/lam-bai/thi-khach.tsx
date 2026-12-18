"use client";

import Link from "next/link";
import { useState } from "react";
import { PhongThi } from "@/app/student/exams/[attemptId]/exam-room";
import { Review } from "@/app/student/exams/[attemptId]/review";
import type { AttemptRow, ClassOverview, ExamConfig, KetQuaThi, TakingQuestion } from "@/lib/exam";
import { call } from "@/lib/send";

type De = { token: string; deadline: string; config: ExamConfig; questions: TakingQuestion[] };

/** Bài của khách chỉ nằm trong trình duyệt: tải lại trang là mất, không lưu gì ở máy chủ. */
export function ThiKhach({ o, chonBo, dau, thongSo, sau }: {
  o: ClassOverview;
  chonBo: boolean;
  dau: React.ReactNode;
  thongSo: React.ReactNode;
  sau: React.ReactNode;
}) {
  const [de, setDe] = useState<De | null>(null);
  const [ketQua, setKetQua] = useState<(KetQuaThi & { submittedAt: string; examConfig: AttemptRow["examConfig"] }) | null>(null);

  const [lastPaper, setLastPaper] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const batDau = async (paperId?: number) => {
    setPending(true);
    setError(null);
    setLastPaper(paperId);
    const res = await call<De>("exams/trial", { licenseClassCode: o.licenseClassCode, ...(paperId ? { paperId } : {}) });
    setPending(false);
    if (res.data === null) return setError(res.error);
    setDe(res.data);
    window.scrollTo(0, 0);
  };

  if (ketQua)
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        <div className="mb-4 flex flex-wrap gap-3">
          <Link href="/" className="rounded-md border-2 border-sign px-5 py-3 font-semibold text-sign">Về trang chủ</Link>
          <button
            type="button"
            disabled={pending}
            className="cursor-pointer rounded-md bg-sign px-5 py-3 font-semibold text-white disabled:opacity-60"
            onClick={() => {
              setKetQua(null);
              setDe(null);
              void batDau(lastPaper);
            }}
          >
            {pending ? "Đang tạo đề…" : "Thi lại"}
          </button>
        </div>
        <p role="alert" className="mt-3 text-stop empty:hidden">{error}</p>
        <Review attempt={ketQua} questions={ketQua.questions} />
        <p className="mt-3 text-sm">Kết quả này không được lưu. Học viên đăng nhập thì có lịch sử thi và câu hay làm sai.</p>
      </div>
    );

  if (de)
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-6">
        <h1 className="sr-only">Đang thi thử hạng {de.config.licenseClassCode}</h1>
        <PhongThi
          storageKey={`trial-${de.token.slice(-16)}`}
          deadline={de.deadline}
          config={de.config}
          name="Khách thi thử"
          onExit={() => {
            if (window.confirm("Thoát bây giờ là mất bài đang làm. Bạn chắc chắn?")) setDe(null);
          }}
          questions={de.questions}
          onSubmit={async (answers) => {
            const res = await call<KetQuaThi>("exams/trial/submit", { token: de.token, answers });
            if (res.data === null) return res.error;
            setKetQua({
              ...res.data,
              submittedAt: new Date().toISOString(),
              examConfig: { ...res.data.config, licenseClassCode: de.config.licenseClassCode, durationMinutes: de.config.durationMinutes },
            });
            window.scrollTo(0, 0);
            return null;
          }}
        />
      </div>
    );

  return (
    <>
      {dau}
      <div className="mx-auto w-full max-w-6xl px-4 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-md sm:p-6">
          {thongSo}
          <h2 className="mt-6 text-xl font-extrabold">
            {chonBo ? `Chọn bộ đề hạng ${o.licenseClassCode}` : `Đề ngẫu nhiên hạng ${o.licenseClassCode}`}
          </h2>
          {chonBo ? (
            <ul className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-10">
              {o.papers.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={pending}
                    aria-label={`Đề số ${p.number}`}
                    onClick={() => void batDau(p.id)}
                    className="w-full cursor-pointer rounded-xl border-2 border-slate-200 bg-white py-3 text-navy hover:border-sign hover:bg-sign hover:text-white disabled:opacity-60"
                  >
                    <span className="block text-xs">Đề</span>
                    <span className="block text-2xl font-extrabold">{p.number}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => void batDau()}
              className="mt-3 flex w-full cursor-pointer flex-wrap items-center justify-center gap-x-4 rounded-xl border-4 border-sign bg-sign px-4 py-5 text-white hover:border-marking hover:bg-navy disabled:opacity-60"
            >
              <span className="text-xl font-extrabold">▶ {pending ? "Đang tạo đề…" : "Bắt đầu thi"}</span>
              <span className="text-sm">Mỗi lần bấm là một đề mới</span>
            </button>
          )}
          <p role="alert" className="mt-3 text-stop empty:hidden">{error}</p>
          <p className="mt-4 text-sm">Trả lời sai câu điểm liệt là không đạt dù đủ điểm. Hết giờ bài tự nộp. Tải lại trang là mất bài.</p>
        </div>
      </div>
      {sau}
    </>
  );
}
