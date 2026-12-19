import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";

// Client Supabase ở server, phiên nằm trong cookie (JWT của người dùng; RLS áp dụng theo JWT này).
// Một client cho cả lượt render (React cache). Ghi cookie chỉ được trong Route Handler; ở Server Component thì bỏ qua (phiên làm mới ở lần gọi API kế tiếp).
export const supabaseServer = cache(async () => {
  // supabase-js đọc Date.now() khi nạp phiên: phải chờ tới lúc có request, nếu không cacheComponents báo lỗi prerender
  await connection();
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {}
      },
    },
  });
});
