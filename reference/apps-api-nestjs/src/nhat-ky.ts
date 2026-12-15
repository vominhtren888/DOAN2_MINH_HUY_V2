import type { Prisma } from '@prisma/client';

// audit_logs chỉ ghi thêm. Không đưa mật khẩu, CCCD, ngày sinh vào `after`.
export const ghiNhatKy = (
  db: Prisma.TransactionClient,
  entry: {
    actorId: number | null;
    action: string;
    entityId: number | string;
    ip?: string;
    after?: Prisma.InputJsonObject;
    entity?: string;
  },
) =>
  db.auditLog.create({
    data: { entity: 'User', ...entry, entityId: String(entry.entityId) },
  });
