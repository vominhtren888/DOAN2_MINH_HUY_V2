import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { TuyenSinhController } from './tuyen-sinh/tuyen-sinh.controller.js';
import { TuyenSinhCongKhaiController } from './tuyen-sinh/tuyen-sinh-cong-khai.controller.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './xac-thuc/xac-thuc.module.js';
import { QuanTriDeThiController } from './de-thi/quan-tri-de-thi.controller.js';
import { DeThiController } from './de-thi/de-thi.controller.js';
import { HocVienController } from './hoc-vien/hoc-vien.controller.js';
import { DeThiService } from './de-thi/de-thi.service.js';
import { YeuCauGiaoVienController } from './giao-vien/yeu-cau-giao-vien.controller.js';
import { GiaoVienController } from './giao-vien/giao-vien.controller.js';
import { VehiclesController } from './xe/xe.controller.js';
import { QuanTriDatController } from './dat/quan-tri-dat.controller.js';
import { DatController } from './dat/dat.controller.js';
import { QuanTriThanhToanController } from './thanh-toan/quan-tri-thanh-toan.controller.js';
import { ThanhToanController } from './thanh-toan/thanh-toan.controller.js';
import { ThanhToanService } from './thanh-toan/thanh-toan.service.js';
import { nhaCungCapPayos } from './thanh-toan/payos.js';
import { NoiDungController } from './noi-dung/noi-dung.controller.js';
import { ThongBaoController } from './thong-bao/thong-bao.controller.js';
import { BaoCaoController } from './bao-cao/bao-cao.controller.js';
import { ThucHanhLaiXeController } from './thuc-hanh-lai-xe/thuc-hanh-lai-xe.controller.js';
import { GhiDanhController } from './ghi-danh/ghi-danh.controller.js';
import { NhomAQuanTriController } from './tuyen-sinh/nhom-a-quan-tri.controller.js';
import { KyThiController } from './ky-thi/ky-thi.controller.js';
import { NhacNhoController } from './nhac-nho/nhac-nho.controller.js';
import { NhacNhoService } from './nhac-nho/nhac-nho.service.js';
import { HocVienBoSungController } from './hoc-vien/hoc-vien-bo-sung.controller.js';
import { LichGiaoVienController } from './giao-vien/lich-giao-vien.controller.js';
import { LichLyThuyetController } from './lich-ly-thuyet/lich-ly-thuyet.controller.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { CongKhaiController } from './cong-khai/cong-khai.controller.js';
import { NguoiDungController } from './nguoi-dung/nguoi-dung.controller.js';

@Module({
  imports: [PrismaModule, AuthModule, ScheduleModule.forRoot()],
  controllers: [
    AppController,
    CongKhaiController,
    NguoiDungController,
    GhiDanhController,
    DeThiController,
    HocVienController,
    QuanTriDeThiController,
    GiaoVienController,
    YeuCauGiaoVienController,
    VehiclesController,
    ThucHanhLaiXeController,
    QuanTriDatController,
    DatController,
    ThanhToanController,
    QuanTriThanhToanController,
    NoiDungController,
    ThongBaoController,
    BaoCaoController,
    TuyenSinhCongKhaiController,
    TuyenSinhController,
    NhomAQuanTriController,
    KyThiController,
    HocVienBoSungController,
    LichGiaoVienController,
    LichLyThuyetController,
    NhacNhoController,
  ],
  providers: [
    AppService,
    DeThiService,
    NhacNhoService,
    ThanhToanService,
    nhaCungCapPayos,
    // Đặt ở module để test e2e cũng kiểm tra dữ liệu đầu vào như khi chạy thật
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
  ],
})
export class AppModule {}
