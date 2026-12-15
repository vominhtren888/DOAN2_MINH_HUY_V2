import { balance, daKichHoat, soTienCanThu, soTienThuTay, lichDongPhi, gioPayos } from './logic-thanh-toan.js';

const B = [8_250_000, 8_250_000];
const paid = (installment: number | null, amount: number) => ({ installment, amount, status: 'PAID' as const });

describe('feePlan', () => {
  it('ưu tiên học phí chốt lúc đăng ký, không có thì lấy bảng đợt đóng của gói', () => {
    expect(lichDongPhi([9_250_000, 9_250_000], [])).toEqual([9_250_000, 9_250_000]);
    expect(lichDongPhi([], [{ order: 2, amount: 2 }, { order: 1, amount: 1 }])).toEqual([1, 2]);
  });
});

describe('chargeFor', () => {
  it('chưa đóng gì: đóng đủ hoặc đợt 1, số tiền lấy từ kế hoạch', () => {
    expect(soTienCanThu(B, [], 'FULL')).toEqual({ installment: null, amount: 16_500_000 });
    expect(soTienCanThu(B, [], 'INSTALLMENT')).toEqual({ installment: 1, amount: 8_250_000 });
  });

  it('đã đóng đợt 1: chỉ còn đợt 2, không cho đóng đủ', () => {
    expect(soTienCanThu(B, [paid(1, 8_250_000)], 'INSTALLMENT')).toEqual({ installment: 2, amount: 8_250_000 });
    expect(soTienCanThu(B, [paid(1, 8_250_000)], 'FULL')).toMatch(/đợt 2/);
  });

  it('đã đóng đủ hoặc giao dịch chưa thanh toán thì không tính là đã đóng', () => {
    expect(soTienCanThu(B, [paid(null, 16_500_000)], 'INSTALLMENT')).toBe('Đã đóng đủ học phí');
    expect(soTienCanThu(B, [{ installment: 1, amount: 8_250_000, status: 'PENDING' }], 'INSTALLMENT')).toEqual({
      installment: 1,
      amount: 8_250_000,
    });
  });
});

describe('balance', () => {
  it('tính đã đóng, còn nợ, trả thừa', () => {
    expect(balance(B, [paid(1, 8_250_000)])).toMatchObject({ total: 16_500_000, paid: 8_250_000, debt: 8_250_000, overpaid: 0 });
    expect(balance(B, [paid(1, 8_250_000), paid(1, 8_250_000), paid(2, 8_250_000)]).overpaid).toBe(8_250_000);
  });
});

describe('payosTime', () => {
  it('giờ PayOS là giờ Việt Nam', () => {
    expect(gioPayos('2026-12-20 08:15:00').toISOString()).toBe('2026-12-20T01:15:00.000Z');
  });
});

describe('đóng lẻ và mốc kích hoạt', () => {
  it('đóng thiếu đợt 1: giữ đúng số tiền, đợt 1 chưa đủ, công nợ còn lại', () => {
    const b = balance(B, [paid(1, 3_000_000)]);
    expect(b).toMatchObject({ paid: 3_000_000, debt: 13_500_000 });
    expect(b.items[0]).toMatchObject({ paid: false, paidAmount: 3_000_000 });
    expect(soTienCanThu(B, [paid(1, 3_000_000)], 'INSTALLMENT')).toEqual({ installment: 1, amount: 5_250_000 });
    expect(soTienCanThu(B, [paid(1, 3_000_000)], 'FULL')).toMatch(/đợt 1/);
  });

  it('kích hoạt khi PayOS + tiền mặt cộng dồn >= đợt 1; giao dịch chưa thanh toán, đã hủy không tính', () => {
    expect(daKichHoat(B, [])).toBe(false);
    expect(daKichHoat(B, [paid(1, 3_000_000)])).toBe(false);
    expect(daKichHoat(B, [paid(1, 3_000_000), paid(1, 5_250_000)])).toBe(true);
    expect(daKichHoat(B, [{ installment: 1, amount: 8_250_000, status: 'PENDING' }, { installment: 1, amount: 8_250_000, status: 'CANCELLED' }])).toBe(false);
    expect(daKichHoat(B, [paid(null, 16_500_000)])).toBe(true);
    expect(daKichHoat([], [])).toBe(true); // gói chưa có học phí thì không khóa
  });

  it('thu tay: không vượt công nợ, ghi vào đợt chưa đủ đầu tiên', () => {
    expect(soTienThuTay(B, [], 3_000_000)).toEqual({ installment: 1, amount: 3_000_000 });
    expect(soTienThuTay(B, [paid(1, 8_250_000)], 1_000_000)).toEqual({ installment: 2, amount: 1_000_000 });
    expect(soTienThuTay(B, [paid(1, 8_250_000)], 9_000_000)).toMatch(/vượt công nợ/);
    expect(soTienThuTay(B, [paid(null, 16_500_000)], 1_000)).toBe('Đã đóng đủ học phí');
  });
});
