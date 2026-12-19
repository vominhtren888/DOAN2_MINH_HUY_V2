import type { Transmission } from "./api";
import type { DatEnrollment } from "./dat";
import type { AttemptRow } from "./exam";
import type { Schedule } from "./practice";

// Khớp summary() của apps/api/src/teachers/teachers.controller.ts
export type StudentRow = {
  id: number; // id ghi danh (enrollment), dùng làm [studentId] trong URL
  status: string;
  enrolledAt: string;
  assignedSince: string | null;
  student: { user: { name: string; email: string } };
  class: { code: string; name: string } | null;
  registration: { course: { licenseClassCode: string; transmission: Transmission } };
  theory: { done: number; total: number };
  modules: { id: number; title: string; done: number; total: number }[];
  exams: { count: number; passed: number; last: AttemptRow | null };
};
export type StudentDetail = StudentRow & { attempts: AttemptRow[] };

export type TeacherRequest = {
  id: number;
  type: "CHANGE_ASSIGNMENT" | "DATA_CORRECTION";
  status: "PENDING" | "APPROVED" | "REJECTED";
  content: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
  enrollment: { id: number; student: { user: { name: string } }; registration: { course: { licenseClassCode: string } } };
  requestedBy: { name: string };
  reviewedBy: { name: string } | null;
};

export const requestTypeName = { CHANGE_ASSIGNMENT: "Đổi phân công", DATA_CORRECTION: "Hiệu chỉnh dữ liệu" } as const;
export const requestStatusName = { PENDING: "Chờ duyệt", APPROVED: "Đã duyệt", REJECTED: "Từ chối" } as const;

// CHỜ XÁC NHẬN: trung tâm chưa chốt ngưỡng "chậm tiến độ"; đổi số này khi có quyết định
export const STALL_DAYS = 14;
const DAY = 86_400_000;

// Cảnh báo chỉ áp cho học viên đang học và đã vào khóa quá STALL_DAYS ngày
export function alertsOf(s: StudentRow, schedules: Schedule[], dat: DatEnrollment["dat"] | undefined, now = Date.now()) {
  if (s.status !== "STUDYING" || now - +new Date(s.enrolledAt) < STALL_DAYS * DAY) return [];
  const out: string[] = [];
  if (s.theory.total > 0 && s.theory.done === 0) out.push("Chưa học xong bài lý thuyết nào");
  const lastPractice = schedules
    .filter((x) => x.enrollment.id === s.id && x.session?.attendance === "PRESENT")
    .reduce((max, x) => Math.max(max, +new Date(x.startsAt)), 0);
  const datDone = !!dat?.counted.done;
  if (!datDone && now - lastPractice > STALL_DAYS * DAY) out.push(`Chưa có buổi thực hành nào trong ${STALL_DAYS} ngày`);
  if (dat?.requirement && dat.counted.km === 0) out.push("Chưa có phiên DAT đã xác minh");
  return out;
}

export const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
