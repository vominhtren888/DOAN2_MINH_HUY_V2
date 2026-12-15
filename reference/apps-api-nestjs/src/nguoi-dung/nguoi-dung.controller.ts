import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  Ip,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { xoaNhoNguoiDung } from '../xac-thuc/jwt.strategy.js';
import { Prisma, Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { NormalizedEmail, Password } from '../xac-thuc/dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

export class TaoNguoiDungDto {
  @NormalizedEmail()
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email!: string;

  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập họ tên' })
  @MaxLength(100)
  name!: string;

  @IsIn(Object.values(Role), { message: 'Vai trò không hợp lệ' })
  role!: Role;

  @Password()
  password!: string;
}

export class TrangThaiDto {
  @IsBoolean()
  isActive!: boolean;
}

export class DatLaiMatKhauDto {
  @Password()
  password!: string;
}

// Không bao giờ trả passwordHash
const truongNguoiDung = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  createdAt: true,
} as const;

@VaiTro('ADMIN')
@Controller('api/users')
export class NguoiDungController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  danhSach() {
    // shortcut: trả toàn bộ; thêm phân trang và tìm kiếm khi tài khoản nhiều
    return this.prisma.user.findMany({
      orderBy: { id: 'asc' },
      select: truongNguoiDung,
    });
  }

  @Post()
  async tao(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Body() { password, ...body }: TaoNguoiDungDto,
    @Ip() ip: string,
  ) {
    // BR09: học viên chỉ đăng nhập bằng Gmail
    if (body.role === 'STUDENT' && !body.email.endsWith('@gmail.com'))
      throw new BadRequestException('Học viên phải dùng địa chỉ @gmail.com');
    const passwordHash = await bcrypt.hash(password, 12);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            ...body,
            passwordHash,
            studentProfile:
              body.role === 'STUDENT' ? { create: {} } : undefined,
            teacherProfile:
              body.role === 'TEACHER' ? { create: {} } : undefined,
          },
          select: truongNguoiDung,
        });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'CREATE_USER',
          entityId: user.id,
          ip,
          after: { role: user.role },
        });
        return user;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException('Email này đã có tài khoản');
      throw error;
    }
  }

  @Patch(':id/status')
  @HttpCode(204)
  async datTrangThai(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { isActive }: TrangThaiDto,
    @Ip() ip: string,
  ) {
    // Chặn tự khóa, nên luôn còn ít nhất một Admin hoạt động
    if (id === actor.id)
      throw new BadRequestException('Không thể tự khóa tài khoản của mình');
    await this.doi(
      id,
      { isActive },
      {
        actorId: actor.id,
        action: isActive ? 'UNLOCK_USER' : 'LOCK_USER',
        ip,
      },
    );
  }

  @Post(':id/reset-password')
  @HttpCode(204)
  async datLaiMatKhau(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { password }: DatLaiMatKhauDto,
    @Ip() ip: string,
  ) {
    if (id === actor.id)
      throw new BadRequestException('Dùng trang đổi mật khẩu cho chính mình');
    await this.doi(
      id,
      { passwordHash: await bcrypt.hash(password, 12) },
      { actorId: actor.id, action: 'RESET_PASSWORD', ip },
    );
  }

  private async doi(
    id: number,
    data: { isActive?: boolean; passwordHash?: string },
    entry: { actorId: number; action: string; ip: string },
  ) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({ where: { id }, data });
      if (!count) throw new NotFoundException('Không có tài khoản này');
      await ghiNhatKy(tx, { ...entry, entityId: id });
    });
    xoaNhoNguoiDung(id);
  }
}
