import { grade, docCsv, chonCauHoi, docNhap, homNayVN } from './logic-de-thi.js';

describe('pickQuestions', () => {
  const pool = [
    ...Array.from({ length: 5 }, (_, i) => ({ id: i + 1, isCritical: true })),
    ...Array.from({ length: 40 }, (_, i) => ({ id: i + 100, isCritical: false })),
  ];

  it('đủ số câu, đúng số câu điểm liệt, không trùng', () => {
    const ids = chonCauHoi(pool, { questionCount: 30, criticalCount: 3 })!;
    expect(ids).toHaveLength(30);
    expect(new Set(ids).size).toBe(30);
    expect(ids.filter((id) => id < 100)).toHaveLength(3);
  });

  it('kho thiếu câu thì trả null', () => {
    expect(chonCauHoi(pool, { questionCount: 30, criticalCount: 6 })).toBeNull();
    expect(chonCauHoi(pool, { questionCount: 50, criticalCount: 5 })).toBeNull();
  });
});

describe('grade', () => {
  const ok = { isCritical: false, isCorrect: true };
  it('đủ điểm là đạt', () => {
    expect(grade([ok, ok, { isCritical: false, isCorrect: false }], 2)).toEqual({
      correctCount: 2,
      failedCritical: false,
      passed: true,
    });
  });
  it('sai câu điểm liệt là không đạt dù đủ điểm', () => {
    expect(grade([ok, ok, { isCritical: true, isCorrect: false }], 2)).toMatchObject({
      correctCount: 2,
      failedCritical: true,
      passed: false,
    });
  });
  it('thiếu điểm là không đạt', () => {
    expect(grade([ok], 2).passed).toBe(false);
  });
});

it('todayVN dùng giờ Việt Nam', () => {
  // 18:00 UTC ngày 28/02 là 01:00 ngày 01/03 ở Việt Nam
  expect(homNayVN(new Date('2027-02-28T18:00:00Z')).toISOString()).toBe(
    '2027-03-01T00:00:00.000Z',
  );
});

describe('CSV', () => {
  it('đọc ngoặc kép, dấu phẩy, xuống dòng trong ô, BOM, CRLF', () => {
    expect(docCsv('﻿a,"b,1","c ""x""\ny"\r\n1,2,3\n')).toEqual([
      ['a', 'b,1', 'c "x"\ny'],
      ['1', '2', '3'],
    ]);
  });

  const header =
    'hang,chuong,diem_liet,cau_hoi,dap_an_1,dap_an_2,dap_an_3,dap_an_4,dap_an_dung,giai_thich';

  it('nhập dòng hợp lệ', () => {
    const { rows, errors } = docNhap(
      `${header}\nB|C1,Chương TEST,x,Câu TEST?,A,B,,,2,Vì TEST`,
    );
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({
      classes: ['B', 'C1'],
      isCritical: true,
      answers: ['A', 'B'],
      correct: 1,
      explanation: 'Vì TEST',
    });
  });

  it('báo lỗi theo dòng: hạng A1, đáp án đúng trỏ vào ô trống, thiếu cột', () => {
    const { errors } = docNhap(
      `${header}\nA1,C,,Hỏi,A,B,,,1,\nB,C,,Hỏi,A,B,,,3,`,
    );
    expect(errors[0]).toMatch(/^Dòng 2: hạng/);
    expect(errors[1]).toMatch(/^Dòng 3: dap_an_dung/);
    expect(docNhap('hang,cau_hoi\nB,x').errors[0]).toMatch(/Thiếu cột/);
  });
});
