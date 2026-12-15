import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

const DUONG_XAC_MINH = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
let warned = false;

@Injectable()
export class BaoVeTurnstile implements CanActivate {
  async canActivate(context: ExecutionContext) {
    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!secret) {
      // Máy phát triển được bỏ qua; chạy thật mà thiếu khóa thì đóng form
      if (process.env.NODE_ENV === 'production')
        throw new ServiceUnavailableException('Form đang tạm đóng.');
      if (!warned)
        console.warn('Thiếu TURNSTILE_SECRET_KEY: bỏ qua chống spam');
      warned = true;
      return true;
    }
    const req = context.switchToHttp().getRequest();
    const token = req.body?.turnstileToken;
    const ok =
      typeof token === 'string' &&
      token.length <= 2048 &&
      (await fetch(DUONG_XAC_MINH, {
        method: 'POST',
        body: new URLSearchParams({
          secret,
          response: token,
          remoteip: req.ip,
        }),
        signal: AbortSignal.timeout(10_000),
      })
        .then((res) => res.json() as Promise<{ success?: boolean }>)
        .then((body) => body.success === true)
        .catch(() => false));
    if (!ok)
      throw new ForbiddenException('Chưa xác minh được bạn là người. Thử lại.');
    return true;
  }
}
