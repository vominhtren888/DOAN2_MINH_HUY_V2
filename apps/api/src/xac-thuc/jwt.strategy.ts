import { Injectable, UnauthorizedException } from '@nestjs/common';
import { thuLai } from '../prisma/thu-lai.js';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { xoaNhoKichHoat } from './kich-hoat.js';
import { type NguoiDangNhap, TEN_COOKIE, khoaBiMatJwt, phienBanMatKhau } from './xac-thuc.js';

const tuCookie = (req: Request) =>
  new RegExp(`(?:^|;\\s*)${TEN_COOKIE}=([^;]+)`).exec(
    req.headers.cookie ?? '',
  )?.[1] ?? null;

// Mỗi request đọc lại tài khoản từ Neon (~0,35 giây vì DB ở Mỹ). Nhớ trong bộ nhớ 15 giây; sửa tài khoản thì xóa ngay.
// shortcut: bộ nhớ riêng từng tiến trình, chạy nhiều bản API thì khóa tài khoản chậm tối đa 15 giây; khi đó đổi sang Redis hoặc bỏ cache.
// Test dùng người dùng giả đổi giữa các ca nên tắt nhớ khi chạy test
const THOI_GIAN_NHO_MS = process.env.NODE_ENV === 'test' ? 0 : 15_000;
const nho = new Map<number, { user: NguoiDangNhap & { hash: string; isActive: boolean }; het: number }>();
export const xoaNhoNguoiDung = (id: number) => {
  xoaNhoKichHoat(id); // đổi quyền hoặc vừa đóng học phí: học viên tải lại là vào học được ngay
  return nho.delete(id);
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: tuCookie,
      secretOrKey: khoaBiMatJwt(),
      algorithms: ['HS256'],
    });
  }

  // Đọc lại tài khoản mỗi request: khóa tài khoản hay đổi vai trò có hiệu lực ngay
  async validate(payload: { sub: number; pv: string }): Promise<NguoiDangNhap> {
    let hit = nho.get(payload.sub);
    if (!hit || hit.het < Date.now()) {
      const user = await thuLai(() =>
        this.prisma.user.findUnique({ where: { id: payload.sub } }),
      );
      if (!user) throw new UnauthorizedException();
      hit = {
        user: { id: user.id, email: user.email, name: user.name, role: user.role, hash: user.passwordHash, isActive: user.isActive },
        het: Date.now() + THOI_GIAN_NHO_MS,
      };
      nho.set(payload.sub, hit);
    }
    const { hash, isActive, ...nguoi } = hit.user;
    if (!isActive || payload.pv !== phienBanMatKhau(hash)) throw new UnauthorizedException();
    return nguoi;
  }
}
