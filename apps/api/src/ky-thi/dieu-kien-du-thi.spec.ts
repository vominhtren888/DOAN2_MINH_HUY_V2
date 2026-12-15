import { kiemTraDieuKien } from './dieu-kien-du-thi.js';

const base = {
  theoryDone: 7,
  theoryTotal: 10,
  mockPassed: true,
  datDone: true,
  simulationScore: 5,
  tuitionTotal: 18_500_000,
  tuitionDebt: 0,
  teacherReady: true,
};

describe('checkEligibility', () => {
  it('đủ cả 4 điều kiện và giáo viên xác nhận thì đạt (biên 70% và 5.0)', () => {
    expect(kiemTraDieuKien(base).allMet).toBe(true);
  });

  it('thiếu từng điều kiện thì không đạt', () => {
    expect(kiemTraDieuKien({ ...base, theoryDone: 6 }).theory.ok).toBe(false);
    expect(kiemTraDieuKien({ ...base, mockPassed: false }).theory.ok).toBe(false); // đủ bài học nhưng chưa đạt thi thử
    expect(kiemTraDieuKien({ ...base, datDone: false }).allMet).toBe(false);
    expect(kiemTraDieuKien({ ...base, simulationScore: 4.99 }).simulation.ok).toBe(false);
    expect(kiemTraDieuKien({ ...base, simulationScore: null }).allMet).toBe(false);
    expect(kiemTraDieuKien({ ...base, tuitionDebt: 9_250_000 }).tuition.ok).toBe(false);
    expect(kiemTraDieuKien({ ...base, teacherReady: false }).allMet).toBe(false);
  });

  it('chưa có bài học hoặc chưa có học phí thì không tính là đạt', () => {
    expect(kiemTraDieuKien({ ...base, theoryDone: 0, theoryTotal: 0 }).theory.ok).toBe(false);
    expect(kiemTraDieuKien({ ...base, tuitionTotal: 0 }).tuition.ok).toBe(false);
  });
});
