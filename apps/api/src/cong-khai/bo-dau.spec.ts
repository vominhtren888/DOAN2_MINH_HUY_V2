import { boDau } from './bo-dau.js';

describe('boDau', () => {
  it('bỏ dấu, đổi đ thành d, hạ chữ thường', () => {
    expect(boDau('Luật Giao Thông Đường Bộ')).toBe('luat giao thong duong bo');
    expect(boDau('ĐÈN BÁO')).toBe('den bao');
  });

  it('chuỗi viết tổ hợp và dựng sẵn cho cùng kết quả', () => {
    expect(boDau('Hạng')).toBe(boDau('Hạng'));
  });

  it('giữ nguyên chữ không dấu', () => {
    expect(boDau('hang b 2026')).toBe('hang b 2026');
  });
});
