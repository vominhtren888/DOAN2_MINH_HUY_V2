// Đặt cùng một mật khẩu cho mọi tài khoản (CHỈ dùng cho DB test/demo).
// Chạy từ thư mục gốc: MAT_KHAU_MOI='...' node --env-file=apps/api/.env scripts/dat-mat-khau-tat-ca-tai-khoan.mjs
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const matKhau = process.env.MAT_KHAU_MOI;
if (!matKhau || matKhau.length < 8 || matKhau.length > 72) {
  console.error('Thiếu MAT_KHAU_MOI (8 đến 72 ký tự)');
  process.exit(1);
}
const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash(matKhau, 12);
const { count } = await prisma.user.updateMany({ data: { passwordHash } });
console.log(`Đã đổi mật khẩu cho ${count} tài khoản`);
await prisma.$disconnect();
