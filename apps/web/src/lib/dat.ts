import type { Transmission } from "./api";

export type DatSource = "API" | "FILE" | "MANUAL";
export type DatVerification = "VERIFIED" | "UNVERIFIED" | "REJECTED";

type Bucket = {
  sessions: number;
  distanceMeters: number;
  durationSeconds: number;
  nightSeconds: number;
  nightUnknown: number;
};

// Trùng với datProgress ở apps/api/src/dat/dat-logic.ts
export type DatProgress = {
  requirement: { minKm: number; minHours: number; requiresNight: boolean } | null;
  counted: {
    km: number;
    hours: number;
    nightHours?: number;
    minNightHours?: number;
    kmPercent: number | null;
    hoursPercent: number | null;
    night: "DONE" | "MISSING" | "NO_DATA" | null;
    done: boolean;
  };
  totals: Record<"syncedVerified" | "syncedUnverified" | "manualVerified" | "manualUnverified", Bucket>;
};

export type DatSessionRow = {
  id: number;
  source: DatSource;
  verification: DatVerification;
  teacherId?: number | null;
  startedAt: string;
  endedAt: string;
  distanceMeters: number;
  durationSeconds: number;
  nightSeconds: number | null;
  vehicle: { plate: string } | null;
};

export type DatEnrollment = {
  id: number;
  status: string;
  student: { user: { name: string } };
  registration: { course: { licenseClassCode: string; transmission: Transmission } };
  dat: DatProgress;
};

export type DatEnrollmentDetail = DatEnrollment & { datSessions: DatSessionRow[] };

export type AdminDatSession = DatSessionRow & {
  verifiedAt: string | null;
  enrollment: { id: number; student: { user: { name: string } } };
  verifiedBy: { name: string } | null;
  rawRecord: { importJob: { id: number; fileName: string | null; createdBy: { name: string } | null } };
  _count: { adjustments: number };
};

export type DatProvider = { id: number; name: string; isActive: boolean; note: string | null; _count: { devices: number } };

export type DatDevice = {
  id: number;
  code: string;
  isActive: boolean;
  providerId: number;
  vehicleId: number | null;
  provider: { name: string };
  vehicle: { plate: string } | null;
};

export type DatImportJob = {
  id: number;
  source: DatSource;
  fileName: string | null;
  status: "PENDING" | "COMPLETED" | "PARTIAL" | "FAILED";
  totalRows: number;
  importedRows: number;
  duplicateRows: number;
  errorRows: number;
  errors: { line: number; message: string }[] | null;
  createdAt: string;
  provider: { name: string } | null;
  createdBy: { name: string } | null;
};

export const sourceName: Record<DatSource, string> = {
  API: "Đồng bộ API",
  FILE: "Nhập file",
  MANUAL: "Nhập tay",
};

export const verificationName: Record<DatVerification, string> = {
  VERIFIED: "Đã xác minh",
  UNVERIFIED: "Chưa xác minh",
  REJECTED: "Đã loại",
};

export const importStatusName: Record<DatImportJob["status"], string> = {
  PENDING: "Đang xử lý",
  COMPLETED: "Hoàn tất",
  PARTIAL: "Có dòng lỗi",
  FAILED: "Không nhập được",
};

export const nightName = {
  DONE: "Đạt (đủ tối thiểu 2 giờ chạy ban đêm)",
  MISSING: "Chưa đủ 2 giờ chạy ban đêm",
  NO_DATA: "Chưa có dữ liệu chạy ban đêm",
} as const;

export const bucketName: Record<keyof DatProgress["totals"], string> = {
  syncedVerified: "Đồng bộ/nhập file, đã xác minh (tính vào tiến độ)",
  syncedUnverified: "Đồng bộ/nhập file, chưa xác minh",
  manualVerified: "Nhập tay, đã xác minh (tính vào tiến độ)",
  manualUnverified: "Nhập tay, chưa xác minh",
};

const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
export const km = (meters: number) => `${decimal.format(meters / 1000)} km`;
export const hours = (seconds: number) => `${decimal.format(seconds / 3600)} giờ`;
