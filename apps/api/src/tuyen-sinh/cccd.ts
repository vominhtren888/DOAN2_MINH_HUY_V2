import { ServiceUnavailableException } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from 'node:crypto';

// Không có khóa tạm: mã hóa bằng khóa mất đi khi khởi động lại là mất CCCD
function key(name: 'NATIONAL_ID_ENC_KEY' | 'NATIONAL_ID_HMAC_KEY') {
  const value = Buffer.from(process.env[name] ?? '', 'base64');
  if (value.length !== 32) {
    console.error(`${name} chưa đặt hoặc không đủ 32 byte (base64)`);
    throw new ServiceUnavailableException(
      'Chưa nhận đăng ký trực tuyến được. Vui lòng gọi trung tâm.',
    );
  }
  return value;
}

// base64(iv 12 byte | tag 16 byte | dữ liệu mã hóa)
export function maHoaCccd(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key('NATIONAL_ID_ENC_KEY'), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

export function giaiMaCccd(stored: string) {
  const raw = Buffer.from(stored, 'base64');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    key('NATIONAL_ID_ENC_KEY'),
    raw.subarray(0, 12),
    { authTagLength: 16 },
  );
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([
    decipher.update(raw.subarray(28)),
    decipher.final(),
  ]).toString('utf8');
}

export const bamCccd = (plain: string) =>
  createHmac('sha256', key('NATIONAL_ID_HMAC_KEY')).update(plain).digest('hex');
