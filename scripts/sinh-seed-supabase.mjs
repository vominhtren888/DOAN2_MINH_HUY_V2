// Sinh supabase/seed.sql. Chạy từ thư mục gốc: node scripts/sinh-seed-supabase.mjs
// Cần scripts/data/questions-600.json và import_600_questions.sql (bộ 600 câu của Cục CSGT, không chứa dữ liệu học viên).
// Phần bộ đề lặp lại thuật toán của reference/apps-api-nestjs/prisma/seed.ts (BR20, BR21) nên kết quả giống bản cũ.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const questions = JSON.parse(readFileSync('scripts/data/questions-600.json', 'utf8'));
assert.equal(questions.length, 600);
const bank = questions.map((q) => ({ id: 1000 + q.number, isCritical: q.isCritical, moduleId: 100 + q.chapter }));

const bankSql = readFileSync('scripts/data/import_600_questions.sql', 'utf8')
  .split('\n')
  .filter((l) => l !== 'BEGIN;' && l !== 'COMMIT;' && !l.startsWith('UPDATE "questions" SET "isActive" = false'))
  .join('\n');

const q = (s) => `'${s.replaceAll("'", "''")}'`;
const out = [];
const add = (s = '') => out.push(s);

add(`-- supabase/seed.sql: SINH TỰ ĐỘNG bằng scripts/sinh-seed-supabase.mjs, không sửa tay.
-- Chạy sau mọi migration (supabase db reset). Tài khoản và dữ liệu giả đều ghi rõ [TEST].
-- Chạy bằng quyền chủ (bỏ qua RLS). Không có mật khẩu thật nào ở đây.
`);

add(`-- 1. Hạng bằng (chỉ B và C1) -- CHỜ XÁC MINH: đối chiếu Điều 57 Luật 36/2024/QH15 bản gốc
INSERT INTO license_classes (code, name, vehicles, "minAge", "validityYears", "trainingHoursManual", "trainingHoursAuto", "trainingKm") VALUES
 ('B', 'Giấy phép lái xe hạng B', 'Ô tô chở người đến 8 chỗ (không kể chỗ người lái); ô tô tải đến 3.500 kg; kéo rơ moóc đến 750 kg', 18, 10, 196, 196, 950),
 ('C1', 'Giấy phép lái xe hạng C1', 'Ô tô tải trên 3.500 kg đến 7.500 kg; kéo rơ moóc đến 750 kg; các loại xe của hạng B', 18, 10, 237, 228, 1050)
ON CONFLICT (code) DO NOTHING;
`);

add(`-- 2. Gói học (BR23: C1 chỉ số sàn) và 2 đợt đóng 50% (B 16.500.000đ, C1 18.500.000đ)
INSERT INTO courses (id, "licenseClassCode", transmission, tuition, description) VALUES
 (1, 'B', 'MANUAL', 16500000, 'Học phí trọn gói, đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình'),
 (2, 'B', 'AUTO', 16500000, 'Học phí trọn gói, đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình'),
 (3, 'C1', 'MANUAL', 18500000, 'Học phí trọn gói, đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình')
ON CONFLICT (id) DO NOTHING;
INSERT INTO fee_installments (id, "courseId", "order", amount, "dueNote") VALUES
 (1, 1, 1, 8250000, 'Ngay khi đăng ký'), (2, 1, 2, 8250000, 'Trước khi thi'),
 (3, 2, 1, 8250000, 'Ngay khi đăng ký'), (4, 2, 2, 8250000, 'Trước khi thi'),
 (5, 3, 1, 9250000, 'Ngay khi đăng ký'), (6, 3, 2, 9250000, 'Trước khi thi')
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('courses', 'id'), (SELECT MAX(id) FROM courses));
SELECT setval(pg_get_serial_sequence('fee_installments', 'id'), (SELECT MAX(id) FROM fee_installments));
`);

add(`-- 3. Mốc DAT (BR08): B tự động 710 km/12 giờ, B số sàn 810 km/20 giờ, C1 825 km/24 giờ; bắt buộc chạy đêm
INSERT INTO dat_requirements ("licenseClassCode", transmission, "minKm", "minHours", "requiresNight") VALUES
 ('B', 'AUTO', 710, 12, true), ('B', 'MANUAL', 810, 20, true), ('C1', 'MANUAL', 825, 24, true)
ON CONFLICT DO NOTHING;
`);

const settings = {
  center_name: 'Trung tâm đào tạo lái xe ô tô Minh Huy',
  address: '20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau',
  hotline: '0813 005 590',
  working_hours: 'Linh hoạt, gọi trước khi đến',
  teacher: 'Lê Trần Gia Huy',
  intake_schedule: 'Ngày 1–15 hằng tháng',
  duration: '2,5–3 tháng',
  extra_practice_fee: '400000',
  extra_practice_fee_b: '400000',
  extra_practice_fee_c1: '500000',
  legal_updated_at: '2026-12-08',
};
add('-- 4. Thiết lập hệ thống (extra_practice_fee_b: 400.000đ/giờ hạng B, extra_practice_fee_c1: 500.000đ/giờ hạng C1, không bắt buộc)');
add('INSERT INTO settings (key, value) VALUES\n' + Object.entries(settings).map(([k, v]) => ` (${q(k)}, ${q(v)})`).join(',\n') + '\nON CONFLICT (key) DO NOTHING;\n');

add('-- 5. Bộ 600 câu hỏi (id 1001..1600), 6 chương (id 101..106), đáp án và liên kết hạng B/C1');
add(bankSql.trim() + '\n');

// 6. Cấu hình đề và bộ đề (BR20, BR21)
const specs = {
  B: { id: 1, questionCount: 30, durationMinutes: 20, passScore: 27, papers: 20, pick: { 101: 8, 102: 1, 103: 1, 104: 1, 105: 9, 106: 9 } },
  C1: { id: 2, questionCount: 35, durationMinutes: 22, passScore: 32, papers: 18, pick: { 101: 10, 102: 1, 103: 2, 104: 1, 105: 10, 106: 10 } },
};
function shuffled(items, seed) {
  let a = seed;
  const rand = () => ((a = (a + 0x6d2b79f5) | 0), ((Math.imul(a ^ (a >>> 15), 1 | a) ^ (a >>> 7)) >>> 0) / 4294967296);
  const o = [...items];
  for (let i = o.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}
const critical = bank.filter((x) => x.isCritical);
const cfg = [], papers = [], paperQs = [];
let paperId = 0;
for (const [code, s] of Object.entries(specs)) {
  cfg.push(` (${s.id}, '${code}', '2026-01-01', ${s.questionCount}, 1, ${s.durationMinutes}, ${s.passScore})`);
  for (let i = 0; i < s.papers; i++) {
    const ids = [critical[i % critical.length].id];
    for (const [moduleId, k] of Object.entries(s.pick)) {
      const pool = bank.filter((x) => !x.isCritical && x.moduleId === Number(moduleId));
      for (let j = 0; j < k; j++) ids.push(pool[(i * k + j) % pool.length].id);
    }
    assert.equal(new Set(ids).size, s.questionCount, `Đề ${code} số ${i + 1} trùng câu hoặc thiếu câu`);
    paperId++;
    papers.push(` (${paperId}, ${s.id}, ${i + 1})`);
    shuffled(ids, i + 1).forEach((qid, n) => paperQs.push(` (${paperId}, ${qid}, ${n + 1})`));
  }
}
add('-- 6. Cấu hình đề (BR20: B 30 câu/20 phút/đạt 27; C1 35 câu/22 phút/đạt 32) và bộ đề cố định (BR21: B 20 đề, C1 18 đề)');
add('INSERT INTO exam_configs (id, "licenseClassCode", "effectiveFrom", "questionCount", "criticalCount", "durationMinutes", "passScore") VALUES\n' + cfg.join(',\n') + '\nON CONFLICT (id) DO NOTHING;');
add('INSERT INTO exam_papers (id, "examConfigId", number) VALUES\n' + papers.join(',\n') + '\nON CONFLICT (id) DO NOTHING;');
add('INSERT INTO exam_paper_questions ("paperId", "questionId", "order") VALUES\n' + paperQs.join(',\n') + '\nON CONFLICT DO NOTHING;');
for (const t of ['exam_configs', 'exam_papers']) add(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT MAX(id) FROM ${t}));`);
add();

// 7. Tài khoản [TEST], đủ 5 vai trò. passwordHash là chuỗi không hợp lệ nên không đăng nhập được;
// mật khẩu thật đi qua Supabase Auth ở Lệnh 2 (không ghi mật khẩu vào Git).
const testUsers = [
  ['ADMIN', 'admin@minhhuy.test', '[TEST] Quản trị'],
  ['CONSULTANT', 'tuvan@minhhuy.test', '[TEST] Tư vấn'],
  ['ACCOUNTANT', 'ketoan@minhhuy.test', '[TEST] Kế toán'],
  ['TEACHER', 'giaovien@minhhuy.test', '[TEST] Giáo viên'],
  ['STUDENT', 'test_hocvien@gmail.com', '[TEST] Học viên'],
];
add('-- 7. Tài khoản [TEST] cho 5 vai trò. passwordHash = chuỗi không hợp lệ (chưa đăng nhập được); Auth làm ở Lệnh 2');
add('INSERT INTO users (id, email, "passwordHash", name, role) VALUES\n' + testUsers.map(([r, e, n], i) => ` (${i + 1}, ${q(e)}, '!TEST-CHUA-DAT-MAT-KHAU', ${q(n)}, '${r}')`).join(',\n') + '\nON CONFLICT (id) DO NOTHING;');
add(`INSERT INTO teacher_profiles (id, "userId", note) VALUES (1, 4, '[TEST]') ON CONFLICT (id) DO NOTHING;
INSERT INTO student_profiles (id, "userId", note) VALUES (1, 5, '[TEST]') ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT MAX(id) FROM users));
SELECT setval(pg_get_serial_sequence('teacher_profiles', 'id'), (SELECT MAX(id) FROM teacher_profiles));
SELECT setval(pg_get_serial_sequence('student_profiles', 'id'), (SELECT MAX(id) FROM student_profiles));
`);

writeFileSync('supabase/seed.sql', out.join('\n'));
console.log('Đã ghi supabase/seed.sql', { dong: out.join('\n').split('\n').length, de: papers.length });
