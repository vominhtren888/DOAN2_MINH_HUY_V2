import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { chayRoute, LoiHttp } from "./data/routes";
import { createClient } from "@supabase/supabase-js";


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

// Dữ liệu công khai đọc qua bảng ánh xạ bằng RPC/view cong_khai_* (khách anon, không cần đăng nhập).
// Không còn nhớ 60 giây của fetch cũ: nếu trang chậm thì thêm unstable_cache theo tag (cần revalidateTag khi Admin lưu).
async function get<T>(path: string): Promise<T> {
  await connection(); // dữ liệu lấy lúc có người xem, build không cần API
  const [p, q = ""] = path.split("?");
  try {
    return (await chayRoute(
      // Dữ liệu công khai: khóa anon, không cần cookie (file này được client component import nên không dùng next/headers)
      createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }),
      "GET", `public/${p}`, new URLSearchParams(q), undefined)) as T;
  } catch (e) {
    if (e instanceof LoiHttp && e.status === 404) notFound();
    throw e instanceof LoiHttp ? new Error(`API ${e.status}: ${path}`) : e;
  }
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
