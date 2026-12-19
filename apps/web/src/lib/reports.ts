export type TheoThang = { month?: string; thang?: string; key: string | null; value: number };
export type Count = { key: string; value: number };

export type BaoCaoQuanTri = {
  from: string;
  admissions: { registrations: TheoThang[]; consultations: TheoThang[]; byStatus: Count[] };
  learning: { lessons: TheoThang[]; exams: TheoThang[]; enrollments: Count[] };
  practice: TheoThang[];
  dat: { km: TheoThang[]; sessions: { source: string; verification: string; value: number }[] };
  revenue: TheoThang[];
};

export type Dashboard = {
  admissions: { byStatus: Record<string, number>; newThisMonth: number; openConsultations: number } | null;
  finance: { revenueThisMonth: Record<string, number>; pendingPayos: number; debt: number; debtors: number } | null;
  training: { students: number; teachers: number; practiceThisMonth: number; datUnverified: number } | null;
};

export type DongBieuDo = { month: string } & Record<string, number | string>;

// Các tháng từ `from` tới tháng hiện tại (giờ Việt Nam), dạng YYYY-MM
export function soThangTu(from: string) {
  const start = new Date(new Date(from).getTime() + 7 * 3600_000);
  const now = new Date(Date.now() + 7 * 3600_000);
  const out: string[] = [];
  for (let d = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1); d <= now.getTime(); ) {
    const date = new Date(d);
    out.push(`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`);
    d = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
  }
  return out;
}

// Dòng (tháng, khóa, giá trị) thành bảng mỗi tháng một dòng, tháng thiếu điền 0
export function pivot(rows: TheoThang[], months: string[], keys: string[]): DongBieuDo[] {
  return months.map((month) => ({
    month: `${month.slice(5)}/${month.slice(2, 4)}`,
    ...Object.fromEntries(keys.map((k) => [k, rows.find((r) => (r.month ?? r.thang) === month && (r.key ?? "value") === k)?.value ?? 0])),
  }));
}

export const tenTrangThaiDangKy: Record<string, string> = {
  NEW: "Mới đăng ký",
  CONSULTED: "Đã tư vấn",
  DOCUMENTS_PENDING: "Chờ bổ sung hồ sơ",
  DOCUMENTS_RECEIVED: "Đã nhận đủ hồ sơ",
  APPROVED: "Đã duyệt",
  ASSIGNED: "Đã xếp lớp",
  REJECTED: "Từ chối",
  CANCELLED: "Đã hủy",
};

export const tenTrangThaiHocTap: Record<string, string> = {
  STUDYING: "Đang học",
  SUSPENDED: "Bảo lưu",
  COMPLETED: "Hoàn thành khóa",
  EXAMINING: "Đang thi",
  LICENSED: "Đã có bằng",
  DROPPED: "Nghỉ học",
};
