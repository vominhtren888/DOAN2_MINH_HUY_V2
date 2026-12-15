import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AvailabilityType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { PrismaService } from '../prisma/prisma.service.js';

class LichRanhDto {
  @IsEnum(AvailabilityType)
  type!: AvailabilityType;

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  @Type(() => Date)
  @IsDate()
  endsAt!: Date;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class SuaLichRanhDto {
  @IsOptional()
  @IsEnum(AvailabilityType)
  type?: AvailabilityType;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class KhoangDto {
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  teacherId?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}

const truongChon = {
  id: true,
  type: true,
  startsAt: true,
  endsAt: true,
  note: true,
  teacher: { select: { id: true, user: { select: { name: true } } } },
} as const;

const trungGio = ({ from, to }: KhoangDto) => ({
  endsAt: from ? { gt: from } : undefined,
  startsAt: to ? { lt: to } : undefined,
});

// Giáo viên chỉ sửa lịch rảnh/bận của chính mình; Admin xem để xếp lịch
@Controller('api')
export class LichGiaoVienController {
  constructor(private readonly prisma: PrismaService) {}

  @VaiTro('TEACHER')
  @Get('teacher/availabilities')
  cuaToi(@NguoiHienTai() user: NguoiDangNhap, @Query() range: KhoangDto) {
    return this.prisma.teacherAvailability.findMany({
      where: { teacher: { userId: user.id }, ...trungGio(range) },
      select: truongChon,
      orderBy: { startsAt: 'asc' },
      take: 500,
    });
  }

  @VaiTro('TEACHER')
  @Post('teacher/availabilities')
  async tao(@NguoiHienTai() user: NguoiDangNhap, @Body() dto: LichRanhDto) {
    if (dto.endsAt <= dto.startsAt) throw new BadRequestException('Giờ kết thúc phải sau giờ bắt đầu');
    const teacher = await this.prisma.teacherProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
    if (!teacher) throw new ForbiddenException();
    return this.prisma.teacherAvailability.create({ data: Object.assign({}, dto, { note: dto.note?.trim() || null, teacherId: teacher.id }), select: truongChon });
  }

  @VaiTro('TEACHER')
  @Patch('teacher/availabilities/:id')
  async capNhat(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuaLichRanhDto,
  ) {
    const current = await this.prisma.teacherAvailability.findFirst({
      where: { id, teacher: { userId: user.id } },
      select: { startsAt: true, endsAt: true },
    });
    if (!current) throw new ForbiddenException();
    if ((dto.endsAt ?? current.endsAt) <= (dto.startsAt ?? current.startsAt))
      throw new BadRequestException('Giờ kết thúc phải sau giờ bắt đầu');
    return this.prisma.teacherAvailability.update({ where: { id }, data: dto, select: truongChon });
  }

  @VaiTro('TEACHER')
  @Delete('teacher/availabilities/:id')
  @HttpCode(204)
  async xoa(@NguoiHienTai() user: NguoiDangNhap, @Param('id', ParseIntPipe) id: number) {
    const { count } = await this.prisma.teacherAvailability.deleteMany({ where: { id, teacher: { userId: user.id } } });
    if (!count) throw new ForbiddenException();
  }

  @VaiTro('ADMIN')
  @Get('admin/teacher-availabilities')
  tatCa(@Query() range: KhoangDto) {
    return this.prisma.teacherAvailability.findMany({
      where: { teacherId: range.teacherId, ...trungGio(range) },
      select: truongChon,
      orderBy: { startsAt: 'asc' },
      take: 1000,
    });
  }
}
