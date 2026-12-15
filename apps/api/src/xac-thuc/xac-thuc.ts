import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { Role } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';

export type NguoiDangNhap = { id: number; email: string; name: string; role: Role };

export const TEN_COOKIE = 'mh_token';
export const GIAY_PHIEN = 8 * 3600;

const KHOA_CONG_KHAI = 'isPublic';
const KHOA_VAI_TRO = 'roles';
export const Public = () => SetMetadata(KHOA_CONG_KHAI, true);
export const VaiTro = (...roles: Role[]) => SetMetadata(KHOA_VAI_TRO, roles);
export const NguoiHienTai = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest().user as NguoiDangNhap,
);

// Đổi hoặc đặt lại mật khẩu làm mọi phiên cũ hết hiệu lực mà không cần thêm cột
export const phienBanMatKhau = (passwordHash: string) =>
  createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);

let secret: string | undefined;
export function khoaBiMatJwt() {
  if (secret) return secret;
  const value = process.env.JWT_SECRET;
  if (value && value.length < 32)
    throw new Error('JWT_SECRET phải dài từ 32 ký tự');
  if (!value && process.env.NODE_ENV === 'production')
    throw new Error('Thiếu JWT_SECRET');
  if (!value)
    console.warn('Thiếu JWT_SECRET: dùng khóa tạm, khởi động lại là đăng xuất');
  return (secret = value || randomBytes(48).toString('base64'));
}

// Mặc định mọi route đều phải đăng nhập, trừ route gắn @Public()
@Injectable()
export class BaoVeJwt extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(KHOA_CONG_KHAI, [
      context.getHandler(),
      context.getClass(),
    ]);
    return isPublic ? true : super.canActivate(context);
  }
}

@Injectable()
export class BaoVeVaiTro implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<Role[]>(KHOA_VAI_TRO, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles) return true;
    return roles.includes(context.switchToHttp().getRequest().user?.role);
  }
}
