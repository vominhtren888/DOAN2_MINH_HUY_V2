import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma, type ReminderType } from '@prisma/client';
import { daCauHinhMail, guiMail } from '../mail.js';
import { balance, lichDongPhi } from '../thanh-toan/logic-thanh-toan.js';
import { PrismaService } from '../prisma/prisma.service.js';

const NGAY_MS = 86_400_000;
// Đang học: loại học viên nghỉ, bảo lưu, đã có bằng khỏi nhắc nợ
const DANG_HOC: Prisma.EnrollmentWhereInput = { status: { in: ['STUDYING', 'EXAMINING', 'COMPLETED'] } };
const ngayVN = (d: Date) => d.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
// 0h UTC của ngày hiện tại theo giờ VN (en-CA cho ra yyyy-mm-dd có số 0 đứng đầu; vi-VN không có)
export const homNayVN = () => new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }) + 'T00:00:00Z');

// Mốc nhắc học phí đợt 2: còn <= 3 ngày thì nhắc "3D", còn <= 10 ngày thì nhắc "10D". Bỏ lỡ một lần chạy vẫn nhắc bù.
export const loaiNhacHocPhi = (daysLeft: number): ReminderType | null =>
  daysLeft < 0 ? null : daysLeft <= 3 ? 'TUITION_50_DUE_3D' : daysLeft <= 10 ? 'TUITION_50_DUE_10D' : null;

@Injectable()
export class NhacNhoService {
  private readonly logger = new Logger('Reminders');

  constructor(private readonly prisma: PrismaService) {}

  @Cron('0 * * * *', { timeZone: 'Asia/Ho_Chi_Minh' })
  async chay() {
    try {
      const sent = (await this.lichHoc()) + (await this.hocPhi());
      if (sent) this.logger.log(`Đã gửi ${sent} nhắc nhở`);
      return sent;
    } catch (error) {
      this.logger.error(`Nhắc nhở lỗi: ${String(error)}`);
      throw error; // cron bỏ qua lỗi đã ghi log; run-now trả 500 thay vì "gửi mới 0"
    }
  }

  // Đợt 2 chưa đóng: còn <= 10 ngày hoặc quá hạn (cho bảng cảnh báo của kế toán); chỉ đọc, không gửi gì
  async canhBaoHocPhi() {
    const today = homNayVN();
    const rows = await this.prisma.registration.findMany({
      where: { installment2DueDate: { lte: new Date(+today + 10 * NGAY_MS) }, enrollment: { is: DANG_HOC }, status: { not: 'CANCELLED' } },
      select: {
        id: true,
        code: true,
        fullName: true,
        phone: true,
        installment2DueDate: true,
        feeSchedule: true,
        payments: { select: { installment: true, amount: true, status: true } },
        course: { select: { installments: { select: { order: true, amount: true } } } },
      },
      orderBy: { installment2DueDate: 'asc' },
      take: 500,
    });
    return rows.flatMap(({ installment2DueDate, feeSchedule, payments, course, ...r }) => {
      const second = balance(lichDongPhi(feeSchedule, course.installments), payments).items[1];
      if (!second || second.paid) return [];
      return [{ ...r, dueDate: installment2DueDate, amount: second.amount, daysLeft: Math.round((+installment2DueDate! - +today) / NGAY_MS) }];
    });
  }

  // Ghi reminder_logs trước; trùng (type, targetId, userId) thì bỏ qua nên chạy lại không gửi lần hai
  private async gui(type: ReminderType, targetId: number, userId: number, title: string, body: string) {
    const withMail = daCauHinhMail();
    let made: { notificationId: number; email: string } | undefined;
    try {
      made = await this.prisma.$transaction(async (tx) => {
        const log = await tx.reminderLog.create({ data: { type, targetId, userId }, select: { id: true } });
        const notification = await tx.notification.create({
          data: { title, body, recipients: { create: { userId, emailStatus: withMail ? 'PENDING' : 'SKIPPED' } } },
          select: { id: true },
        });
        await tx.reminderLog.update({ where: { id: log.id }, data: { notificationId: notification.id } });
        const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
        return { notificationId: notification.id, email: user?.email ?? '' };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return false;
      throw error;
    }
    if (withMail && made.email) await this.guiThu(made.email, title, body, { notificationId: made.notificationId, userId });
    return true;
  }

  private async guiThu(to: string, title: string, body: string, key: { notificationId: number; userId: number }) {
    const where = { notificationId_userId: key };
    try {
      await guiMail(to, `${title} - Lái xe Minh Huy`, body);
      await this.prisma.notificationRecipient.update({ where, data: { emailStatus: 'SENT', emailSentAt: new Date() } });
    } catch (error) {
      await this.prisma.notificationRecipient
        .update({ where, data: { emailStatus: 'FAILED', emailError: String(error).slice(0, 300) } })
        .catch(() => undefined);
    }
  }

  // Lịch thực hành trong 24 giờ tới: nhắc cả học viên và giáo viên
  private async lichHoc() {
    const now = new Date();
    const rows = await this.prisma.practiceSchedule.findMany({
      where: { status: { not: 'CANCELLED' }, startsAt: { gt: now, lte: new Date(+now + NGAY_MS) } },
      select: {
        id: true,
        startsAt: true,
        teacher: { select: { userId: true } },
        enrollment: { select: { student: { select: { userId: true } } } },
      },
    });
    let sent = 0;
    for (const s of rows) {
      const hour = s.startsAt.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
      const body = `Buổi thực hành lúc ${hour} ngày ${ngayVN(s.startsAt)}.`;
      for (const userId of [s.enrollment.student.userId, s.teacher.userId])
        if (await this.gui('SCHEDULE_UPCOMING', s.id, userId, 'Sắp đến giờ thực hành', body)) sent++;
    }
    return sent;
  }

  // Đợt 2 (50%) chưa đóng và còn <= 10 ngày đến hạn
  private async hocPhi() {
    const today = homNayVN();
    const rows = await this.prisma.registration.findMany({
      where: {
        installment2DueDate: { gte: today, lte: new Date(+today + 10 * NGAY_MS) },
        enrollment: { is: DANG_HOC },
        status: { not: 'CANCELLED' },
      },
      select: {
        id: true,
        installment2DueDate: true,
        feeSchedule: true,
        payments: { select: { installment: true, amount: true, status: true } },
        course: { select: { installments: { select: { order: true, amount: true } } } },
        enrollment: { select: { student: { select: { userId: true } } } },
      },
    });
    let sent = 0;
    for (const r of rows) {
      const due = r.installment2DueDate!;
      const type = loaiNhacHocPhi(Math.round((+due - +today) / NGAY_MS));
      const second = balance(lichDongPhi(r.feeSchedule, r.course.installments), r.payments).items[1];
      if (!type || !second || second.paid || !r.enrollment) continue;
      const body = `Học phí đợt 2 (${second.amount.toLocaleString('vi-VN')}đ) đến hạn ngày ${ngayVN(due)}.`;
      if (await this.gui(type, r.id, r.enrollment.student.userId, 'Nhắc đóng học phí đợt 2', body)) sent++;
    }
    return sent;
  }
}
