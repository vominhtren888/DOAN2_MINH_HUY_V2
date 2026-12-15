// Khóa 5 tài khoản TEST của seed trước khi mở production (đặt isActive=false, không xóa).
// Mặc định chỉ xem trước (--dry-run). Muốn khóa thật: thêm --apply.
// Chạy từ thư mục gốc, truyền DATABASE_URL ngay trong lệnh (script không đọc file .env):
//   DATABASE_URL="<chuỗi Direct Neon production>" node scripts/khoa-tai-khoan-test.mjs
//   DATABASE_URL="<...>" node scripts/khoa-tai-khoan-test.mjs --apply
// Từ chối chạy nếu chưa có ít nhất một ADMIN thật (không thuộc danh sách TEST) đang hoạt động.
import { PrismaClient } from '@prisma/client';

const TEST_EMAILS = [
  'admin@minhhuy.test',
  'tuvan@minhhuy.test',
  'ketoan@minhhuy.test',
  'giaovien@minhhuy.test',
  'test_hocvien@gmail.com',
];

const apply = process.argv.includes('--apply');
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Thiếu DATABASE_URL. Truyền trong lệnh, không ghi vào file.');
  process.exit(1);
}
// Chỉ in tên máy chủ, không in tên đăng nhập hay mật khẩu.
console.log(`Database: ${new URL(url).host}`);
console.log(apply ? 'Chế độ: --apply (SẼ KHÓA)' : 'Chế độ: --dry-run (chỉ xem, không ghi)');

const prisma = new PrismaClient({ datasources: { db: { url } } });
try {
  const adminThat = await prisma.user.count({
    where: { role: 'ADMIN', isActive: true, email: { notIn: TEST_EMAILS } },
  });
  if (adminThat === 0) {
    console.error('Chưa có ADMIN thật đang hoạt động. Tạo Admin thật ở /admin/users trước, rồi chạy lại.');
    process.exit(1);
  }
  const taiKhoan = await prisma.user.findMany({
    where: { email: { in: TEST_EMAILS } },
    select: { id: true, email: true, role: true, isActive: true },
    orderBy: { id: 'asc' },
  });
  for (const email of TEST_EMAILS) {
    const u = taiKhoan.find((x) => x.email === email);
    console.log(`${email}: ${!u ? 'không có' : u.isActive ? 'đang hoạt động -> sẽ khóa' : 'đã khóa'}`);
  }
  const canKhoa = taiKhoan.filter((u) => u.isActive).map((u) => u.id);
  if (!apply) {
    console.log(`Dry-run: ${canKhoa.length} tài khoản cần khóa. Thêm --apply để khóa thật.`);
  } else if (canKhoa.length) {
    const r = await prisma.user.updateMany({ where: { id: { in: canKhoa } }, data: { isActive: false } });
    console.log(`Đã khóa ${r.count} tài khoản.`);
  } else {
    console.log('Không còn tài khoản TEST nào đang hoạt động.');
  }
} finally {
  await prisma.$disconnect();
}
