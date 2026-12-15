import type { RegistrationStatus, Role } from '@prisma/client';
import { randomInt } from 'node:crypto';

// docs/DATABASE.md mục 11.2: [trạng thái tới, chỉ Admin được chuyển]
const NEXT: Partial<
  Record<RegistrationStatus, [RegistrationStatus, boolean?][]>
> = {
  NEW: [['CONSULTED'], ['CANCELLED']],
  CONSULTED: [['DOCUMENTS_PENDING'], ['DOCUMENTS_RECEIVED'], ['CANCELLED']],
  DOCUMENTS_PENDING: [
    ['DOCUMENTS_RECEIVED'],
    ['REJECTED', true],
    ['CANCELLED'],
  ],
  DOCUMENTS_RECEIVED: [
    ['DOCUMENTS_PENDING'],
    ['APPROVED', true],
    ['REJECTED', true],
    ['CANCELLED'],
  ],
  // APPROVED -> ASSIGNED chỉ qua ghi danh (tạo enrollment cùng transaction)
  APPROVED: [['CANCELLED', true]],
};

export const trangThaiTiepTheo = (status: RegistrationStatus, role: Role) =>
  (NEXT[status] ?? [])
    .filter(([, adminOnly]) =>
      adminOnly ? role === 'ADMIN' : ['ADMIN', 'CONSULTANT'].includes(role),
    )
    .map(([to]) => to);

// Ngày hôm nay theo giờ Việt Nam, dạng cột DATE
export const today = () =>
  new Date(new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10));

// Giả định tạm (docs/KE-HOACH.md): chưa biết ngày dự thi nên lấy ngày khai giảng (hoặc hôm nay) + 2,5 tháng
export function duTuoi(birthDate: Date, minAge: number, start: Date) {
  const exam = new Date(start);
  exam.setUTCMonth(exam.getUTCMonth() + 2, exam.getUTCDate() + 15);
  const birthday = new Date(birthDate);
  birthday.setUTCFullYear(birthday.getUTCFullYear() + minAge);
  return birthday <= exam;
}

// Bỏ 0, O, 1, I để đọc qua điện thoại không nhầm
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const maDangKy = () =>
  'MH' +
  Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(
    '',
  );
