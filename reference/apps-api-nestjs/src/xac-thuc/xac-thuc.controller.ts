import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Ip,
  Post,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { xoaNhoNguoiDung } from './jwt.strategy.js';
import { thuLai } from '../prisma/thu-lai.js';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import bcrypt from 'bcrypt';
import type { Response } from 'express';
import { ghiNhatKy } from '../nhat-ky.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  type NguoiDangNhap,
  TEN_COOKIE,
  NguoiHienTai,
  phienBanMatKhau,
  Public,
  GIAY_PHIEN,
} from './xac-thuc.js';
import { DoiMatKhauDto, DangNhapDto } from './dto.js';
import { KichHoatService } from './kich-hoat.js';

// So với hash giả khi không có tài khoản, để thời gian trả lời không lộ email nào tồn tại
const BAM_GIA = bcrypt.hashSync('khong-co-tai-khoan', 12);

const tuyChonCookie = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production' || (process.env.WEB_URL?.startsWith('https:') ?? false),
  path: '/',
});

@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly kichHoat: KichHoatService,
  ) {}

  private async batDauPhien(
    res: Response,
    user: { id: number; passwordHash: string },
  ) {
    const token = await this.jwt.signAsync({
      sub: user.id,
      pv: phienBanMatKhau(user.passwordHash),
    });
    res.cookie(TEN_COOKIE, token, {
      ...tuyChonCookie(),
      maxAge: GIAY_PHIEN * 1000,
    });
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  async dangNhap(
    @Body() body: DangNhapDto,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await thuLai(() =>
      this.prisma.user.findUnique({ where: { email: body.email } }),
    );
    const match = await bcrypt.compare(
      body.password,
      user?.passwordHash ?? BAM_GIA,
    );
    const ok = !!user && match && user.isActive;
    await ghiNhatKy(this.prisma, {
      actorId: ok ? user.id : null,
      action: ok ? 'LOGIN' : 'LOGIN_FAILED',
      entityId: user?.id ?? 'unknown',
      ip,
    });
    // Một thông báo chung cho sai email, sai mật khẩu và tài khoản bị khóa
    if (!ok) throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    // Đúng tài khoản nhưng chọn sai vai trò: báo lỗi, không tạo phiên. Quản trị, tư vấn, kế toán dùng chung cổng STAFF.
    const cong = user.role === 'STUDENT' || user.role === 'TEACHER' ? user.role : 'STAFF';
    if (body.portal && body.portal !== cong)
      throw new ForbiddenException('Tài khoản này không thuộc vai trò đã chọn. Hãy chọn lại đúng vai trò.');
    await this.batDauPhien(res, user);
    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }

  @Get('me')
  async toi(@NguoiHienTai() user: NguoiDangNhap) {
    // Học viên: web dựa vào cờ này để khóa menu học tập tới khi đóng đủ đợt 1
    return user.role === 'STUDENT' ? { ...user, daKichHoat: await this.kichHoat.daKichHoat(user.id) } : user;
  }

  // shortcut: chỉ xóa cookie, token đã bị chép vẫn dùng được tới khi hết hạn; cần cột phiên nếu muốn thu hồi
  @Post('logout')
  @HttpCode(204)
  async dangXuat(
    @NguoiHienTai() user: NguoiDangNhap,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    await ghiNhatKy(this.prisma, {
      actorId: user.id,
      action: 'LOGOUT',
      entityId: user.id,
      ip,
    });
    res.clearCookie(TEN_COOKIE, tuyChonCookie());
  }

  @UseGuards(ThrottlerGuard)
  @Post('change-password')
  @HttpCode(204)
  async doiMatKhau(
    @NguoiHienTai() user: NguoiDangNhap,
    @Body() body: DoiMatKhauDto,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const current = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    if (!(await bcrypt.compare(body.currentPassword, current.passwordHash)))
      throw new BadRequestException('Mật khẩu hiện tại không đúng');
    const passwordHash = await bcrypt.hash(body.newPassword, 12);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await ghiNhatKy(tx, {
        actorId: user.id,
        action: 'CHANGE_PASSWORD',
        entityId: user.id,
        ip,
      });
    });
    xoaNhoNguoiDung(user.id);
    // Phiên đang dùng nhận cookie mới, các phiên khác bị đăng xuất
    await this.batDauPhien(res, { id: user.id, passwordHash });
  }
}
