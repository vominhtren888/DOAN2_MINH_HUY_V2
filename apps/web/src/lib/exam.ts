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

// Khi làm bài: chỉ có nội dung câu, cờ điểm liệt và đáp án, không có đáp án đúng
export type TakingQuestion = {
  id: number;
  content: string;
  imageUrl: string | null;
  isCritical?: boolean;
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

/** Tính tiến độ hoàn thành bộ đề thi thử theo hạng (chỉ tính đề làm ĐẠT vào tiến độ; làm trượt không cộng). */
export function tienDoBoDe(
  overview: ClassOverview[],
  attempts: AttemptRow[],
  licenseClassCode: string,
): { done: number; passed: number; submitted: number; failed: number; total: number } {
  const papers = overview.find((x) => x.licenseClassCode === licenseClassCode)?.papers ?? [];
  const doneAttempts = attempts.filter(
    (a) => a.submittedAt && a.paper && a.examConfig.licenseClassCode === licenseClassCode,
  );
  const submittedNumbers = new Set(doneAttempts.map((a) => a.paper!.number));
  const passedNumbers = new Set(doneAttempts.filter((a) => a.passed).map((a) => a.paper!.number));
  const passed = papers.filter((p) => passedNumbers.has(p.number)).length;
  const submitted = papers.filter((p) => submittedNumbers.has(p.number)).length;
  return {
    done: passed,
    passed,
    submitted,
    failed: Math.max(0, submitted - passed),
    total: papers.length,
  };
}
