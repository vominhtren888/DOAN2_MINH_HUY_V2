import type { Transmission } from "./api";

export type Vehicle = {
  id: number;
  plate: string;
  licenseClassCode: string;
  transmission: Transmission;
  isActive: boolean;
  note: string | null;
};

export type TrangThaiLich = "SCHEDULED" | "CONFIRMED" | "CANCELLED";
export type DiemDanh = "PRESENT" | "ABSENT" | "EXCUSED";
export type KetQuaKyNang = "NEEDS_PRACTICE" | "ACHIEVED";

export type BuoiThucHanh = {
  id: number;
  attendance: DiemDanh;
  startedAt: string | null;
  endedAt: string | null;
  content: string | null;
  comment: string | null;
  visibleToStudent: boolean;
  vehicle: { id: number; plate: string } | null;
  recordedBy: { name: string };
  createdAt: string;
  evaluations: { skill: string; result: KetQuaKyNang; comment: string | null }[];
};

// Khớp scheduleSelect của API driving-practice
export type Schedule = {
  id: number;
  startsAt: string;
  endsAt: string;
  content: string | null;
  status: TrangThaiLich;
  confirmedAt: string | null;
  enrollment: { id: number; student: { user: { name: string } } };
  teacher: { id: number; user: { name: string } };
  vehicle: { id: number; plate: string } | null;
  session: BuoiThucHanh | null;
};

export const tenTrangThaiLich: Record<TrangThaiLich, string> = {
  SCHEDULED: "Chờ giáo viên xác nhận",
  CONFIRMED: "Đã xác nhận",
  CANCELLED: "Đã hủy",
};

export const tenDiemDanh: Record<DiemDanh, string> = {
  PRESENT: "Có mặt",
  ABSENT: "Vắng",
  EXCUSED: "Vắng có phép",
};

export const tenKetQuaKyNang: Record<KetQuaKyNang, string> = {
  NEEDS_PRACTICE: "Cần luyện thêm",
  ACHIEVED: "Đạt",
};

const day = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const time = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
});

// "T7, 20/12/2026, 08:00 - 10:00"
export const slot = (start: string, end: string) =>
  `${day.format(new Date(start))}, ${time.format(new Date(start))} - ${time.format(new Date(end))}`;

export const minutes = (start: string | null, end: string | null) =>
  start && end ? Math.round((+new Date(end) - +new Date(start)) / 60000) : null;

// Giá trị cho <input type="datetime-local"> theo giờ máy người dùng
export const giaTriNhapCucBo = (iso: string) => {
  const d = new Date(iso);
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export const sapToi = (s: Schedule) => s.status !== "CANCELLED" && +new Date(s.endsAt) >= Date.now();

export type BuoiLyThuyet = {
  id: number;
  startsAt: string;
  endsAt: string;
  room: string | null;
  meetingUrl: string | null;
  content: string | null;
  status: TrangThaiLich;
  class: { id: number; code: string; name: string };
  teacher: { id: number; user: { name: string } };
};

// Giữ cả buổi đã hủy để người học, người dạy biết mà không đến; gần nhất lên đầu
export const lyThuyetSapToi = (rows: BuoiLyThuyet[]) =>
  rows.filter((b) => +new Date(b.endsAt) >= Date.now()).toReversed();
