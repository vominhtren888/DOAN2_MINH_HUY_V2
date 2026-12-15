import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

// Chỉ chạy ở server, trình duyệt không gọi thẳng API
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export type Transmission = "MANUAL" | "AUTO";

export type LicenseClass = {
  code: string;
  name: string;
  vehicles: string;
  minAge: number;
  validityYears: number;
  trainingHoursManual: number;
  trainingHoursAuto: number;
  trainingKm: number;
  courses: {
    transmission: Transmission;
    tuition: number;
    description: string;
    installments: { order: number; amount: number; dueNote: string }[];
  }[];
  datRequirements: {
    transmission: Transmission;
    minKm: number;
    minHours: number;
    requiresNight: boolean;
  }[];
};

export type SiteInfo = Partial<
  Record<
    | "center_name"
    | "address"
    | "hotline"
    | "working_hours"
    | "teacher"
    | "intake_schedule"
    | "duration"
    | "extra_practice_fee"
    | "legal_updated_at"
    | "email"
    | "zalo"
    | "facebook"
    | "logo_url",
    string
  >
>;

export type Intake = { id: number; licenseClassCode: string; startDate: string };

export type PostSummary = {
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  category: { slug: string; name: string };
};
export type Post = PostSummary & { content: string };

export type Faq = { id: number; group: string; question: string; answer: string };

// shortcut: nhớ 60 giây nên quản trị sửa nội dung thì khách thấy chậm tối đa 60 giây; cần thấy ngay thì gắn tag rồi revalidateTag khi lưu.
async function get<T>(path: string): Promise<T> {
  await connection(); // dữ liệu lấy lúc có người xem, build không cần API
  const res = await fetch(`${API_URL}/api/public/${path}`, { next: { revalidate: 60 } });
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

// Header, footer dùng thông tin này: API lỗi thì ẩn, không làm sập cả trang
export const getSiteInfo = cache(async (): Promise<SiteInfo> => {
  await connection();
  const info: SiteInfo = await get<SiteInfo>("site-info").catch(() => ({}));
  // Chưa nhập Zalo riêng thì Zalo là số hotline
  return { ...info, zalo: info.zalo || info.hotline };
});
export const getClasses = cache(() => get<LicenseClass[]>("courses"));
export const getClass = (code: string) => get<LicenseClass>(`courses/${code}`);
export const getIntakes = () => get<Intake[]>("intakes");
export const getPosts = (q = "") => get<PostSummary[]>(q ? `posts?q=${encodeURIComponent(q)}` : "posts");
export const getFaqs = () => get<Faq[]>("faqs");
export const getPost = cache(async (slug: string) => {
  // slug đến từ URL: chặn ký tự lạ trước khi ghép vào đường dẫn API
  if (!/^[\p{L}\p{N}_-]+$/u.test(slug)) notFound();
  return get<Post>(`posts/${encodeURIComponent(slug)}`);
});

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
