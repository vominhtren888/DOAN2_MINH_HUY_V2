import { chupJson } from '../chup-json.js';
import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Ip,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Prisma, Transmission } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { HANG_THI } from '../de-thi/logic-de-thi.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAU_BIEN_SO = /^[0-9]{2}[A-Z]{1,2}[0-9]?-[0-9]{3}(\.[0-9]{2}|[0-9])$/;
const THONG_BAO_BIEN_SO = 'Biển số dạng 51A-123.45, chữ in hoa';

class CapNhatXeDto {
  @IsOptional()
  @Matches(MAU_BIEN_SO, { message: THONG_BAO_BIEN_SO })
  plate?: string;

  @IsOptional()
  @IsIn(HANG_THI, { message: 'Chỉ có hạng B và C1' })
  licenseClassCode?: string;

  @IsOptional()
  @IsEnum(Transmission)
  transmission?: Transmission;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class TaoXeDto extends CapNhatXeDto {
  @Matches(MAU_BIEN_SO, { message: THONG_BAO_BIEN_SO })
  declare plate: string;

  @IsIn(HANG_THI, { message: 'Chỉ có hạng B và C1' })
  declare licenseClassCode: string;

  @IsEnum(Transmission)
  declare transmission: Transmission;
}

const truongChon = {
  id: true,
  plate: true,
  licenseClassCode: true,
  transmission: true,
  isActive: true,
  note: true,
} as const;

const maLoi = (loi: unknown) =>
  loi instanceof Prisma.PrismaClientKnownRequestError ? loi.code : null;

@Controller('api/vehicles')
export class VehiclesController {
  constructor(private readonly prisma: PrismaService) {}

  // Giáo viên chỉ đọc, để biết xe của buổi học
  @VaiTro('ADMIN', 'TEACHER')
  @Get()
  list() {
    return this.prisma.vehicle.findMany({
      select: truongChon,
      orderBy: [{ isActive: 'desc' }, { plate: 'asc' }],
    });
  }

  @VaiTro('ADMIN')
  @Post()
  tao(
    @NguoiHienTai() nguoiThucHien: NguoiDangNhap,
    @Body() dto: TaoXeDto,
    @Ip() ip: string,
  ) {
    return this.ghi(() =>
      this.prisma.$transaction(async (tx) => {
        const dong = await tx.vehicle.create({ data: dto, select: truongChon });
        await ghiNhatKy(tx, {
          actorId: nguoiThucHien.id,
          action: 'CREATE_VEHICLE',
          entity: 'Vehicle',
          entityId: dong.id,
          ip,
          after: chupJson(dto),
        });
        return dong;
      }),
    );
  }

  @VaiTro('ADMIN')
  @Patch(':id')
  capNhat(
    @NguoiHienTai() nguoiThucHien: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CapNhatXeDto,
    @Ip() ip: string,
  ) {
    return this.ghi(() =>
      this.prisma.$transaction(async (tx) => {
        const dong = await tx.vehicle.update({
          where: { id },
          data: dto,
          select: truongChon,
        });
        await ghiNhatKy(tx, {
          actorId: nguoiThucHien.id,
          action: 'UPDATE_VEHICLE',
          entity: 'Vehicle',
          entityId: id,
          ip,
          after: chupJson(dto),
        });
        return dong;
      }),
    );
  }

  // Xe đã có lịch, buổi học hoặc DAT thì không xóa được: đặt isActive = false
  @VaiTro('ADMIN')
  @Delete(':id')
  @HttpCode(204)
  async xoa(
    @NguoiHienTai() nguoiThucHien: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Ip() ip: string,
  ) {
    await this.ghi(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.vehicle.delete({ where: { id } });
        await ghiNhatKy(tx, {
          actorId: nguoiThucHien.id,
          action: 'DELETE_VEHICLE',
          entity: 'Vehicle',
          entityId: id,
          ip,
        });
      }),
    );
  }

  private async ghi<T>(chay: () => Promise<T>) {
    try {
      return await chay();
    } catch (loi) {
      if (maLoi(loi) === 'P2002') throw new ConflictException('Biển số đã có');
      if (maLoi(loi) === 'P2003')
        throw new ConflictException(
          'Xe đã được dùng, hãy chuyển sang ngừng sử dụng',
        );
      if (maLoi(loi) === 'P2025')
        throw new NotFoundException('Không có xe này');
      throw loi;
    }
  }
}
