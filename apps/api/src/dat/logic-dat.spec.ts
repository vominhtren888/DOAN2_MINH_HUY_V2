import { tienDoDat, dedupKey, chuanHoaDong, docThoiGian } from './logic-dat.js';

describe('parseTime', () => {
  it('không ghi múi giờ thì hiểu là giờ Việt Nam', () => {
    expect(docThoiGian('2026-12-20 08:00')?.toISOString()).toBe('2026-12-20T01:00:00.000Z');
    expect(docThoiGian('20/12/2026 08:00')?.toISOString()).toBe('2026-12-20T01:00:00.000Z');
    expect(docThoiGian('2026-12-20T08:00:00Z')?.toISOString()).toBe('2026-12-20T08:00:00.000Z');
  });

  it('chặn ngày giờ không có thật', () => {
    expect(docThoiGian('31/02/2026 08:00')).toBeNull();
    expect(docThoiGian('2026-12-20 24:00')).toBeNull();
    expect(docThoiGian('hôm qua')).toBeNull();
  });
});

describe('normalizeRow', () => {
  const row = (data: Record<string, string>) =>
    chuanHoaDong({ line: 2, data: { ma_ghi_danh: '1', bat_dau: '2026-12-20 08:00', ket_thuc: '2026-12-20 10:00', quang_duong_km: '35,5', ...data } });

  it('đổi km, phút sang mét, giây; thiếu phút thì lấy khoảng thời gian', () => {
    expect(row({})).toMatchObject({ distanceMeters: 35500, durationSeconds: 7200, nightSeconds: null });
    expect(row({ thoi_gian_phut: '90', ban_dem_phut: '30' })).toMatchObject({ durationSeconds: 5400, nightSeconds: 1800 });
  });

  it('báo lỗi theo dòng', () => {
    expect(row({ ket_thuc: '2026-12-20 07:00' })).toEqual({ line: 2, message: 'Giờ kết thúc phải sau giờ bắt đầu' });
    expect(row({ thoi_gian_phut: '200' })).toHaveProperty('message');
    expect(row({ ma_ghi_danh: '', email_hoc_vien: '' })).toHaveProperty('message');
  });
});

describe('dedupKey', () => {
  const v = { startedAt: new Date(0), endedAt: new Date(3600_000), distanceMeters: 1000, durationSeconds: 3600, nightSeconds: null };

  it('ưu tiên mã bản ghi nguồn, không có thì băm nội dung', () => {
    expect(dedupKey('1', 'R-9', 5, v)).toBe('1:ref:R-9');
    expect(dedupKey('1', null, 5, v)).toBe(dedupKey('1', null, 5, { ...v, nightSeconds: 60 }));
    expect(dedupKey('1', null, 5, v)).not.toBe(dedupKey('1', null, 6, v));
    expect(dedupKey('1', null, 5, v)).not.toBe(dedupKey('2', null, 5, v));
  });
});

describe('datProgress', () => {
  const req = { minKm: 710, minHours: 12, requiresNight: true };
  const s = (source: 'FILE' | 'MANUAL', verification: 'VERIFIED' | 'UNVERIFIED' | 'REJECTED', km: number, night: number | null = null) => ({
    source,
    verification,
    distanceMeters: km * 1000,
    durationSeconds: 3600,
    nightSeconds: night,
  });

  it('chỉ tính phiên nguồn file/API đã xác minh; nhập tay và chưa xác minh để riêng', () => {
    const p = tienDoDat([s('FILE', 'VERIFIED', 100), s('FILE', 'UNVERIFIED', 50), s('MANUAL', 'VERIFIED', 40), s('MANUAL', 'UNVERIFIED', 30), s('FILE', 'REJECTED', 999)], req);
    expect(p.counted).toMatchObject({ km: 100, hours: 1, kmPercent: 14, night: 'NO_DATA', done: false });
    expect(p.totals.syncedUnverified.distanceMeters).toBe(50_000);
    expect(p.totals.manualVerified.distanceMeters).toBe(40_000);
    expect(p.totals.manualUnverified.distanceMeters).toBe(30_000);
  });

  it('đủ km, giờ và có giờ ban đêm thì đạt', () => {
    const sessions = Array.from({ length: 12 }, (_, i) => s('FILE', 'VERIFIED', 60, i === 0 ? 600 : 0));
    expect(tienDoDat(sessions, req).counted).toMatchObject({ kmPercent: 100, hoursPercent: 100, night: 'DONE', done: true });
    expect(tienDoDat(sessions.map((x) => ({ ...x, nightSeconds: 0 })), req).counted.night).toBe('MISSING');
  });
});
