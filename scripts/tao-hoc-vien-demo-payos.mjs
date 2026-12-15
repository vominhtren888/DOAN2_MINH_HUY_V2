// Tạo 1 học viên TEST chờ kích hoạt (đã duyệt hồ sơ, Đợt 1 = 2.000đ) để demo PayOS thật. Idempotent; không đụng học viên khác.
// Chạy từ thư mục gốc: node --env-file=apps/api/.env scripts/tao-hoc-vien-demo-payos.mjs
// GHI LÊN DATABASE cục bộ. Cần DATABASE_URL, SEED_TEST_PASSWORD (>= 12 ký tự).
import assert from 'node:assert';
import { createCipheriv, createHmac, randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const mk = process.env.SEED_TEST_PASSWORD;
assert(mk && mk.length >= 12, 'Thiếu SEED_TEST_PASSWORD (>= 12 ký tự)');
const EMAIL = 'demo_payos@gmail.com';
const MA = 'DEMO-PAYOS-01';
const DOT1 = 2000;
const khoa = (ten) => { const v = Buffer.from(process.env[ten] ?? '', 'base64'); return v.length === 32 ? v : randomBytes(32); };
const iv = randomBytes(12);
const enc = (() => { const ci = createCipheriv('aes-256-gcm', khoa('NATIONAL_ID_ENC_KEY'), iv); const d = Buffer.concat([ci.update('TEST-' + MA, 'utf8'), ci.final()]); return Buffer.concat([iv, ci.getAuthTag(), d]).toString('base64'); })();
const hash = createHmac('sha256', khoa('NATIONAL_ID_HMAC_KEY')).update('TEST-' + MA).digest('hex');

const prisma = new PrismaClient();
try {
  const course = await prisma.course.findFirstOrThrow({ where: { licenseClassCode: 'B', transmission: 'AUTO' }, include: { installments: true } });
  assert(course.tuition > DOT1, 'Học phí gói phải lớn hơn Đợt 1');
  const user = await prisma.user.upsert({
    where: { email: EMAIL }, update: { isActive: true },
    create: { email: EMAIL, name: 'TEST - Học viên demo PayOS', role: 'STUDENT', passwordHash: await bcrypt.hash(mk, 12), studentProfile: { create: {} } },
    include: { studentProfile: true },
  });
  const sp = user.studentProfile ?? (await prisma.studentProfile.create({ data: { userId: user.id } }));
  const data = {
    fullName: 'TEST - Học viên demo PayOS', birthDate: new Date('2000-01-01T00:00:00Z'), phone: '0900000099', email: EMAIL,
    nationalIdEnc: enc, nationalIdHash: hash, address: '[TEST] Chưa cập nhật', consentAt: new Date(),
    feeSchedule: [DOT1, course.tuition - DOT1], courseId: course.id, status: 'APPROVED',
    note: '[TEST] Học viên demo thanh toán PayOS thật 2.000đ',
  };
  const reg = await prisma.registration.upsert({ where: { code: MA }, update: { feeSchedule: data.feeSchedule, status: 'APPROVED' }, create: { code: MA, ...data } });
  await prisma.enrollment.upsert({ where: { registrationId: reg.id }, update: {}, create: { registrationId: reg.id, studentId: sp.id } });
  const daDong = await prisma.payment.count({ where: { registrationId: reg.id, status: 'PAID' } });
  console.log(`Hồ sơ ${MA} (id ${reg.id}), đợt: ${data.feeSchedule.join(' + ')}, giao dịch đã thu: ${daDong}`);
} finally { await prisma.$disconnect(); }
