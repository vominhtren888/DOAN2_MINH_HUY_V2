// Tên 8 trạng thái hồ sơ (docs/DATABASE.md mục 11.2)
export const tenTrangThai = {
  NEW: "Mới đăng ký",
  CONSULTED: "Đã tư vấn",
  DOCUMENTS_PENDING: "Chờ bổ sung hồ sơ",
  DOCUMENTS_RECEIVED: "Đã nhận đủ hồ sơ",
  APPROVED: "Đã duyệt",
  ASSIGNED: "Đã xếp lớp",
  REJECTED: "Từ chối",
  CANCELLED: "Đã hủy",
} as const;

export type Status = keyof typeof tenTrangThai;

export type Course = { licenseClassCode: string; transmission: "MANUAL" | "AUTO" };

export const courseName = (c: Course) =>
  `Hạng ${c.licenseClassCode}, ${c.transmission === "AUTO" ? "số tự động" : "số sàn"}`;

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
