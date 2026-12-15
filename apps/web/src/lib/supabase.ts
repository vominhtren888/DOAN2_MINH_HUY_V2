import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Client Supabase ở server, phiên nằm trong cookie (JWT của người dùng; RLS áp dụng theo JWT này).
// Ghi cookie chỉ được trong Route Handler; ở Server Component thì bỏ qua (phiên làm mới ở lần gọi API kế tiếp).
export async function supabaseServer() {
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
}
