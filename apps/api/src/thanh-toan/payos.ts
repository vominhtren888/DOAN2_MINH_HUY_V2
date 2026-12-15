import { PayOS } from '@payos/node';

export const KHOA_PAYOS = Symbol('PAYOS');
export type KhachPayos = Pick<PayOS, 'paymentRequests' | 'webhooks'>;

// Khóa chỉ đọc từ biến môi trường của API. Thiếu khóa thì API thanh toán online trả 503.
export const nhaCungCapPayos = {
  provide: KHOA_PAYOS,
  useFactory: (): KhachPayos | null => {
    const { PAYOS_CLIENT_ID: clientId, PAYOS_API_KEY: apiKey, PAYOS_CHECKSUM_KEY: checksumKey } = process.env;
    return clientId && apiKey && checksumKey ? new PayOS({ clientId, apiKey, checksumKey }) : null;
  },
};
