// Dữ liệu thật của trung tâm. Chạy lại không ghi đè những gì đã sửa trong quản trị (update: {}).
import assert from 'node:assert';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const licenseClasses = [
  {
    code: 'B',
    name: 'Giấy phép lái xe hạng B',
    // CHỜ XÁC MINH: đối chiếu Điều 57 Luật 36/2024/QH15 bản gốc
    vehicles:
      'Ô tô chở người đến 8 chỗ (không kể chỗ người lái); ô tô tải đến 3.500 kg; kéo rơ moóc đến 750 kg',
    minAge: 18,
    validityYears: 10,
    trainingHoursManual: 196,
    trainingHoursAuto: 196,
    trainingKm: 950,
  },
  {
    code: 'C1',
    name: 'Giấy phép lái xe hạng C1',
    // CHỜ XÁC MINH: đối chiếu Điều 57 Luật 36/2024/QH15 bản gốc
    vehicles:
      'Ô tô tải trên 3.500 kg đến 7.500 kg; kéo rơ moóc đến 750 kg; các loại xe của hạng B',
    minAge: 18,
    validityYears: 10,
    trainingHoursManual: 237,
    trainingHoursAuto: 228,
    trainingKm: 1050,
  },
];

const tuition: Record<string, number> = { B: 16_500_000, C1: 18_500_000 };

// BR08: km khớp Thông tư 17/2026/TT-BXD (09/12/2026), giờ chốt 12/20/24. C1 chỉ số sàn (BR23)
const datRequirements = [
  { licenseClassCode: 'B', transmission: 'AUTO', minKm: 710, minHours: 12 },
  { licenseClassCode: 'B', transmission: 'MANUAL', minKm: 810, minHours: 20 },
  { licenseClassCode: 'C1', transmission: 'MANUAL', minKm: 825, minHours: 24 },
] as const;

const settings = {
  center_name: 'Trung tâm đào tạo lái xe ô tô Minh Huy',
  address: '20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau',
  hotline: '0813 005 590',
  working_hours: 'Linh hoạt, gọi trước khi đến',
  teacher: 'Lê Trần Gia Huy',
  intake_schedule: 'Ngày 1–15 hằng tháng',
  duration: '2,5–3 tháng',
  extra_practice_fee: '500000', // đ/giờ sa hình thêm, không bắt buộc
  legal_updated_at: '2026-12-08',
};

for (const data of licenseClasses) {
  await prisma.licenseClass.upsert({ where: { code: data.code }, update: {}, create: data });

  const total = tuition[data.code];
  const installments = [
    { order: 1, amount: total / 2, dueNote: 'Ngay khi đăng ký' },
    { order: 2, amount: total / 2, dueNote: 'Trước khi thi' },
  ];
  assert.equal(installments.reduce((sum, i) => sum + i.amount, 0), total);

  // BR23: C1 chỉ có số sàn
  for (const transmission of data.code === 'C1' ? (['MANUAL'] as const) : (['MANUAL', 'AUTO'] as const)) {
    await prisma.course.upsert({
      where: { licenseClassCode_transmission: { licenseClassCode: data.code, transmission } },
      update: {},
      create: {
        licenseClassCode: data.code,
        transmission,
        tuition: total,
        description: 'Học phí trọn gói, đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình',
        installments: { create: installments },
      },
    });
  }
}

for (const data of datRequirements) {
  const { licenseClassCode, transmission } = data;
  await prisma.datRequirement.upsert({
    where: { licenseClassCode_transmission: { licenseClassCode, transmission } },
    update: {},
    create: data,
  });
}

for (const [key, value] of Object.entries(settings)) {
  await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
}

// BR20, BR21: cấu hình đề theo quy định cũ và bộ đề cố định, dựng từ bộ 600 câu (id 1001..1600, chương 101..106).
// Mỗi đề theo ma trận: số câu mỗi chương (không tính câu điểm liệt) + 1 câu điểm liệt. Chọn vòng tròn theo số đề nên
// mọi câu đều được dùng đều, đề cuối của C1 tự lặp câu để đủ 35. Chạy lại không làm gì nếu hạng đã có bộ đề.
const examSpecs = {
  B: { questionCount: 30, durationMinutes: 20, passScore: 27, papers: 20, pick: { 101: 8, 102: 1, 103: 1, 104: 1, 105: 9, 106: 9 } },
  C1: { questionCount: 35, durationMinutes: 22, passScore: 32, papers: 18, pick: { 101: 10, 102: 1, 103: 2, 104: 1, 105: 10, 106: 10 } },
} as const;

function shuffled<T>(items: T[], seed: number) {
  let a = seed;
  const rand = () => ((a = (a + 0x6d2b79f5) | 0), ((Math.imul(a ^ (a >>> 15), 1 | a) ^ (a >>> 7)) >>> 0) / 4294967296);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const bank = await prisma.question.findMany({
  where: { id: { gte: 1001, lte: 1600 }, isActive: true },
  select: { id: true, isCritical: true, moduleId: true },
  orderBy: { id: 'asc' },
});
if (bank.length === 600) {
  const critical = bank.filter((q) => q.isCritical);
  for (const [code, spec] of Object.entries(examSpecs)) {
    const config = await prisma.examConfig.upsert({
      where: { licenseClassCode_effectiveFrom: { licenseClassCode: code, effectiveFrom: new Date('2026-01-01T00:00:00Z') } },
      update: {},
      create: {
        licenseClassCode: code,
        effectiveFrom: new Date('2026-01-01T00:00:00Z'),
        questionCount: spec.questionCount,
        criticalCount: 1,
        durationMinutes: spec.durationMinutes,
        passScore: spec.passScore,
      },
    });
    if (await prisma.examPaper.count({ where: { examConfigId: config.id } })) continue;
    for (let i = 0; i < spec.papers; i++) {
      const ids = [critical[i % critical.length].id];
      for (const [moduleId, k] of Object.entries(spec.pick)) {
        const pool = bank.filter((q) => !q.isCritical && q.moduleId === Number(moduleId));
        for (let j = 0; j < k; j++) ids.push(pool[(i * k + j) % pool.length].id);
      }
      assert.equal(new Set(ids).size, spec.questionCount, `Đề ${code} số ${i + 1} trùng câu hoặc thiếu câu`);
      await prisma.examPaper.create({
        data: {
          examConfigId: config.id,
          number: i + 1,
          questions: { create: shuffled(ids, i + 1).map((questionId, n) => ({ questionId, order: n + 1 })) },
        },
      });
    }
    console.log(`Đã tạo cấu hình đề và ${spec.papers} bộ đề hạng ${code}`);
  }
} else {
  console.log(`Bỏ qua bộ đề: Neon có ${bank.length}/600 câu (id 1001..1600)`);
}

// Tài khoản TEST, chỉ tạo khi .env có SEED_TEST_PASSWORD. Khóa hoặc bỏ biến này trước khi chạy thật.
// Gmail không cho dấu "_" nên địa chỉ học viên TEST không thể trùng người thật.
const testPassword = process.env.SEED_TEST_PASSWORD;
if (testPassword) {
  assert(testPassword.length >= 12, 'SEED_TEST_PASSWORD phải từ 12 ký tự');
  const passwordHash = await bcrypt.hash(testPassword, 12);
  const testUsers = [
    { role: 'ADMIN', email: 'admin@minhhuy.test', name: 'TEST - Quản trị' },
    { role: 'CONSULTANT', email: 'tuvan@minhhuy.test', name: 'TEST - Tư vấn' },
    { role: 'ACCOUNTANT', email: 'ketoan@minhhuy.test', name: 'TEST - Kế toán' },
    { role: 'TEACHER', email: 'giaovien@minhhuy.test', name: 'TEST - Giáo viên' },
    { role: 'STUDENT', email: 'test_hocvien@gmail.com', name: 'TEST - Học viên' },
  ] as const;
  for (const data of testUsers) {
    await prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: {
        ...data,
        passwordHash,
        studentProfile: data.role === 'STUDENT' ? { create: {} } : undefined,
        teacherProfile: data.role === 'TEACHER' ? { create: {} } : undefined,
      },
    });
  }
  console.log(`Đã có ${testUsers.length} tài khoản TEST`);

  // Câu hỏi mẫu TEST: nội dung giả, không phải câu trong bộ đề thật. Không tạo cấu hình đề (Admin tự nhập).
  if (!(await prisma.question.count({ where: { content: { startsWith: '[TEST]' } } }))) {
    for (const chapter of [1, 2, 3]) {
      const module = await prisma.learningModule.create({ data: { title: `[TEST] Chương mẫu ${chapter}`, order: 100 + chapter } });
      for (let n = 1; n <= 10; n++) {
        const no = (chapter - 1) * 10 + n;
        const correct = no % 3;
        await prisma.question.create({
          data: {
            content: `[TEST] Câu mẫu số ${no}: câu hỏi thử nghiệm, đáp án đúng là đáp án ${correct + 1}.`,
            explanation: `[TEST] Câu mẫu, chỉ dùng để kiểm tra phần mềm.`,
            isCritical: n <= 2,
            moduleId: module.id,
            licenseClasses: { create: [{ licenseClassCode: 'B' }, { licenseClassCode: 'C1' }] },
            answers: { create: [0, 1, 2].map((order) => ({ order, content: `[TEST] Đáp án ${order + 1}`, isCorrect: order === correct })) },
          },
        });
      }
    }
    console.log('Đã tạo 30 câu hỏi TEST (6 câu điểm liệt)');
  }
}

console.log(
  `Seed xong: ${await prisma.licenseClass.count()} hạng, ${await prisma.course.count()} gói, ` +
    `${await prisma.feeInstallment.count()} đợt đóng, ${await prisma.datRequirement.count()} mốc DAT, ${await prisma.setting.count()} thiết lập`,
);
await prisma.$disconnect();
