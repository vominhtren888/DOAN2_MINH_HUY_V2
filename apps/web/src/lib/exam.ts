import { connection } from "next/server";

export type ExamConfig = {
  id: number;
  licenseClassCode: string;
  effectiveFrom: string;
  questionCount: number;
  criticalCount: number;
  durationMinutes: number;
  passScore: number;
};

export type ClassOverview = {
  licenseClassCode: string;
  config: ExamConfig | null;
  papers: { id: number; number: number }[];
  chapters: { id: number; title: string; questionCount: number }[];
  questionCount: number;
  criticalCount: number;
};

// Khi làm bài: chỉ có nội dung câu và đáp án, không có đáp án đúng
export type TakingQuestion = {
  id: number;
  content: string;
  imageUrl: string | null;
  answers: { id: number; content: string }[];
};

export type ReviewQuestion = {
  id: number;
  content: string;
  imageUrl: string | null;
  isCritical: boolean;
  explanation: string | null;
  selectedAnswerId: number | null;
  correctAnswerId: number | null;
  isCorrect: boolean;
  answers: { id: number; content: string; isCorrect: boolean }[];
};

export type KetQuaThi = {
  correctCount: number;
  failedCritical: boolean;
  passed: boolean;
  questions: ReviewQuestion[];
  config: { questionCount: number; passScore: number };
};

export type AttemptRow = {
  id: number;
  startedAt: string;
  submittedAt: string | null;
  correctCount: number | null;
  failedCritical: boolean | null;
  passed: boolean | null;
  paper: { number: number } | null;
  examConfig: { licenseClassCode: string; questionCount: number; passScore: number; durationMinutes: number };
};

export type AttemptView = AttemptRow & {
  deadline: string;
  questions: TakingQuestion[] | ReviewQuestion[];
};

// Trang công khai và cổng học viên cùng dùng; API lỗi thì coi như chưa mở thi thử
export async function getExamOverview(): Promise<ClassOverview[]> {
  await connection();
  // gọi thẳng RPC bằng khóa anon: file này được cả client component import nên không dùng supabaseServer (next/headers)
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/thi_tong_quan`, {
    method: "POST",
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", "content-type": "application/json" },
    body: "{}",
  }).catch(() => null);
  return res?.ok ? res.json() : [];
}

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export function scoreText(row: Pick<AttemptRow, "submittedAt" | "correctCount" | "examConfig">) {
  return row.submittedAt ? `${row.correctCount}/${row.examConfig.questionCount}` : "Chưa nộp";
}

export function verdict(row: Pick<AttemptRow, "submittedAt" | "passed" | "failedCritical">) {
  if (!row.submittedAt) return "Đang làm";
  if (row.passed) return "Đạt";
  return row.failedCritical ? "Không đạt (sai câu điểm liệt)" : "Không đạt";
}
