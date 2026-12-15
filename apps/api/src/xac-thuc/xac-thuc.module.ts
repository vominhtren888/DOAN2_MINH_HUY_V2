import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './xac-thuc.controller.js';
import {
  BaoVeJwt,
  khoaBiMatJwt,
  BaoVeVaiTro,
  GIAY_PHIEN,
} from './xac-thuc.js';
import { JwtStrategy } from './jwt.strategy.js';
import { BaoVeKichHoat, KichHoatService } from './kich-hoat.js';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: khoaBiMatJwt(),
        signOptions: { expiresIn: GIAY_PHIEN },
      }),
    }),
    // shortcut: đếm trong bộ nhớ của một tiến trình; chạy nhiều bản API thì cần kho chung
    ThrottlerModule.forRoot([
      { name: 'ip', ttl: 60_000, limit: 20 },
      {
        name: 'account',
        ttl: 60_000,
        limit: 5,
        getTracker: (req) =>
          String(req.user?.id ?? req.body?.email)
            .trim()
            .toLowerCase(),
      },
    ]),
  ],
  controllers: [AuthController],
  // Thi thử công khai ký token danh sách câu bằng cùng khóa
  exports: [JwtModule, KichHoatService],
  providers: [
    JwtStrategy,
    KichHoatService,
    { provide: APP_GUARD, useClass: BaoVeJwt },
    { provide: APP_GUARD, useClass: BaoVeVaiTro },
    { provide: APP_GUARD, useClass: BaoVeKichHoat },
  ],
})
export class AuthModule {}
