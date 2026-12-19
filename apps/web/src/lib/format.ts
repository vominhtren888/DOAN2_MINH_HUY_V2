// Hàm định dạng thuần, client component dùng được. Không import gì của server: api.ts kéo theo supabase-js và cả bảng route vào bundle.
import type { Transmission } from "./api";

export const money = (value: number) => `${value.toLocaleString("vi-VN")}đ`;
export const date = (iso: string) =>
  new Date(iso).toLocaleDateString("vi-VN", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
export const gearbox: Record<Transmission, string> = {
  MANUAL: "Số sàn",
  AUTO: "Số tự động",
};
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
