import { guiMail } from '../mail.js';

export { daCauHinhMail } from '../mail.js';

// Không đưa CCCD, ngày sinh, địa chỉ vào email
export async function guiMailDangKy(r: {
  email: string;
  fullName: string;
  code: string;
  nhanKhoaHoc: string;
}) {
  await guiMail(
    r.email,
    `Đã nhận đăng ký ${r.code} - Lái xe Minh Huy`,
    [
      `Chào ${r.fullName},`,
      `Trung tâm đã nhận đăng ký khóa ${r.nhanKhoaHoc} của bạn.`,
      `Mã đăng ký: ${r.code}`,
      `Tra cứu: ${process.env.WEB_URL ?? 'http://localhost:3000'}/tra-cuu (dùng mã này và số điện thoại đã đăng ký).`,
      'Nếu bạn không đăng ký, hãy bỏ qua thư này.',
    ].join('\n\n'),
  );
}

export const nhanKhoaHoc = (c: {
  licenseClassCode: string;
  transmission: 'MANUAL' | 'AUTO';
}) =>
  `hạng ${c.licenseClassCode}, ${c.transmission === 'AUTO' ? 'số tự động' : 'số sàn'}`;
