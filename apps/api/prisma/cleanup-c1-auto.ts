// BR23: xóa gói và mốc DAT "C1 số tự động" (không có trong pháp luật). Chạy một lần: node prisma/cleanup-c1-auto.ts
// Từ chối xóa nếu đã có hồ sơ đăng ký dùng gói này. Đợt đóng của gói tự xóa theo (onDelete: Cascade).
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const course = await prisma.course.findUnique({
  where: { licenseClassCode_transmission: { licenseClassCode: 'C1', transmission: 'AUTO' } },
  select: { id: true, _count: { select: { registrations: true } } },
});
if (course && course._count.registrations > 0) {
  console.error(`Dừng: ${course._count.registrations} hồ sơ đang dùng gói C1 số tự động. Xử lý các hồ sơ đó trước.`);
  process.exitCode = 1;
} else {
  if (course) await prisma.course.delete({ where: { id: course.id } });
  const dat = await prisma.datRequirement.deleteMany({ where: { licenseClassCode: 'C1', transmission: 'AUTO' } });
  console.log(`Đã xóa gói C1 AUTO: ${course ? 1 : 0}, mốc DAT C1 AUTO: ${dat.count}`);
}
await prisma.$disconnect();
