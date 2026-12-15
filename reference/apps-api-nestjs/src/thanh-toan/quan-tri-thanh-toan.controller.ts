import { BadRequestException, Body, Controller, Get, Ip, NotFoundException, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { PaymentChannel, PaymentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { lichDongPhi, type LuaChonThanhToan } from './logic-thanh-toan.js';
import { ThanhToanDto } from './thanh-toan.controller.js';
import { truongGiaoDich, ThanhToanService } from './thanh-toan.service.js';

// Thu tại quầy: amount bỏ trống = thu trọn đợt theo option; có amount = thu đúng số tiền nhận (đóng lẻ)
class TienMatDto {
  @IsInt()
  registrationId!: number;

  @IsOptional()
  @IsIn(['FULL', 'INSTALLMENT'])
  option?: LuaChonThanhToan;

  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(1_000_000_000)
  amount?: number;

  @IsIn(['TIEN_MAT', 'CHUYEN_KHOAN'])
  method!: 'TIEN_MAT' | 'CHUYEN_KHOAN';

  @IsOptional()
  @IsString()
  @MaxLength(50)
  receiptCode?: string;

  @IsOptional()
  @IsDateString()
  paidDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class HuyPhieuDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

class LocDanhSach {
  @IsOptional()
  @IsEnum(PaymentChannel)
  channel?: PaymentChannel;

  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;

  @IsOptional()
  @IsDateString()
  from?: string; // YYYY-MM-DD, theo giờ Việt Nam

  @IsOptional()
  @IsDateString()
  to?: string;
}

class DotDongDto {
  @IsInt()
  @Min(1000)
  @Max(1_000_000_000)
  amount!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  dueNote!: string;
}

// Luôn đúng 2 đợt (BR06): nhắc nợ và hạn thi dựa trên đợt 2
class GoiHocPhiDto {
  @IsInt()
  @Min(1000)
  @Max(1_000_000_000)
  tuition!: number;

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(2)
  @ValidateNested({ each: true })
  @Type(() => DotDongDto)
  installments!: DotDongDto[];
}

const ngayVN = (day: string, end = false) => new Date(`${day.slice(0, 10)}T${end ? '23:59:59.999' : '00:00:00'}+07:00`);

// Kế toán và Admin. CONSULTANT, TEACHER, STUDENT không vào được.
@VaiTro('ADMIN', 'ACCOUNTANT')
@Controller('api/admin/payments')
export class QuanTriThanhToanController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: ThanhToanService,
  ) {}

  // Đối soát: lọc theo kênh, trạng thái, ngày tạo giao dịch
  @Get()
  async danhSach(@Query() q: LocDanhSach) {
    const rows = await this.prisma.payment.findMany({
      where: {
        channel: q.channel,
        status: q.status,
        createdAt: { gte: q.from ? ngayVN(q.from) : undefined, lte: q.to ? ngayVN(q.to, true) : undefined },
      },
      orderBy: { createdAt: 'desc' },
      take: 500, // shortcut: chưa phân trang
      select: {
        ...truongGiaoDich,
        transactionRef: true,
        registration: { select: { id: true, code: true, fullName: true } },
      },
    });
    const paid = (channel: PaymentChannel) =>
      rows.filter((r) => r.status === 'PAID' && r.channel === channel).reduce((sum, r) => sum + r.amount, 0);
    return { rows, totals: { payos: paid('PAYOS'), cash: paid('CASH') } };
  }

  // Công nợ theo hồ sơ (bỏ hồ sơ đã hủy, bị từ chối)
  @Get('debts')
  congNo(@NguoiHienTai() user: NguoiDangNhap) {
    return this.payments.danhSach(user, { status: { notIn: ['CANCELLED', 'REJECTED'] } });
  }

  // Đợt thu theo gói học
  @Get('fee-plans')
  lichDongPhiTheoGoi() {
    return this.prisma.course.findMany({
      orderBy: [{ licenseClassCode: 'asc' }, { transmission: 'asc' }],
      select: {
        id: true,
        licenseClassCode: true,
        transmission: true,
        tuition: true,
        installments: { orderBy: { order: 'asc' }, select: { order: true, amount: true, dueNote: true } },
      },
    });
  }

  // AD12, BR26: chỉ Admin sửa; giá mới chỉ áp dụng cho hồ sơ đăng ký sau đó
  @VaiTro('ADMIN')
  @Put('fee-plans/:id')
  async suaHocPhi(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GoiHocPhiDto,
    @NguoiHienTai() user: NguoiDangNhap,
    @Ip() ip: string,
  ) {
    const { tuition, installments } = dto;
    if (installments[0].amount + installments[1].amount !== tuition)
      throw new BadRequestException('Tổng hai đợt phải bằng học phí');
    await this.prisma.$transaction(async (tx) => {
      const old = await tx.course.findUnique({
        where: { id },
        select: { tuition: true, installments: { select: { order: true, amount: true } } },
      });
      if (!old) throw new NotFoundException('Không có gói học này');
      const plan = lichDongPhi([], old.installments);
      const feeSchedule = plan.length ? plan : [old.tuition];
      // Hồ sơ chưa chốt feeSchedule đang đọc theo bảng giá của gói: chốt giá cũ trước khi đổi
      await tx.registration.updateMany({ where: { courseId: id, feeSchedule: { isEmpty: true } }, data: { feeSchedule } });
      await tx.course.update({ where: { id }, data: { tuition } });
      await tx.feeInstallment.deleteMany({ where: { courseId: id } });
      await tx.feeInstallment.createMany({
        data: installments.map(({ amount, dueNote }, i) => ({ courseId: id, order: i + 1, amount, dueNote })),
      });
      await ghiNhatKy(tx, {
        actorId: user.id,
        action: 'FEE_PLAN_UPDATE',
        entity: 'Course',
        entityId: id,
        ip,
        after: { tuition, installments: installments.map((i) => i.amount), previous: feeSchedule },
      });
    });
    return { id };
  }

  // Tạo đợt thu online cho học viên: link PayOS đúng số tiền của đợt
  @Post('payos')
  taoLinkPayos(@NguoiHienTai() user: NguoiDangNhap, @Body() dto: ThanhToanDto, @Ip() ip: string) {
    return this.payments.taoLienKet(user, dto.registrationId, dto.option, ip);
  }

  @Post('cash')
  thuTienMat(@NguoiHienTai() user: NguoiDangNhap, @Body() dto: TienMatDto, @Ip() ip: string) {
    return this.payments.ghiTienMat(user, dto.registrationId, dto, ip);
  }

  @Post('cash/:id/cancel')
  huyTienMat(@NguoiHienTai() user: NguoiDangNhap, @Param('id', ParseIntPipe) id: number, @Body() dto: HuyPhieuDto, @Ip() ip: string) {
    return this.payments.huyPhieuThu(user, id, dto.reason, ip);
  }
}
