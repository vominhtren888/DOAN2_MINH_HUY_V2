import type { Transmission } from "./api";
import type { Schedule } from "./practice";

export type RetakeClassSummary = {
  id: number;
  code: string;
  name: string;
  startDate: string;
  endDate: string | null;
  status: string;
};

export type Overview = {
  id: number;
  status: string;
  enrolledAt: string;
  class: { code: string; name: string; startDate: string; endDate: string | null } | null;
  retakeClass?: RetakeClassSummary | null;
  retakeKind?: "GRADUATION" | "LICENSING" | null;
  retakeReason?: "FAILED" | "INELIGIBLE" | null;
  retakeAssignedAt?: string | null;
  registration: { course: { licenseClassCode: string; transmission: Transmission } };
  teacher: string | null;
  nextSchedule: Pick<Schedule, "id" | "startsAt" | "endsAt" | "content" | "status" | "teacher" | "vehicle"> | null;
  theory: { done: number; total: number };
  practice: { sessions: number; minutes: number };
};

export type KhoaLyThuyet = {
  enrollmentId: number;
  licenseClassCode: string;
  modules: { id: number; title: string; lessons: { id: number; title: string; done: boolean }[] }[];
};

export type XemBaiHoc = {
  id: number;
  title: string;
  content: string | null;
  module: { id: number; title: string };
  resources: { id: number; title: string; type: string; url: string }[];
  enrollmentId: number;
  completedAt: string | null;
};

export type CauHoiOnTap = {
  id: number;
  content: string;
  imageUrl: string | null;
  answers: { id: number; content: string }[];
};

export const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
export const chuGio = (minutes: number) => `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`;

// Chỉ cho link http(s): dữ liệu tài liệu do admin nhập, không tin schema lạ như javascript:
export const urlAnToan = (url: string) => (/^https?:\/\//i.test(url) ? url : null);
