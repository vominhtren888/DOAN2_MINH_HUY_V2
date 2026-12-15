import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { WebhookData } from '@payos/node';
import { Prisma } from '@prisma/client';
import { ghiNhatKy } from '../nhat-ky.js';
import type { NguoiDangNhap } from '../xac-thuc/xac-thuc.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { xoaNhoNguoiDung } from '../xac-thuc/jwt.strategy.js';
import { balance, daKichHoat, soTienCanThu, soTienThuTay, lichDongPhi, type LuaChonThanhToan, gioPayos, soBienNhan } from './logic-thanh-toan.js';
import { KHOA_PAYOS, type KhachPayos } from './payos.js';

const PHUT_LIEN_KET = 15;

// Quyền theo bản ghi: Admin, kế toán xem hết; học viên chỉ hồ sơ của mình
export function phamViHoSo(user: NguoiDangNhap): Prisma.RegistrationWhereInput {
  if (user.role === 'ADMIN' || user.role === 'ACCOUNTANT') return {};
  if (user.role === 'STUDENT') return { enrollment: { student: { userId: user.id } } };
  throw new ForbiddenException();
}

export const truongGiaoDich = {
  id: true,
  orderCode: true,
  installment: true,
  amount: true,
  channel: true,
  status: true,
  checkoutUrl: true,
  createdAt: true,
  paidAt: true,
  recordedBy: { select: { name: true } },
} as const;

// Không có CCCD, ngày sinh, địa chỉ
const truongHoSo = {
  id: true,
  code: true,
  fullName: true,
  phone: true,
  status: true,
  feeSchedule: true,
  course: {
    select: {
      licenseClassCode: true,
      transmission: true,
      installments: { select: { order: true, amount: true, dueNote: true } },
    },
  },
  payments: { orderBy: { createdAt: 'desc' }, select: truongGiaoDich },
} as const;

type HoSo = Prisma.RegistrationGetPayload<{ select: typeof truongHoSo }>;

export function tomTat({ feeSchedule, course, payments, ...reg }: HoSo) {
  const plan = lichDongPhi(feeSchedule, course.installments);
  const b = balance(plan, payments);
  return {
    ...reg,
    course: { licenseClassCode: course.licenseClassCode, transmission: course.transmission },
    ...b,
    activated: daKichHoat(plan, payments),
    items: b.items.map((i) => ({ ...i, dueNote: course.installments.find((x) => x.order === i.installment)?.dueNote ?? null })),
    canPayFull: b.items.length > 0 && b.items.every((i) => !i.paid),
    payments,
  };
}

export type TienTaiQuay = {
  option?: LuaChonThanhToan;
  amount?: number;
  method: 'TIEN_MAT' | 'CHUYEN_KHOAN';
  receiptCode?: string;
  paidDate?: string; // YYYY-MM-DD, ngày thu thực tế (giờ Việt Nam)
  note?: string;
};

const xungDot = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034';

@Injectable()
export class ThanhToanService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(KHOA_PAYOS) private readonly payos: KhachPayos | null,
  ) {}

  danhSach(user: NguoiDangNhap, where: Prisma.RegistrationWhereInput = {}) {
    return this.prisma.registration
      .findMany({
        where: { AND: [phamViHoSo(user), where] },
        orderBy: { createdAt: 'desc' },
        take: 500, // shortcut: chưa phân trang; đủ cho quy mô một trung tâm
        select: truongHoSo,
      })
      .then((rows) => rows.map(tomTat));
  }

  async mot(user: NguoiDangNhap, id: number) {
    const reg = await this.prisma.registration.findFirst({
      where: { AND: [{ id }, phamViHoSo(user)] },
      select: truongHoSo,
    });
    // Học viên luôn nhận 403, để không dò được ID nào tồn tại
    if (!reg) throw user.role === 'STUDENT' ? new ForbiddenException() : new NotFoundException('Không có hồ sơ này');
    return reg;
  }

  async taoLienKet(user: NguoiDangNhap, registrationId: number, option: LuaChonThanhToan, ip: string) {
    if (!this.payos) throw new ServiceUnavailableException('Chưa cấu hình PayOS');
    const reg = await this.mot(user, registrationId);
    if (reg.status === 'CANCELLED' || reg.status === 'REJECTED') throw new BadRequestException('Hồ sơ đã hủy hoặc bị từ chối');
    const charge = soTienCanThu(lichDongPhi(reg.feeSchedule, reg.course.installments), reg.payments, option);
    if (typeof charge === 'string') throw new ConflictException(charge);

    // Còn link chưa hết hạn cho đúng đợt và số tiền thì dùng lại, tránh mở nhiều link cùng lúc
    const open = reg.payments.find(
      (p) =>
        p.channel === 'PAYOS' &&
        p.status === 'PENDING' &&
        p.checkoutUrl &&
        p.installment === charge.installment &&
        p.amount === charge.amount &&
        +p.createdAt > Date.now() - (PHUT_LIEN_KET - 1) * 60_000,
    );
    if (open) return { orderCode: open.orderCode, ...charge, checkoutUrl: open.checkoutUrl, qrCode: null };

    // Ghi PENDING trước (orderCode lấy từ sequence nên không trùng), rồi mới gọi PayOS
    const payment = await this.prisma.payment.create({
      data: { registrationId, ...charge, channel: 'PAYOS' },
      select: { id: true, orderCode: true },
    });
    const web = process.env.WEB_URL ?? 'http://localhost:3000';
    try {
      const link = await this.payos.paymentRequests.create({
        orderCode: payment.orderCode,
        amount: charge.amount,
        description: `HP ${payment.orderCode}`, // ngắn: giới hạn độ dài của PayOS CHỜ XÁC MINH
        returnUrl: `${web}/student/payments/result`,
        cancelUrl: `${web}/student/payments/cancel`,
        expiredAt: Math.floor(Date.now() / 1000) + PHUT_LIEN_KET * 60,
      });
      await this.prisma.$transaction(async (tx) => {
        await tx.payment.update({ where: { id: payment.id }, data: { checkoutUrl: link.checkoutUrl } });
        await ghiNhatKy(tx, {
          actorId: user.id,
          action: 'CREATE_PAYOS_LINK',
          entity: 'Payment',
          entityId: payment.id,
          ip,
          after: { registrationId, orderCode: payment.orderCode, ...charge },
        });
      });
      return { orderCode: payment.orderCode, ...charge, checkoutUrl: link.checkoutUrl, qrCode: link.qrCode };
    } catch {
      // Không có link thì học viên không trả được; webhook đến sau (nếu có) vẫn ghi nhận vì chỉ bỏ qua dòng đã PAID
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'CANCELLED' } });
      throw new BadGatewayException('Không tạo được link thanh toán, hãy thử lại sau');
    }
  }

  // Chỉ gọi với dữ liệu đã qua payos.webhooks.verify()
  apDungWebhook(data: WebhookData) {
    if (data.code !== '00') return { result: 'NOT_SUCCESS' };
    return this.ghiNhanDaTra({ ...data, source: 'webhook', webhookData: data as unknown as Prisma.InputJsonObject });
  }

  // Đối soát chủ động: hỏi thẳng PayOS (khóa ở server) rồi dùng chung ghiNhanDaTra với webhook,
  // nên cả hai cùng chạy cũng chỉ cộng tiền một lần. Phạm vi như trangThai: học viên người khác 403.
  async doiSoat(user: NguoiDangNhap, orderCode: number) {
    if (!this.payos) throw new ServiceUnavailableException('Chưa cấu hình PayOS');
    const payment = await this.prisma.payment.findFirst({
      where: { orderCode, registration: phamViHoSo(user) },
      select: { channel: true, status: true },
    });
    if (!payment) throw user.role === 'STUDENT' ? new ForbiddenException() : new NotFoundException();
    if (payment.channel !== 'PAYOS') throw new BadRequestException('Chỉ đối soát được giao dịch PayOS');
    let payosStatus: string | null = null;
    if (payment.status !== 'PAID') {
      let link;
      try {
        link = await this.payos.paymentRequests.get(orderCode);
      } catch {
        throw new BadGatewayException('Không hỏi được trạng thái từ PayOS, hãy thử lại sau');
      }
      payosStatus = link.status;
      if (link.status === 'PAID') {
        const giaoDich = link.transactions[0];
        await this.ghiNhanDaTra({
          orderCode,
          amount: link.amountPaid,
          reference: giaoDich?.reference,
          transactionDateTime: giaoDich?.transactionDateTime,
          source: 'sync',
          webhookData: link as unknown as Prisma.InputJsonObject,
        });
      }
    }
    return { ...(await this.trangThai(user, orderCode)), payosStatus };
  }

  // Một chỗ duy nhất ghi nhận tiền PayOS (webhook và đối soát). Có điều kiện nên chạy lặp không cộng hai lần.
  private async ghiNhanDaTra(d: {
    orderCode: number;
    amount: number;
    reference?: string;
    transactionDateTime?: string;
    source: 'webhook' | 'sync';
    webhookData: Prisma.InputJsonObject;
  }) {
    const ketQua: { result: string; registrationId?: number } = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { orderCode: d.orderCode } });
      const log = (action: string, after: Prisma.InputJsonObject) =>
        ghiNhatKy(tx, { actorId: null, action, entity: 'Payment', entityId: payment?.id ?? `order:${d.orderCode}`, after });
      if (!payment || payment.channel !== 'PAYOS') {
        await log('PAYOS_WEBHOOK_UNKNOWN_ORDER', { orderCode: d.orderCode, amount: d.amount });
        return { result: 'UNKNOWN_ORDER' };
      }
      if (d.amount < payment.amount) {
        // Không đổi trạng thái; kế toán xử lý tay
        await log('PAYOS_AMOUNT_MISMATCH', { orderCode: d.orderCode, expected: payment.amount, received: d.amount });
        return { result: 'AMOUNT_MISMATCH' };
      }
      // Có điều kiện: gửi lặp hoặc hai nguồn cùng chạy thì lần sau không khớp dòng nào, không ghi nhận hai lần
      const { count } = await tx.payment.updateMany({
        where: { id: payment.id, status: { not: 'PAID' } },
        data: {
          status: 'PAID',
          paidAt: gioPayos(d.transactionDateTime),
          transactionRef: d.reference,
          webhookData: d.webhookData,
        },
      });
      if (!count) return { result: 'ALREADY_PAID' };
      await log('PAYOS_PAID', { orderCode: d.orderCode, amount: d.amount, reference: d.reference ?? null, source: d.source });
      return { result: 'PAID', registrationId: payment.registrationId };
    });
    // Sau khi ghi xong mới xóa nhớ: học viên tải lại là vào học được ngay nếu đã đủ đợt 1
    if (ketQua.registrationId) await this.xoaNhoHocVien(ketQua.registrationId);
    return { result: ketQua.result };
  }

  private async xoaNhoHocVien(registrationId: number) {
    const e = await this.prisma.enrollment.findUnique({ where: { registrationId }, select: { student: { select: { userId: true } } } });
    if (e) xoaNhoNguoiDung(e.student.userId);
  }

  // Kế toán/Admin ghi nhận tiền thực nhận tại trung tâm. Có amount: thu lẻ đúng số tiền; không có: thu trọn đợt (option)
  async ghiTienMat(user: NguoiDangNhap, registrationId: number, dto: TienTaiQuay, ip: string) {
    const paidAt = dto.paidDate ? new Date(`${dto.paidDate}T12:00:00+07:00`) : new Date();
    if (Number.isNaN(+paidAt) || +paidAt > Date.now() + 86_400_000) throw new BadRequestException('Ngày thu không hợp lệ');
    try {
      // Serializable: bấm hai lần hoặc hai người ghi cùng lúc thì một lần bị từ chối
      const payment = await this.prisma.$transaction(
        async (tx) => {
          const reg = await tx.registration.findUnique({ where: { id: registrationId }, select: truongHoSo });
          if (!reg) throw new NotFoundException('Không có hồ sơ này');
          if (reg.status === 'CANCELLED' || reg.status === 'REJECTED')
            throw new BadRequestException('Hồ sơ đã hủy hoặc bị từ chối');
          const plan = lichDongPhi(reg.feeSchedule, reg.course.installments);
          const charge = dto.amount
            ? soTienThuTay(plan, reg.payments, dto.amount)
            : soTienCanThu(plan, reg.payments, dto.option ?? 'INSTALLMENT');
          if (typeof charge === 'string') throw new ConflictException(charge);
          const created = await tx.payment.create({
            data: {
              registrationId,
              ...charge,
              channel: 'CASH',
              status: 'PAID',
              paidAt,
              recordedById: user.id,
              transactionRef: dto.receiptCode || null,
            },
            select: truongGiaoDich,
          });
          await ghiNhatKy(tx, {
            actorId: user.id,
            action: 'RECORD_CASH_PAYMENT',
            entity: 'Payment',
            entityId: created.id,
            ip,
            after: {
              registrationId,
              ...charge,
              method: dto.method,
              paidAt: paidAt.toISOString(),
              ...(dto.receiptCode ? { receiptCode: dto.receiptCode } : {}),
              ...(dto.note ? { note: dto.note } : {}),
            },
          });
          return created;
        },
        { isolationLevel: 'Serializable' },
      );
      await this.xoaNhoHocVien(registrationId);
      return payment;
    } catch (error) {
      if (xungDot(error)) throw new ConflictException('Hồ sơ vừa được ghi nhận thu, hãy tải lại');
      throw error;
    }
  }

  // Hủy phiếu thu tại quầy (nhập nhầm): không xóa dòng, chỉ đổi CANCELLED kèm lý do trong nhật ký. Học viên có thể bị khóa lại nếu hết đủ đợt 1
  async huyPhieuThu(user: NguoiDangNhap, paymentId: number, reason: string, ip: string) {
    const registrationId = await this.prisma.$transaction(
      async (tx) => {
        const payment = await tx.payment.findUnique({ where: { id: paymentId } });
        if (!payment) throw new NotFoundException('Không có phiếu thu này');
        if (payment.channel !== 'CASH') throw new BadRequestException('Chỉ hủy được phiếu thu tại quầy; tiền PayOS đối soát với PayOS');
        const { count } = await tx.payment.updateMany({ where: { id: paymentId, status: 'PAID' }, data: { status: 'CANCELLED' } });
        if (!count) throw new ConflictException('Phiếu thu đã hủy hoặc chưa thanh toán');
        await ghiNhatKy(tx, {
          actorId: user.id,
          action: 'CANCEL_CASH_PAYMENT',
          entity: 'Payment',
          entityId: paymentId,
          ip,
          after: { registrationId: payment.registrationId, amount: payment.amount, installment: payment.installment, reason },
        });
        return payment.registrationId;
      },
      { isolationLevel: 'Serializable' },
    );
    await this.xoaNhoHocVien(registrationId);
    return { id: paymentId, status: 'CANCELLED' };
  }

  // Trang Return/Cancel URL: chỉ đọc database, không gọi PayOS, không tự xác nhận
  async trangThai(user: NguoiDangNhap, orderCode: number) {
    const payment = await this.prisma.payment.findFirst({
      where: { orderCode, registration: phamViHoSo(user) },
      select: { orderCode: true, installment: true, amount: true, channel: true, status: true, paidAt: true },
    });
    if (!payment) throw user.role === 'STUDENT' ? new ForbiddenException() : new NotFoundException();
    return payment;
  }

  async bienNhan(user: NguoiDangNhap, id: number) {
    const [payment, settings] = await Promise.all([
      this.prisma.payment.findFirst({
        where: { id, status: 'PAID', registration: phamViHoSo(user) },
        select: {
          ...truongGiaoDich,
          transactionRef: true,
          registration: { select: { code: true, fullName: true, course: { select: { licenseClassCode: true, transmission: true } } } },
        },
      }),
      this.prisma.setting.findMany({ where: { key: { in: ['center_name', 'address', 'hotline'] } } }),
    ]);
    if (!payment) throw user.role === 'STUDENT' ? new ForbiddenException() : new NotFoundException('Không có biên nhận này');
    return {
      number: soBienNhan(payment.orderCode),
      center: Object.fromEntries(settings.map((s) => [s.key, s.value])),
      ...payment,
    };
  }
}
