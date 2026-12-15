// Tạo tài khoản giáo viên Đỗ Tấn Huỳnh, phân công 4 học viên, thêm 1 lịch thực hành mẫu cho mỗi người. Idempotent.
// Chạy từ thư mục gốc: node --env-file=apps/api/.env scripts/import-giao-vien-va-gan-hoc-vien.mjs
// Cần DATABASE_URL, SEED_TEST_PASSWORD (>= 12 ký tự). Phải chạy sau import-hoc-vien-khoa-231-232-234.mjs.
import assert from 'node:assert';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const matKhau = process.env.SEED_TEST_PASSWORD;
assert(matKhau && matKhau.length >= 12, 'Thiếu SEED_TEST_PASSWORD hoặc ngắn hơn 12 ký tự');
assert(process.env.DATABASE_URL, 'Thiếu DATABASE_URL');

const GV = { email: 'do_tan_huynh@minhhuy.test', name: 'Đỗ Tấn Huỳnh' };
// Mã hồ sơ do script import học viên sinh ra (IMP-K<khóa>-<STT trong danh sách 49 người>)
const HOC_VIEN = [
  { ten: 'Nguyễn Quốc Luân', ma: 'IMP-K231-13', ngay: '2026-12-21' },
  { ten: 'Lê Hoàng Yên', ma: 'IMP-K232-16', ngay: '2026-12-22' },
  { ten: 'Trần Chí Cường', ma: 'IMP-K232-17', ngay: '2026-12-23' },
  { ten: 'Phạm Văn Thịnh', ma: 'IMP-K234-35', ngay: '2026-12-24' },
];
const GHI_CHU_LICH = '[TEST] Lịch thực hành mẫu để demo, Admin có thể hủy hoặc sửa';

const prisma = new PrismaClient();
try {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN', isActive: true }, orderBy: { id: 'asc' } });
  assert(admin, 'Cần một ADMIN đang hoạt động để ghi người phân công và người tạo lịch');

  let user = await prisma.user.findUnique({ where: { email: GV.email }, include: { teacherProfile: true } });
  if (!user) {
    user = await prisma.user.create({
      data: { email: GV.email, name: GV.name, role: 'TEACHER', isActive: true, passwordHash: await bcrypt.hash(matKhau, 12), teacherProfile: { create: { note: '[TEST] Giáo viên tạo từ danh sách khóa 231, 232, 234' } } },
      include: { teacherProfile: true },
    });
    console.log(`Đã tạo giáo viên ${GV.name}`);
  }
  assert(user.role === 'TEACHER' && user.teacherProfile, `${GV.email} đã tồn tại nhưng không phải giáo viên`);
  const gvId = user.teacherProfile.id;

  for (const hv of HOC_VIEN) {
    const enr = await prisma.enrollment.findFirst({
      where: { registration: { code: hv.ma, fullName: hv.ten } },
      include: { assignments: { where: { endedAt: null } } },
    });
    assert(enr, `Không thấy ghi danh ${hv.ten} (${hv.ma}); chạy script import học viên trước`);
    if (enr.assignments.some((a) => a.teacherId !== gvId)) {
      console.log(`${hv.ten}: đang có giáo viên khác phụ trách, bỏ qua (BR11: mỗi học viên một giáo viên)`);
      continue;
    }
    if (!enr.assignments.length) {
      await prisma.teacherAssignment.create({ data: { enrollmentId: enr.id, teacherId: gvId, assignedById: admin.id, reason: 'Theo danh sách khóa nạp từ file' } });
      console.log(`${hv.ten}: đã phân công`);
    }
    // Sửa ghi chú cũ do script import học viên ghi lúc chưa có tài khoản giáo viên
    const cu = '(chưa có tài khoản giáo viên)';
    const moi = '(đã phân công, tài khoản giáo viên có trong hệ thống)';
    const reg = await prisma.registration.findUnique({ where: { id: enr.registrationId }, select: { note: true } });
    if (reg?.note?.includes(cu)) await prisma.registration.update({ where: { id: enr.registrationId }, data: { note: reg.note.replace(cu, moi) } });
    const hoSo = await prisma.studentProfile.findUnique({ where: { id: enr.studentId }, select: { note: true } });
    if (hoSo?.note?.includes(cu)) await prisma.studentProfile.update({ where: { id: enr.studentId }, data: { note: hoSo.note.replace(cu, moi) } });
    const coLich = await prisma.practiceSchedule.findFirst({ where: { enrollmentId: enr.id, content: GHI_CHU_LICH } });
    if (!coLich) {
      // 08:00 đến 09:00 giờ Việt Nam (UTC+7); không gán xe để khỏi bịa dữ liệu xe
      await prisma.practiceSchedule.create({
        data: { enrollmentId: enr.id, teacherId: gvId, startsAt: new Date(`${hv.ngay}T01:00:00.000Z`), endsAt: new Date(`${hv.ngay}T02:00:00.000Z`), content: GHI_CHU_LICH, createdById: admin.id },
      });
      console.log(`${hv.ten}: đã tạo lịch mẫu ${hv.ngay}`);
    }
  }

  const [giaoVien, phanCong, lich, hocVien] = await Promise.all([
    prisma.user.count({ where: { email: GV.email, role: 'TEACHER', isActive: true } }),
    prisma.teacherAssignment.count({ where: { teacherId: gvId, endedAt: null } }),
    prisma.practiceSchedule.count({ where: { teacherId: gvId, content: GHI_CHU_LICH } }),
    prisma.enrollment.count({ where: { classId: { not: null }, student: { user: { role: 'STUDENT', isActive: true } }, registration: { code: { startsWith: 'IMP-K' } } } }),
  ]);
  console.log(`Kiểm tra: giáo viên hoạt động ${giaoVien}, học viên đang phụ trách ${phanCong}, lịch mẫu ${lich}, học viên có lớp ${hocVien}`);
} finally {
  await prisma.$disconnect();
}
