// Kiểu dữ liệu và nhãn cho các API Nhóm A (giấy tờ, tập thêm, kỳ thi, phí, lịch rảnh)
export type LoaiGiayTo = "HEALTH_CERT" | "PHOTO_3X4" | "NATIONAL_ID_COPY";
export type TrangThaiGiayTo = "MISSING" | "SUBMITTED" | "VERIFIED";
export const tenGiayTo: Record<LoaiGiayTo, string> = {
  HEALTH_CERT: "Giấy khám sức khỏe",
  PHOTO_3X4: "Ảnh 3x4 nền trắng",
  NATIONAL_ID_COPY: "Bản photo CCCD",
};
export const tenTrangThaiGiayTo: Record<TrangThaiGiayTo, string> = {
  MISSING: "Chưa nộp",
  SUBMITTED: "Đã nộp, chờ xác minh",
  VERIFIED: "Đã xác minh",
};
export type Doc = { type: LoaiGiayTo; status: TrangThaiGiayTo; note: string | null; verifiedAt: string | null };
export type BoGiayTo = { id: number; code: string; documents: Doc[] };
export const giayToConThieu = (sets: BoGiayTo[]) =>
  sets.flatMap((s) => s.documents).filter((d) => d.status === "MISSING").length;

export type TrangThaiDatLich = "PENDING" | "AWAITING_PAYMENT" | "APPROVED" | "REJECTED" | "CANCELLED";
export const tenDatLich: Record<TrangThaiDatLich, string> = {
  PENDING: "Chờ duyệt",
  AWAITING_PAYMENT: "Chờ thanh toán (15 phút)",
  APPROVED: "Đã thanh toán & Lên lịch",
  REJECTED: "Từ chối",
  CANCELLED: "Đã hủy / Hết hạn",
};
export type Booking = {
  id: number;
  startsAt: string;
  endsAt: string;
  hours: number;
  hourlyRate: number;
  amount: number;
  status: TrangThaiDatLich;
  studentNote: string | null;
  reviewNote: string | null;
  paymentExpiresAt?: string | null;
  paymentOrderCode?: number | null;
  paymentCheckoutUrl?: string | null;
  paidAt?: string | null;
  vehicle: { plate: string } | null;
};
export type DatLichQuanTri = Omit<Booking, "vehicle"> & {
  enrollmentId: number;
  enrollment: { student: { user: { name: string } } };
  teacher: { id: number; user: { name: string } } | null;
  vehicle: { id: number; plate: string } | null;
};

export type CauLamSai = {
  id: number;
  content: string;
  imageUrl: string | null;
  isCritical: boolean;
  explanation: string | null;
  wrongCount: number;
  answers: { id: number; content: string; isCorrect: boolean }[];
};

export type LoaiPhi = "EXTRA_PRACTICE" | "EXAM_RETAKE" | "HEALTH_CHECK" | "OTHER";
export const tenLoaiPhi: Record<LoaiPhi, string> = {
  EXTRA_PRACTICE: "Tập sa hình thêm",
  EXAM_RETAKE: "Lệ phí thi lại",
  HEALTH_CHECK: "Khám sức khỏe",
  OTHER: "Khác",
};
export type TrangThaiPhi = "UNPAID" | "PAID" | "CANCELLED";
export type Fee = {
  id: number;
  type: LoaiPhi;
  amount: number;
  description: string | null;
  status: TrangThaiPhi;
  paidAt: string | null;
  createdAt: string;
};
export type PhiQuanTri = Fee & { registration: { id: number; code: string; fullName: string } };

export type LoaiKyThi = "GRADUATION" | "LICENSING";
export const tenLoaiKyThi: Record<LoaiKyThi, string> = { GRADUATION: "Thi tốt nghiệp", LICENSING: "Thi sát hạch" };
export type KetQuaThi = "PASSED" | "RETAKE";
export const tenKetQua: Record<KetQuaThi, string> = { PASSED: "Đậu", RETAKE: "Thi lại (chưa đạt)" };
export type TrangThaiHoSo = "PENDING" | "APPROVED" | "REJECTED";
export const tenTrangThaiHoSo: Record<TrangThaiHoSo, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Được dự thi",
  REJECTED: "Không được dự thi",
};
export type DieuKienDuThi = {
  theory: { ok: boolean; done: number; total: number; percent: number; mockPassed: boolean };
  dat: {
    ok: boolean;
    kmOk?: boolean;
    km?: number;
    minKm?: number;
    kmPercent?: number;
    nightOk?: boolean;
    nightHours?: number;
    minNightHours?: number;
  };
  saHinh?: { ok: boolean; hours: number; minHours: number; percent?: number };
  simulation?: { ok: boolean; score: number | null };
  tuition: { ok: boolean; debt: number };
  teacherReady?: boolean;
  allMet: boolean;
};
export type KyThi = {
  id: number;
  kind: LoaiKyThi;
  licenseClassCode: string;
  classId?: number | null;
  course?: { id: number; code: string; name: string } | null;
  examDate: string;
  tuitionDueDate: string;
  location: string | null;
  note: string | null;
};
export type DangKyThi = {
  id: number;
  enrollmentId: number;
  status: TrangThaiHoSo;
  attended?: boolean;
  studentConfirmedAt?: string | null;
  teacherReadinessConfirmed: boolean;
  teacherComment: string | null;
  simulationScore: number | null;
  result: KetQuaThi | null;
  theoryResult?: KetQuaThi | null;
  saHinhResult?: KetQuaThi | null;
  resultNote: string | null;
  session: KyThi;
  enrollment: { student: { user: { name: string } } };
  eligibility: DieuKienDuThi | null;
};

export type TrangThaiNghiPhep = "PENDING" | "APPROVED" | "REJECTED";
export const tenTrangThaiNghiPhep: Record<TrangThaiNghiPhep, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
};

export type Availability = {
  id: number;
  type: "AVAILABLE" | "BUSY" | "LEAVE";
  status?: TrangThaiNghiPhep;
  startsAt: string;
  endsAt: string;
  note: string | null;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: { name: string } | null;
};
export const tenLichRanh = { AVAILABLE: "Rảnh", BUSY: "Bận", LEAVE: "Nghỉ phép" } as const;
export type CanhBaoBan = Availability;

export type AdminPendingCounts = {
  scheduleRequests: number;
  extraPractice: number;
  leaveRequests: number;
  rescheduleRequests: number;
};

export type CanhBaoHocPhi = {
  id: number;
  code: string;
  fullName: string;
  phone: string;
  dueDate: string;
  amount: number;
  daysLeft: number;
};

export type NguonKhach = "WEB" | "ZALO" | "FACEBOOK" | "REFERRAL" | "OTHER";
export const tenNguonKhach: Record<NguonKhach, string> = {
  WEB: "Website",
  ZALO: "Zalo",
  FACEBOOK: "Facebook",
  REFERRAL: "Người quen giới thiệu",
  OTHER: "Khác",
};

const DAY = 86_400_000;
// Ngày DATE lưu theo UTC; so với 0h hôm nay giờ Việt Nam
export const soNgayDen = (iso: string) => {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  return Math.round((+new Date(iso.slice(0, 10)) - +new Date(today)) / DAY);
};
// Nhóm cảnh báo hạn đóng 50% học phí đợt 2
export const mucDenHan = (days: number) =>
  days < 0 ? ("over" as const) : days <= 3 ? ("d3" as const) : days <= 10 ? ("d10" as const) : null;
export const chuDenHan = (days: number) =>
  days < 0 ? `đã quá hạn ${-days} ngày` : days === 0 ? "hạn là hôm nay" : `còn ${days} ngày`;
export const mauDenHan = { over: "border-stop bg-stop/10", d3: "border-marking bg-marking/20", d10: "border-sign bg-mist" } as const;

export const day = (iso: string) => new Date(iso).toLocaleDateString("vi-VN", { timeZone: "UTC" });
export const when = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });

// Lịch hẹn gọi lại đến hạn hôm nay (hoặc đã quá hạn) theo ngày Việt Nam
const vnDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
export const denHanGoiLai = (iso: string | null) => !!iso && vnDay(new Date(iso)) <= vnDay(new Date());
export type AdminAvailability = Availability & { teacher: { id: number; user: { name: string } } };
