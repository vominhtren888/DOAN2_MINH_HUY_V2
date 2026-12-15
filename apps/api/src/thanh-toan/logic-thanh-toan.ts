import type { PaymentStatus } from '@prisma/client';

export type LuaChonThanhToan = 'FULL' | 'INSTALLMENT';
type GiaoDichRutGon = { installment: number | null; amount: number; status: PaymentStatus };

// Học phí từng đợt chốt lúc đăng ký (registrations.feeSchedule); hồ sơ cũ chưa có thì lấy bảng đợt đóng của gói
export const lichDongPhi = (feeSchedule: number[], installments: { order: number; amount: number }[]) =>
  feeSchedule.length
    ? feeSchedule
    : installments.toSorted((a, b) => a.order - b.order).map((i) => i.amount);

// Tiền đã thu (PayOS + tiền mặt/chuyển khoản) cộng dồn rồi trừ lần lượt từng đợt; đóng lẻ thì đợt đó chưa "paid"
export function balance(plan: number[], payments: GiaoDichRutGon[]) {
  const paidTotal = payments.filter((p) => p.status === 'PAID').reduce((sum, p) => sum + p.amount, 0);
  const total = plan.reduce((sum, a) => sum + a, 0);
  let rest = paidTotal;
  const items = plan.map((amount, i) => {
    const paidAmount = Math.min(rest, amount);
    rest -= paidAmount;
    return { installment: i + 1, amount, paidAmount, paid: paidAmount >= amount };
  });
  return {
    total,
    paid: paidTotal,
    debt: Math.max(0, total - paidTotal),
    overpaid: Math.max(0, paidTotal - total), // thu thừa (vd webhook PayOS đến sau khi đã thu tiền mặt): kế toán đối soát
    items,
  };
}

// Mốc kích hoạt: đóng đủ đợt 1. Gói chưa có học phí thì không khóa
export const daKichHoat = (plan: number[], payments: GiaoDichRutGon[]) =>
  !plan.length || balance(plan, payments).items[0].paid;

// Số tiền do backend tính, không nhận từ client. FULL chỉ khi chưa đóng đồng nào.
export function soTienCanThu(plan: number[], payments: GiaoDichRutGon[], option: LuaChonThanhToan) {
  const { items, total } = balance(plan, payments);
  const next = items.find((i) => !i.paid);
  if (!plan.length) return 'Gói học chưa có học phí';
  if (!next) return 'Đã đóng đủ học phí';
  if (option === 'INSTALLMENT') return { installment: next.installment, amount: next.amount - next.paidAmount };
  if (items.some((i) => i.paidAmount > 0)) return `Đã đóng một phần, hãy đóng đợt ${next.installment}`;
  return { installment: null, amount: total };
}

// Kế toán nhập đúng số tiền thực nhận (đóng lẻ được), không vượt công nợ
export function soTienThuTay(plan: number[], payments: GiaoDichRutGon[], amount: number) {
  const { items, debt } = balance(plan, payments);
  const next = items.find((i) => !i.paid);
  if (!plan.length) return 'Gói học chưa có học phí';
  if (!next) return 'Đã đóng đủ học phí';
  if (amount > debt) return `Số tiền vượt công nợ còn lại (${debt}đ)`;
  return { installment: next.installment, amount };
}

// PayOS gửi "2026-12-20 08:15:00" theo giờ Việt Nam
export function gioPayos(text: string | undefined) {
  const date = text ? new Date(`${text.replace(' ', 'T')}+07:00`) : new Date(NaN);
  return Number.isNaN(+date) ? new Date() : date;
}

export const soBienNhan = (orderCode: number) => `BN-${orderCode}`;
