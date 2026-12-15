import { Controller, Get, Post } from '@nestjs/common';
import { VaiTro } from '../xac-thuc/xac-thuc.js';
import { NhacNhoService } from './nhac-nho.service.js';

// Kế toán và Admin: quét nhắc nợ ngay (test, demo) và xem bảng cảnh báo đợt 2
@VaiTro('ADMIN', 'ACCOUNTANT')
@Controller('api/admin/reminders')
export class NhacNhoController {
  constructor(private readonly reminders: NhacNhoService) {}

  // Chống gửi trùng nhờ reminder_logs nên bấm nhiều lần vẫn an toàn
  @Post('run-now')
  async chayNgay() {
    return { sent: await this.reminders.chay() };
  }

  @Get('tuition-alerts')
  tuitionAlerts() {
    return this.reminders.canhBaoHocPhi();
  }
}
