import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Ip,
  Logger,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { phamViGhiDanh } from '../ghi-danh/ghi-danh.controller.js';
import { daCauHinhMail, guiMail } from '../mail.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DOI_TUONG = ['ALL', 'ROLE', 'CLASS', 'STUDENTS'] as const;

class GuiDto {
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(5_000)
  body!: string;

  // TEACHER chỉ được STUDENTS (học viên mình phụ trách)
  @IsIn(DOI_TUONG)
  target!: (typeof DOI_TUONG)[number];

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsInt()
  classId?: number;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  enrollmentIds?: number[];

  @IsOptional()
  @IsBoolean()
  email?: boolean;
}

const SO_NGUOI_NHAN_TOI_DA = 5000;

@Controller('api/notifications')
export class ThongBaoController {
  private readonly logger = new Logger('Notifications');

  constructor(private readonly prisma: PrismaService) {}

  // Hộp thư của người đang đăng nhập (mọi vai trò)
  @Get('me')
  async cuaToi(@NguoiHienTai() user: NguoiDangNhap) {
    const [rows, unread] = await Promise.all([
      this.prisma.notificationRecipient.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          readAt: true,
          createdAt: true,
          notification: {
            select: { id: true, title: true, body: true, createdBy: { select: { name: true, role: true } } },
          },
        },
      }),
      this.soChuaDoc(user),
    ]);
    return { unread: unread.count, rows };
  }

  @Get('unread-count')
  async soChuaDoc(@NguoiHienTai() user: NguoiDangNhap) {
    return { count: await this.prisma.notificationRecipient.count({ where: { userId: user.id, readAt: null } }) };
  }

  // Chỉ dòng của chính mình: id của người khác không khớp gì, trả 204 như nhau
  @Post(':id/read')
  @HttpCode(204)
  async doc(@NguoiHienTai() user: NguoiDangNhap, @Param('id', ParseIntPipe) id: number) {
    await this.prisma.notificationRecipient.updateMany({
      where: { notificationId: id, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
  }

  @Post('read-all')
  @HttpCode(204)
  async docTatCa(@NguoiHienTai() user: NguoiDangNhap) {
    await this.prisma.notificationRecipient.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
  }

  // Danh sách để chọn người nhận: Admin chọn lớp, giáo viên chọn học viên đang phụ trách
  @VaiTro('ADMIN', 'TEACHER')
  @Get('targets')
  async doiTuong(@NguoiHienTai() user: NguoiDangNhap) {
    const [classes, students] = await Promise.all([
      user.role === 'ADMIN'
        ? this.prisma.trainingClass.findMany({ orderBy: { startDate: 'desc' }, select: { id: true, code: true, name: true } })
        : [],
      this.prisma.enrollment.findMany({
        where: user.role === 'ADMIN' ? { status: 'STUDYING' } : phamViGhiDanh(user),
        orderBy: { id: 'desc' },
        select: { id: true, student: { select: { user: { select: { name: true } } } } },
      }),
    ]);
    return { classes, students: students.map((s) => ({ id: s.id, name: s.student.user.name })) };
  }

  // Thông báo đã gửi: Admin xem hết, giáo viên chỉ của mình
  @VaiTro('ADMIN', 'TEACHER')
  @Get('sent')
  async daGui(@NguoiHienTai() user: NguoiDangNhap) {
    const rows = await this.prisma.notification.findMany({
      where: user.role === 'ADMIN' ? {} : { createdById: user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        title: true,
        createdAt: true,
        createdBy: { select: { name: true } },
        recipients: { select: { readAt: true, emailStatus: true } },
      },
    });
    return rows.map(({ recipients, ...n }) => ({
      ...n,
      recipients: recipients.length,
      read: recipients.filter((r) => r.readAt).length,
      emailSent: recipients.filter((r) => r.emailStatus === 'SENT').length,
      emailFailed: recipients.filter((r) => r.emailStatus === 'FAILED').length,
    }));
  }

  @VaiTro('ADMIN', 'TEACHER')
  @Post()
  async gui(@NguoiHienTai() user: NguoiDangNhap, @Body() dto: GuiDto, @Ip() ip: string) {
    const userIds = await this.nguoiNhan(user, dto);
    if (!userIds.length) throw new BadRequestException('Không có người nhận nào');
    if (userIds.length > SO_NGUOI_NHAN_TOI_DA) throw new BadRequestException(`Tối đa ${SO_NGUOI_NHAN_TOI_DA} người nhận mỗi lần`);
    const email = !!dto.email && daCauHinhMail();
    const notification = await this.prisma.$transaction(async (tx) => {
      const row = await tx.notification.create({
        data: { title: dto.title, body: dto.body, createdById: user.id },
        select: { id: true },
      });
      await tx.notificationRecipient.createMany({
        data: userIds.map((userId) => ({ notificationId: row.id, userId, emailStatus: email ? 'PENDING' : 'SKIPPED' })),
      });
      await ghiNhatKy(tx, {
        actorId: user.id,
        action: 'SEND_NOTIFICATION',
        entity: 'Notification',
        entityId: row.id,
        ip,
        after: { target: dto.target, role: dto.role, classId: dto.classId, recipients: userIds.length, email },
      });
      return row;
    });
    // Gửi email sau khi đã lưu, không chặn phản hồi; kết quả ghi vào từng người nhận
    if (email) void this.guiMail(notification.id, dto.title, dto.body);
    return { id: notification.id, recipients: userIds.length, email: email ? 'PENDING' : 'SKIPPED' };
  }

  private async nguoiNhan(user: NguoiDangNhap, dto: GuiDto): Promise<number[]> {
    const active = { isActive: true };
    if (user.role === 'TEACHER') {
      if (dto.target !== 'STUDENTS' || !dto.enrollmentIds)
        throw new ForbiddenException('Giáo viên chỉ gửi cho học viên mình phụ trách');
      const ids = [...new Set(dto.enrollmentIds)];
      const mine = await this.prisma.enrollment.findMany({
        where: { AND: [{ id: { in: ids } }, phamViGhiDanh(user)] },
        select: { student: { select: { userId: true } } },
      });
      // Có một ID ngoài phạm vi là từ chối cả lần gửi
      if (mine.length !== ids.length) throw new ForbiddenException('Có học viên không do bạn phụ trách');
      return this.nguoiDungHoatDong(mine.map((e) => e.student.userId));
    }
    if (dto.target === 'ALL')
      return (await this.prisma.user.findMany({ where: active, select: { id: true } })).map((u) => u.id);
    if (dto.target === 'ROLE') {
      if (!dto.role) throw new BadRequestException('Chọn vai trò nhận');
      return (await this.prisma.user.findMany({ where: { ...active, role: dto.role }, select: { id: true } })).map((u) => u.id);
    }
    const enrollments = await this.prisma.enrollment.findMany({
      where:
        dto.target === 'CLASS'
          ? { classId: dto.classId ?? -1, status: { notIn: ['DROPPED'] } }
          : { id: { in: dto.enrollmentIds ?? [] } },
      select: { student: { select: { userId: true } } },
    });
    return this.nguoiDungHoatDong(enrollments.map((e) => e.student.userId));
  }

  private async nguoiDungHoatDong(ids: number[]) {
    const rows = await this.prisma.user.findMany({ where: { id: { in: [...new Set(ids)] }, isActive: true }, select: { id: true } });
    return rows.map((u) => u.id);
  }

  // shortcut: gửi lần lượt trong tiến trình API, mất khi khởi động lại; dùng hàng đợi khi số người nhận lớn
  private async guiMail(notificationId: number, title: string, body: string) {
    const rows = await this.prisma.notificationRecipient.findMany({
      where: { notificationId, emailStatus: 'PENDING' },
      select: { userId: true, user: { select: { email: true } } },
    });
    const text = `${body}\n\nXem trong hệ thống: ${process.env.WEB_URL ?? 'http://localhost:3000'}/login`;
    for (const r of rows) {
      const where = { notificationId_userId: { notificationId, userId: r.userId } };
      try {
        await guiMail(r.user.email, `${title} - Lái xe Minh Huy`, text);
        await this.prisma.notificationRecipient.update({ where, data: { emailStatus: 'SENT', emailSentAt: new Date() } });
      } catch (error) {
        // Không ghi địa chỉ email vào log
        this.logger.warn(`Gửi email thông báo ${notificationId} thất bại`);
        await this.prisma.notificationRecipient
          .update({ where, data: { emailStatus: 'FAILED', emailError: String(error).slice(0, 300) } })
          .catch(() => undefined);
      }
    }
  }
}

