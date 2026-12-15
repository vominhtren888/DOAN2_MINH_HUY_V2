import type { Prisma } from '@prisma/client';

// Bản chụp JSON thuần của DTO để ghi vào nhật ký (bỏ prototype lớp, bỏ trường undefined)
export function chupJson(dto: object): Prisma.InputJsonObject {
  return JSON.parse(JSON.stringify(dto)) as Prisma.InputJsonObject;
}
