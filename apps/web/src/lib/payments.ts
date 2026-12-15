import type { Transmission } from "./api";

export type PaymentChannel = "PAYOS" | "CASH";
export type PaymentStatus = "PENDING" | "PAID" | "CANCELLED" | "EXPIRED";

export type Payment = {
  id: number;
  orderCode: number;
  installment: number | null; // null = đóng đủ một lần
  amount: number;
  channel: PaymentChannel;
  status: PaymentStatus;
  checkoutUrl: string | null;
  createdAt: string;
  paidAt: string | null;
  recordedBy: { name: string } | null;
};

// Trùng với summary() ở apps/api/src/payments/payments.service.ts
export type FeeSummary = {
  id: number;
  code: string;
  fullName: string;
  phone: string;
  status: string;
  course: { licenseClassCode: string; transmission: Transmission };
  total: number;
  paid: number;
  debt: number;
  overpaid: number;
  activated: boolean; // đã đóng đủ đợt 1
  items: { installment: number; amount: number; paidAmount: number; paid: boolean; dueNote: string | null }[];
  canPayFull: boolean;
  payments: Payment[];
};

export type ReconcileRow = Payment & {
  transactionRef: string | null;
  registration: { id: number; code: string; fullName: string };
};

export type FeePlan = {
  id: number;
  licenseClassCode: string;
  transmission: Transmission;
  tuition: number;
  installments: { order: number; amount: number; dueNote: string }[];
};

export type Receipt = Payment & {
  number: string;
  transactionRef: string | null;
  center: Record<string, string>;
  registration: { code: string; fullName: string; course: { licenseClassCode: string; transmission: Transmission } };
};

export type OrderStatus = Pick<Payment, "orderCode" | "installment" | "amount" | "channel" | "status" | "paidAt">;

const money = new Intl.NumberFormat("vi-VN");
export const vnd = (amount: number) => `${money.format(amount)}đ`;

export const channelName: Record<PaymentChannel, string> = { PAYOS: "PayOS (VietQR)", CASH: "Tiền mặt / chuyển khoản" };
export const tenTrangThai: Record<PaymentStatus, string> = {
  PENDING: "Chờ xác nhận",
  PAID: "Đã thanh toán",
  CANCELLED: "Đã hủy",
  EXPIRED: "Hết hạn",
};
export const statusColor: Record<PaymentStatus, string> = {
  PENDING: "",
  PAID: "text-go",
  CANCELLED: "text-stop",
  EXPIRED: "text-stop",
};
export const installmentName = (installment: number | null) =>
  installment === null ? "Đóng đủ một lần" : `Đợt ${installment}`;

export const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  dateStyle: "short",
  timeStyle: "short",
});
