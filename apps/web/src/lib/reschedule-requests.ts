export type ScheduleKindReschedule = "THEORY" | "PRACTICE";
export type RescheduleStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export const tenTrangThaiDoiLich: Record<RescheduleStatus, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
  CANCELLED: "Đã rút đơn",
};

export type RescheduleCheckResult = {
  canReschedule: boolean;
  errors: string[];
  warnings: string[];
  isNightSession: boolean;
};

export type RescheduleRequest = {
  id: number;
  scheduleKind: ScheduleKindReschedule;
  theoryScheduleId: number | null;
  practiceScheduleId: number | null;
  oldStartsAt: string;
  oldEndsAt: string;
  newStartsAt: string;
  newEndsAt: string;
  reason: string;
  status: RescheduleStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  reviewedBy: { name: string } | null;
  createdAt: string;
  teacher: { id: number; user: { id: number; name: string; email: string } };
  theory: {
    id: number;
    room: string | null;
    meetingUrl: string | null;
    content: string | null;
    class: { id: number; code: string; name: string; startDate: string | null; endDate: string | null };
  } | null;
  practice: {
    id: number;
    content: string | null;
    isNightSession: boolean;
    vehicle: { id: number; plate: string } | null;
    studentName: string;
    classCode: string | null;
    licenseClassCode: string;
    transmission: "MANUAL" | "AUTO";
  } | null;
};
