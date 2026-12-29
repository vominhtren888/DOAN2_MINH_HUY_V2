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
  isNightSession?: boolean;
  confirmedAt: string | null;
  enrollment: {
    id: number;
    classId?: number | null;
    class?: { id: number; code: string; name: string; status: string } | null;
    student: { user: { name: string } };
  };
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

const THU_NGAN: Record<string, string> = {
  Sun: "CN",
  Mon: "Thứ 2",
  Tue: "Thứ 3",
  Wed: "Thứ 4",
  Thu: "Thứ 5",
  Fri: "Thứ 6",
  Sat: "Thứ 7",
};
const partsVn = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Ho_Chi_Minh",
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const layPhanGioVn = (iso: string) => {
  const m: Record<string, string> = {};
  for (const p of partsVn.formatToParts(new Date(iso))) m[p.type] = p.value;
  const hour = m.hour === "24" ? "00" : m.hour;
  return {
    thu: THU_NGAN[m.weekday] ?? m.weekday,
    ngay: `${m.day}/${m.month}/${m.year}`,
    gio: `${hour}:${m.minute}`,
  };
};

// "Thứ 6, 01/01/2027, 18:30 - 20:30" (cố định chuỗi, tránh lệch hydration giữa Node và Safari)
export const slot = (start: string, end: string) => {
  const s = layPhanGioVn(start);
  const e = layPhanGioVn(end);
  return `${s.thu}, ${s.ngay}, ${s.gio} - ${e.gio}`;
};

export const formatDateTimeVn = (iso: string) => {
  const p = layPhanGioVn(iso);
  return `${p.gio} ${p.ngay}`;
};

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
