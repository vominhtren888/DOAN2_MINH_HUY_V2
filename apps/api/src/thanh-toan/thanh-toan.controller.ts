import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Ip,
  Param,
  ParseIntPipe,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Webhook, WebhookData } from '@payos/node';
import { IsIn, IsInt } from 'class-validator';
import { type NguoiDangNhap, NguoiHienTai, Public, VaiTro } from '../xac-thuc/xac-thuc.js';
import type { LuaChonThanhToan } from './logic-thanh-toan.js';
import { ThanhToanService, tomTat } from './thanh-toan.service.js';
import { KHOA_PAYOS, type KhachPayos } from './payos.js';

export class ThanhToanDto {
  @IsInt()
  registrationId!: number;

  // Chỉ chọn cách đóng; số tiền do backend tính từ database
  @IsIn(['FULL', 'INSTALLMENT'])
  option!: LuaChonThanhToan;
}

@Controller('api/payments')
export class ThanhToanController {
  constructor(
    private readonly payments: ThanhToanService,
    @Inject(KHOA_PAYOS) private readonly payos: KhachPayos | null,
  ) {}

  @VaiTro('STUDENT')
  @Get('me')
  cuaToi(@NguoiHienTai() user: NguoiDangNhap) {
    return this.payments.danhSach(user);
  }

  @VaiTro('STUDENT')
  @Post('payos')
  thanhToan(@NguoiHienTai() user: NguoiDangNhap, @Body() dto: ThanhToanDto, @Ip() ip: string) {
    return this.payments.taoLienKet(user, dto.registrationId, dto.option, ip);
  }

  @VaiTro('STUDENT', 'ADMIN', 'ACCOUNTANT')
  @Get('orders/:orderCode')
  trangThai(@NguoiHienTai() user: NguoiDangNhap, @Param('orderCode', ParseIntPipe) orderCode: number) {
    return this.payments.trangThai(user, orderCode);
  }

  // Đối soát chủ động khi webhook chưa tới (vd chạy localhost không có tunnel); an toàn gọi lặp
  @VaiTro('STUDENT', 'ADMIN', 'ACCOUNTANT')
  @Post('payos/sync/:orderCode')
  @HttpCode(200)
  doiSoat(@NguoiHienTai() user: NguoiDangNhap, @Param('orderCode', ParseIntPipe) orderCode: number) {
    return this.payments.doiSoat(user, orderCode);
  }

  @VaiTro('STUDENT', 'ADMIN', 'ACCOUNTANT')
  @Get('receipts/:id')
  bienNhan(@NguoiHienTai() user: NguoiDangNhap, @Param('id', ParseIntPipe) id: number) {
    return this.payments.bienNhan(user, id);
  }

  @VaiTro('ADMIN', 'ACCOUNTANT')
  @Get('registrations/:id')
  async hoSo(@NguoiHienTai() user: NguoiDangNhap, @Param('id', ParseIntPipe) id: number) {
    return tomTat(await this.payments.mot(user, id));
  }

  // PayOS gọi, không có cookie. Chỉ tin dữ liệu sau khi SDK kiểm chữ ký.
  @Public()
  @Post('payos/webhook')
  @HttpCode(200)
  async nhanWebhook(@Body() body: Record<string, unknown>) {
    if (!this.payos) throw new ServiceUnavailableException('Chưa cấu hình PayOS');
    let data: WebhookData;
    try {
      data = await this.payos.webhooks.verify(body as unknown as Webhook);
    } catch {
      throw new BadRequestException('Chữ ký webhook không hợp lệ');
    }
    return this.payments.apDungWebhook(data);
  }
}
