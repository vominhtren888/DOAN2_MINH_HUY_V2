import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { cache } from "react";
import { chayRoute, LoiHttp } from "./data/routes";
import { createClient } from "@supabase/supabase-js";
import type { ClassOverview } from "./exam";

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
    | "extra_practice_fee_b"
    | "extra_practice_fee_c1"
    | "legal_updated_at"
    | "email"
    | "zalo"
    | "facebook"
    | "logo_url"
    | "holiday_mode"
    | "holiday_theme"
    | "holiday_effects"
    | "holiday_sound"
    | "holiday_greeting",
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

// Tái sử dụng một client anon dùng chung thay vì tạo mới ở mỗi lần cache miss
let anonClient: ReturnType<typeof createClient> | null = null;
function layAnonClient() {
  if (!anonClient) {
    anonClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
  return anonClient;
}

// Dữ liệu công khai đọc qua bảng ánh xạ bằng RPC/view cong_khai_* (khách anon, không cần đăng nhập).
// CHỈ dữ liệu công khai đi qua đây: khóa anon, không cookie, nên cache dùng chung cho mọi người là an toàn.
async function docMoi(route: string): Promise<unknown> {
  const [p, q = ""] = route.split("?");
  try {
    return await chayRoute(layAnonClient(), "GET", p, new URLSearchParams(q), undefined);
  } catch (e) {
    // 404 trả null: lớp lỗi không qua được ranh giới "use cache"
    if (e instanceof LoiHttp && e.status === 404) return null;
    throw e instanceof LoiHttp ? new Error(`API ${e.status}: ${route} (${e.message})`) : e;
  }
}

// Route Handler xóa tag "cong-khai" ngay khi nhân viên lưu; giữ cache lâu hơn để giảm cold miss trên Vercel.
async function docCache(route: string) {
  "use cache";
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 });
  cacheTag("cong-khai");
  return docMoi(route);
}

async function doc<T>(route: string): Promise<T> {
  await connection(); // dữ liệu lấy lúc có người xem, build không cần API
  // Từ khóa tìm kiếm là vô hạn: không cache
  const data = await (route.includes("?") ? docMoi(route) : docCache(route));
  if (data === null) notFound();
  return data as T;
}
const get = <T>(path: string) => doc<T>(`public/${path}`);

// Số câu, danh sách bộ đề (không có câu hỏi/đáp án). API lỗi thì coi như chưa mở thi thử.
export const getExamOverview = () => doc<ClassOverview[]>("exams/overview").catch(() => [] as ClassOverview[]);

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

export { money, date, gearbox, telHref } from "./format";
