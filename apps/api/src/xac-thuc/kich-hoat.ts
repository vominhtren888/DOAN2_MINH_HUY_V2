import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { daKichHoat, lichDongPhi } from '../thanh-toan/logic-thanh-toan.js';
import { thuLai } from '../prisma/thu-lai.js';

// Học viên chưa đóng đủ đợt 1 chỉ được dùng các nhóm này: đăng nhập/hồ sơ cơ bản, học phí + PayOS, thông báo
const DUOC_PHEP = ['/api/auth/', '/api/payments/', '/api/notifications/'];
export const MA_CHO_KICH_HOAT = 'ACCOUNT_PENDING_ACTIVATION';

// Trạng thái kích hoạt nhớ 15 giây như JwtStrategy; ghi nhận thu tiền thì xóa ngay (xoaNhoKichHoat)
const THOI_GIAN_NHO_MS = process.env.NODE_ENV === 'test' ? 0 : 15_000;
const nho = new Map<number, { ok: boolean; het: number }>();
export const xoaNhoKichHoat = (userId: number) => nho.delete(userId);

const chon = {
  feeSchedule: true,
  course: { select: { installments: { select: { order: true, amount: true } } } },
  payments: { select: { installment: true, amount: true, status: true } },
} as const;
const dat = (r: { feeSchedule: number[]; course: { installments: { order: number; amount: number }[] }; payments: { installment: number | null; amount: number; status: PaymentStatus }[] }) =>
  daKichHoat(lichDongPhi(r.feeSchedule, r.course.installments), r.payments);

@Injectable()
export class KichHoatService {
  constructor(private readonly prisma: PrismaService) {}

  // Đã kích hoạt khi có ít nhất một hồ sơ (chưa hủy) đã đóng đủ đợt 1
  async daKichHoat(userId: number): Promise<boolean> {
    const hit = nho.get(userId);
    if (hit && hit.het > Date.now()) return hit.ok;
    const rows = await thuLai(() =>
      this.prisma.registration.findMany({
        where: { enrollment: { student: { userId } }, status: { notIn: ['CANCELLED', 'REJECTED'] } },
        select: chon,
      }),
    );
    const ok = rows.some(dat);
    nho.set(userId, { ok, het: Date.now() + THOI_GIAN_NHO_MS });
    return ok;
  }

  // Trong các ghi danh này, cái nào đã đóng đủ đợt 1 (giáo viên chỉ thấy, Admin chỉ xếp lịch cho học viên đã kích hoạt)
  async ghiDanh(enrollmentIds: number[], db: Prisma.TransactionClient = this.prisma) {
    const rows = await db.enrollment.findMany({
      where: { id: { in: enrollmentIds }, registration: { status: { notIn: ['CANCELLED', 'REJECTED'] } } },
      select: { id: true, registration: { select: chon } },
    });
    return new Set(rows.filter((r) => dat(r.registration)).map((r) => r.id));
  }
}

// Mặc định chặn: học viên chưa kích hoạt gọi route ngoài danh sách cho phép thì nhận 403 ACCOUNT_PENDING_ACTIVATION
@Injectable()
export class BaoVeKichHoat implements CanActivate {
  constructor(private readonly kichHoat: KichHoatService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (req.user?.role !== 'STUDENT') return true;
    const path = `${String(req.originalUrl ?? req.url).split('?')[0].replace(/\/+$/, '')}/`;
    if (DUOC_PHEP.some((p) => path.startsWith(p))) return true;
    if (await this.kichHoat.daKichHoat(req.user.id)) return true;
    throw new ForbiddenException({
      statusCode: 403,
      code: MA_CHO_KICH_HOAT,
      message: 'Tài khoản đang chờ kích hoạt: hoàn tất học phí Đợt 1 để mở chức năng học tập',
    });
  }
}
