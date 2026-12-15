import { homNayVN, loaiNhacHocPhi } from './nhac-nho.service.js';

describe('tuitionReminderType', () => {
  it('chọn đúng mốc nhắc theo số ngày còn lại', () => {
    expect(loaiNhacHocPhi(11)).toBeNull();
    expect(loaiNhacHocPhi(10)).toBe('TUITION_50_DUE_10D');
    expect(loaiNhacHocPhi(4)).toBe('TUITION_50_DUE_10D');
    expect(loaiNhacHocPhi(3)).toBe('TUITION_50_DUE_3D');
    expect(loaiNhacHocPhi(0)).toBe('TUITION_50_DUE_3D');
    expect(loaiNhacHocPhi(-1)).toBeNull();
  });
});

describe('homNayVN', () => {
  it('luôn là ngày hợp lệ, 0h UTC (lỗi cũ: ngày/tháng 1 chữ số ra Invalid Date)', () => {
    const d = homNayVN();
    expect(Number.isNaN(+d)).toBe(false);
    expect(+d % 86_400_000).toBe(0);
  });
});
