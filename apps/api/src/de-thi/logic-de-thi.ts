import { randomInt } from 'node:crypto';

// Thi thử chỉ cho hạng B và C1
export const HANG_THI = ['B', 'C1'] as const;

export function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// BR13: đề ngẫu nhiên không chia theo chương, chỉ đủ số câu điểm liệt. null = kho thiếu câu.
export function chonCauHoi(
  pool: { id: number; isCritical: boolean }[],
  config: { questionCount: number; criticalCount: number },
): number[] | null {
  const critical = shuffle(pool.filter((q) => q.isCritical));
  const normal = shuffle(pool.filter((q) => !q.isCritical));
  const normalCount = config.questionCount - config.criticalCount;
  if (critical.length < config.criticalCount || normal.length < normalCount)
    return null;
  return shuffle([
    ...critical.slice(0, config.criticalCount),
    ...normal.slice(0, normalCount),
  ]).map((q) => q.id);
}

// Sai một câu điểm liệt là không đạt, dù đủ điểm
export function grade(
  items: { isCritical: boolean; isCorrect: boolean }[],
  passScore: number,
) {
  const correctCount = items.filter((i) => i.isCorrect).length;
  const failedCritical = items.some((i) => i.isCritical && !i.isCorrect);
  return {
    correctCount,
    failedCritical,
    passed: correctCount >= passScore && !failedCritical,
  };
}

// Ngày theo giờ Việt Nam, dạng cột @db.Date (0 giờ UTC)
export const homNayVN = (now = new Date()) =>
  new Date(
    `${now.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })}T00:00:00Z`,
  );

// Nộp trễ vài giây vì mạng vẫn nhận; quá hạn này thì bỏ mọi câu trả lời gửi lên
export const GIA_HAN_NOP_MS = 2 * 60_000;
export const hanNopCua = (startedAt: Date, durationMinutes: number) =>
  new Date(startedAt.getTime() + durationMinutes * 60_000);

// CSV theo RFC 4180: dấu phẩy, ngoặc kép, "" là một dấu ngoặc kép, CRLF hoặc LF
export function docCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim()));
}

export const TIEU_DE_CSV = [
  'hang',
  'chuong',
  'diem_liet',
  'cau_hoi',
  'dap_an_1',
  'dap_an_2',
  'dap_an_3',
  'dap_an_4',
  'dap_an_dung',
  'giai_thich',
  'hinh_anh',
] as const;

export type DongNhap = {
  classes: string[];
  chapter: string;
  isCritical: boolean;
  content: string;
  answers: string[];
  correct: number; // vị trí trong answers, từ 0
  explanation: string | null;
  imageUrl: string | null;
};

// Kiểm tra cả file trước; có lỗi thì không nhập dòng nào
export function docNhap(text: string): {
  rows: DongNhap[];
  errors: string[];
} {
  const [header, ...lines] = docCsv(text);
  const col = (name: (typeof TIEU_DE_CSV)[number]) =>
    header?.findIndex((h) => h.trim().toLowerCase() === name) ?? -1;
  const missing = TIEU_DE_CSV.slice(0, 9).filter((name) => col(name) < 0);
  if (missing.length)
    return { rows: [], errors: [`Thiếu cột: ${missing.join(', ')}`] };
  if (!lines.length) return { rows: [], errors: ['File không có câu hỏi'] };
  if (lines.length > 2000)
    return { rows: [], errors: ['Mỗi lần nhập tối đa 2000 câu'] };

  const rows: DongNhap[] = [];
  const errors: string[] = [];
  lines.forEach((line, index) => {
    const get = (name: (typeof TIEU_DE_CSV)[number]) =>
      (line[col(name)] ?? '').trim();
    const at = `Dòng ${index + 2}`;
    const classes = [
      ...new Set(get('hang').toUpperCase().split(/[|;\s]+/).filter(Boolean)),
    ];
    const answers = [1, 2, 3, 4]
      .map((n) => get(`dap_an_${n}` as (typeof TIEU_DE_CSV)[number]))
      .filter(Boolean);
    const correct = Number(get('dap_an_dung')) - 1;
    const imageUrl = get('hinh_anh') || null;
    const problems = [
      !classes.length || classes.some((c) => !(HANG_THI as readonly string[]).includes(c))
        ? 'hạng chỉ được là B, C1 (nhiều hạng cách nhau bằng |)'
        : '',
      get('cau_hoi') ? '' : 'thiếu nội dung câu hỏi',
      get('chuong') ? '' : 'thiếu chương',
      answers.length >= 2 ? '' : 'cần ít nhất 2 đáp án',
      Number.isInteger(correct) && correct >= 0 && correct < answers.length
        ? ''
        : 'dap_an_dung phải là số thứ tự một đáp án có nội dung',
      imageUrl && !imageUrl.startsWith('https://')
        ? 'hinh_anh phải là đường dẫn https'
        : '',
    ].filter(Boolean);
    if (problems.length) errors.push(`${at}: ${problems.join('; ')}`);
    else
      rows.push({
        classes,
        chapter: get('chuong').slice(0, 200),
        isCritical: /^(1|x|có|co|true)$/i.test(get('diem_liet')),
        content: get('cau_hoi'),
        answers,
        correct,
        explanation: get('giai_thich') || null,
        imageUrl,
      });
  });
  return { rows, errors };
}
