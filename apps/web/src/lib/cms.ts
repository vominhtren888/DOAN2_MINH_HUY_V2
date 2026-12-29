import type { Transmission } from "./api";
import type { Role } from "./roles";

export type Category = { id: number; slug: string; name: string; _count: { posts: number } };
export type DongBaiViet = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  publishedAt: string | null;
  updatedAt: string;
  category: { id: number; name: string };
};
export type ChiTietBaiViet = DongBaiViet & { content: string };
export type Faq = { id: number; group: string; question: string; answer: string; order: number };

export const TRUONG_CAI_DAT = [
  ["hotline", "Hotline", "tel"],
  ["address", "Địa chỉ", "text"],
  ["zalo", "Zalo (số điện thoại hoặc link https://zalo.me/...)", "text"],
  ["email", "Email", "email"],
  ["facebook", "Facebook (link https)", "url"],
  ["logo_url", "Logo (link https tới ảnh)", "url"],
  ["extra_practice_fee_b", "Giá thuê sân tập sa hình hạng B (đ/giờ)", "text"],
  ["extra_practice_fee_c1", "Giá thuê sân tập sa hình hạng C1 (đ/giờ)", "text"],
] as const;
export type Settings = Record<(typeof TRUONG_CAI_DAT)[number][0], string>;
export type MocDat = {
  licenseClassCode: string;
  transmission: Transmission;
  minKm: number;
  minHours: number;
  requiresNight: boolean;
};

export type DongHopThu = {
  readAt: string | null;
  createdAt: string;
  notification: { id: number; title: string; body: string; createdBy: { name: string; role: Role } | null };
};
export type Inbox = { unread: number; rows: DongHopThu[] };
export type DongDaGui = {
  id: number;
  title: string;
  createdAt: string;
  createdBy: { name: string } | null;
  recipients: number;
  read: number;
  emailSent: number;
  emailFailed: number;
};
export type Targets = { classes: { id: number; code: string; name: string }[]; students: { id: number; name: string }[] };
