import type { Transmission } from "./api";

export type LoaiBuoiDay = "THEORY" | "PRACTICE" | "SA_HINH" | "DAT";
export type TrangThaiDangKyLich = "PENDING" | "APPROVED" | "REJECTED";

export const PHONG_LY_THUYET_CO_DINH = [
  "Phòng học 101",
  "Phòng học 102",
  "Phòng học 103",
] as const;

export const PHONG_HOC_ONLINE = "Học Online" as const;

export const LINK_PHONG_ONLINE: Record<string, string> = {
  [PHONG_HOC_ONLINE]: "https://meet.google.com/minhhuy-online",
};

export function layLinkPhongOnline(room: string | null | undefined): string | null {
  if (!room) return null;
  const low = room.toLowerCase();
  if (low.includes("online")) return LINK_PHONG_ONLINE[PHONG_HOC_ONLINE];
  return null;
}

export const KHUNG_GIO_3_BUOI = [
  { key: "MORNING", label: "Buổi Sáng", range: "08:00 – 11:00", start: "08:00", end: "11:00" },
  { key: "NOON", label: "Buổi Trưa", range: "13:30 – 16:30", start: "13:30", end: "16:30" },
  { key: "EVENING", label: "Buổi Tối", range: "18:30 – 21:00", start: "18:30", end: "21:00" },
] as const;

export type BuoiHocKey = (typeof KHUNG_GIO_3_BUOI)[number]["key"];

export const LY_DO_TU_CHOI_GOI_Y = [
  "Hết xe tập lái khung giờ này",
  "Hết phòng học trống khung giờ này",
  "Trùng phòng học",
  "Trùng lịch học viên",
  "Trùng lịch giáo viên",
] as const;

export const tenLoaiBuoiDay: Record<LoaiBuoiDay, string> = {
  THEORY: "Lý thuyết",
  PRACTICE: "Thực hành",
  SA_HINH: "Sa hình",
  DAT: "Chạy DAT",
};

export const tenTrangThaiDangKyLich: Record<TrangThaiDangKyLich, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Không duyệt",
};

export type TeachingScheduleRequest = {
  id: number;
  sessionType: LoaiBuoiDay;
  startsAt: string;
  endsAt: string;
  isNightSession?: boolean;
  requestedRoom: string | null;
  approvedRoom: string | null;
  teacherNote: string | null;
  status: TrangThaiDangKyLich;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdTheoryScheduleId: number | null;
  createdPracticeScheduleId: number | null;
  createdAt: string;
  teacher: {
    id: number;
    user: { id: number; name: string; email: string };
  };
  class: {
    id: number;
    code: string;
    name: string;
    licenseClassCode: string;
    status?: string;
    startDate?: string;
    endDate?: string | null;
  } | null;
  enrollment: {
    id: number;
    student: { user: { id: number; name: string } };
    registration: { course: { licenseClassCode: string; transmission: Transmission } };
    class: {
      id: number;
      code: string;
      name: string;
      status?: string;
      startDate?: string;
      endDate?: string | null;
    } | null;
    datSummary?: {
      km: number;
      minKm: number;
      nightHours: number;
      minNightHours: number;
      kmOk: boolean;
      nightOk: boolean;
    } | null;
    saHinhSummary?: {
      hours: number;
      minHours: number;
      ok: boolean;
    } | null;
  } | null;
  requestedVehicle: {
    id: number;
    plate: string;
    licenseClassCode: string;
    transmission: Transmission;
  } | null;
  approvedVehicle: {
    id: number;
    plate: string;
    licenseClassCode: string;
    transmission: Transmission;
  } | null;
  reviewedBy: { id: number; name: string } | null;
};

export type BuoiTrongNgayKey = "MORNING" | "AFTERNOON" | "EVENING";

export function xacDinhBuoi(timeHm: string): BuoiTrongNgayKey {
  const hour = Number((timeHm || "08:00").split(":")[0]);
  if (hour < 12) return "MORNING";
  if (hour < 17) return "AFTERNOON";
  return "EVENING";
}

export function chuanHoaMaPhong(room: string | null | undefined): string {
  const low = (room ?? "").trim().toLowerCase();
  if (low.includes("101")) return "101";
  if (low.includes("102")) return "102";
  if (low.includes("103")) return "103";
  return low;
}

export type BookedTheorySlot = {
  date: string;
  session: BuoiTrongNgayKey;
  room: string;
  source: "SCHEDULED" | "PENDING";
  isMine?: boolean;
};

export type TeacherScheduleOptions = {
  rooms: string[];
  bookedTheorySlots?: BookedTheorySlot[];
  classes: {
    id: number;
    code: string;
    name: string;
    licenseClassCode: string;
    transmission?: Transmission;
    status?: string;
    startDate: string;
    endDate: string | null;
    hasMyStudents: boolean;
  }[];
  enrollments: {
    id: number;
    studentName: string;
    licenseClassCode: string;
    transmission: Transmission;
    classId?: number | null;
    classCode: string | null;
    className?: string | null;
    courseStartDate?: string | null;
    courseEndDate?: string | null;
  }[];
  vehicles: {
    id: number;
    plate: string;
    licenseClassCode: string;
    transmission: Transmission;
    note: string | null;
  }[];
};

export type RoomCheckItem = {
  room: string;
  available: boolean;
  busyReason?: string | null;
  conflictReason?: string | null;
};

export type VehicleCheckItem = {
  id: number;
  plate: string;
  licenseClassCode: string;
  transmission: Transmission;
  note?: string | null;
  available: boolean;
  busyReason?: string | null;
  conflictReason?: string | null;
};

export type ScheduleRequestCheckResult = {
  requestId: number;
  sessionType: LoaiBuoiDay;
  status: TrangThaiDangKyLich;
  isNightSession?: boolean;
  licenseClassCode?: string | null;
  transmission?: Transmission | null;
  canApprove: boolean;
  teacherConflicts: string[];
  targetConflicts: string[];
  teacherWarnings: (string | { id: number; type: string; startsAt: string; endsAt: string; note: string | null })[];
  rooms: RoomCheckItem[];
  availableRooms: string[];
  vehicles: VehicleCheckItem[];
  availableVehicles: {
    id: number;
    plate: string;
    licenseClassCode: string;
    transmission: Transmission;
    note?: string | null;
  }[];
};

export type TheoryWeekCheckResult = {
  course: {
    id: number;
    code: string;
    name: string;
    status: string;
    startDate: string;
    endDate: string | null;
  };
  dateErrors: string[];
  classConflicts: string[];
  rooms: { room: string; available: boolean; busyLabels: string[] }[];
  availableRooms: string[];
  teachers: { id: number; name: string; available: boolean; busyLabels: string[]; warningLabels: string[] }[];
  availableTeachers: { id: number; name: string }[];
  canSave: boolean;
};

export type PracticeAvailabilityCheckResult = {
  licenseClassCode: string;
  transmission: Transmission;
  assignedTeacherId: number | null;
  blockReasons: string[];
  studentConflicts: string[];
  vehicles: VehicleCheckItem[];
  availableVehicles: { id: number; plate: string; licenseClassCode: string; transmission: Transmission }[];
  teachers: {
    id: number;
    name: string;
    isAssigned: boolean;
    available: boolean;
    busyReason: string | null;
    warningReason: string | null;
  }[];
  availableTeachers: { id: number; name: string; isAssigned: boolean }[];
  isNightSession: boolean;
  nightMinutes: number;
  canSave: boolean;
};

const VN_DATE_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const VN_TIME_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Ghép ngày YYYY-MM-DD và giờ HH:mm theo múi giờ Việt Nam (+07:00) thành ISO chuẩn */
export function ghepGioVietNam(dateStr: string, timeStr: string): string {
  const cleanTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  return `${dateStr}T${cleanTime}+07:00`;
}

/** Lấy chuỗi ngày YYYY-MM-DD theo múi giờ Việt Nam */
export function ngayVietNam(d: Date | string): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  return VN_DATE_FMT.format(dt);
}

/** Lấy giờ và phút (0..23, 0..59) theo múi giờ Việt Nam */
export function gioPhutVietNam(iso: string): { hour: number; minute: number; text: string } {
  const parts = VN_TIME_FMT.formatToParts(new Date(iso));
  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return {
    hour,
    minute,
    text: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

/** Kiểm tra khung giờ HH:mm - HH:mm có giao vào ca Chạy đêm (18:00 - 22:00) không */
export function tinhPhutChayDem(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if (Number.isNaN(sh) || Number.isNaN(eh)) return 0;
  const s = sh * 60 + (sm || 0);
  const e = eh * 60 + (em || 0);
  if (e <= s) return 0;
  const ovStart = Math.max(s, 18 * 60);
  const ovEnd = Math.min(e, 22 * 60);
  return Math.max(0, ovEnd - ovStart);
}

/** Kiểm tra 1 lịch ISO (startIso..endIso) có giao khung giờ Chạy đêm 18:00 - 22:00 giờ VN không */
export function laKhungGioChayDemIso(startIso: string, endIso: string): boolean {
  const s = gioPhutVietNam(startIso);
  const e = gioPhutVietNam(endIso);
  const sMin = s.hour * 60 + s.minute;
  const eMin = e.hour * 60 + e.minute;
  if (eMin <= sMin) return false;
  return Math.min(eMin, 22 * 60) > Math.max(sMin, 18 * 60);
}
