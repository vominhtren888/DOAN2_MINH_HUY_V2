// Ghi nhận thu đủ Đợt 1 (tiền mặt, mã TEST-KICH-HOAT) cho học viên TEST (email @minhhuy.test hoặc hồ sơ import IMP-K...) để họ vào học được. Idempotent.
// Chạy từ thư mục gốc: node --env-file=apps/api/.env scripts/kich-hoat-hoc-vien-test.mjs
// GHI LÊN DATABASE (DATABASE_URL, mặc định PostgreSQL cục bộ): chỉ chạy khi người dùng đồng ý. Không dùng cho dữ liệu thật.
import assert from 'node:assert';
import { PrismaClient } from '@prisma/client';

assert(process.env.DATABASE_URL, 'Thiếu DATABASE_URL');
const MA = 'TEST-KICH-HOAT';
const prisma = new PrismaClient();
try {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN', isActive: true }, orderBy: { id: 'asc' } });
  assert(admin, 'Cần một ADMIN đang hoạt động để ghi người thu');
  const regs = await prisma.registration.findMany({
    where: { OR: [{ code: { startsWith: 'IMP-K' } }, { enrollment: { student: { user: { email: { endsWith: '@minhhuy.test' } } } } }], enrollment: { isNot: null }, status: { notIn: ['CANCELLED', 'REJECTED'] } },
    select: { id: true, code: true, feeSchedule: true, course: { select: { installments: { orderBy: { order: 'asc' }, select: { amount: true } } } }, payments: { select: { amount: true, status: true, transactionRef: true } } },
  });
  let them = 0;
  for (const r of regs) {
    const dot1 = (r.feeSchedule.length ? r.feeSchedule : r.course.installments.map((i) => i.amount))[0];
    if (!dot1) continue;
    const daDong = r.payments.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);
    if (daDong >= dot1) continue;
    await prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({ data: { registrationId: r.id, installment: 1, amount: dot1 - daDong, channel: 'CASH', status: 'PAID', paidAt: new Date(), recordedById: admin.id, transactionRef: MA } });
      await tx.auditLog.create({ data: { actorId: admin.id, action: 'RECORD_CASH_PAYMENT', entity: 'Payment', entityId: String(p.id), after: { registrationId: r.id, installment: 1, amount: dot1 - daDong, method: 'TIEN_MAT', note: '[TEST] Kích hoạt học viên test' } } });
    });
    them++;
    console.log(`${r.code}: đã ghi nhận ${dot1 - daDong}đ (đợt 1)`);
  }
  console.log(`Xong: ${them} hồ sơ TEST được kích hoạt, ${regs.length - them} hồ sơ đã đủ hoặc không có học phí`);
} finally {
  await prisma.$disconnect();
}
