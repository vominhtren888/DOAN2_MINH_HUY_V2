import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { NextResponse } from "next/server";
import type { Database, Enums } from "@/types/database";

export type AppRole = Enums<"Role">;

export type AuthenticatedActor = {
  id: number;
  authId: string;
  email: string;
  name: string;
  role: AppRole;
  ip: string | null;
};

type AuthSuccess = {
  ok: true;
  actor: AuthenticatedActor;
  adminDb: SupabaseClient<Database>;
};

type AuthFailure = {
  ok: false;
  response: NextResponse;
};

export function layIpClient(req: Request): string | null {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim().slice(0, 64) || null;
  return req.headers.get("x-real-ip")?.trim().slice(0, 64) || null;
}

export async function xacThucPhienServer(
  req: Request,
  allowedRoles: readonly AppRole[],
): Promise<AuthSuccess | AuthFailure> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Máy chủ thiếu cấu hình kết nối Supabase." },
        { status: 500 },
      ),
    };
  }

  await connection();
  const cookieStore = await cookies();
  const ssr = createServerClient<Database>(supabaseUrl, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => {
        try {
          for (const { name, value, options } of items) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Bỏ qua nếu ngữ cảnh không cho ghi lại cookie
        }
      },
    },
  });

  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;
  const {
    data: { user: authUser },
    error: authError,
  } = bearer ? await ssr.auth.getUser(bearer) : await ssr.auth.getUser();

  if (authError || !authUser) {
    return {
      ok: false,
      response: NextResponse.json({ message: "Chưa đăng nhập hoặc phiên đã hết hạn." }, { status: 401 }),
    };
  }

  const adminDb = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Đọc trực tiếp bảng users theo authId để khóa tài khoản / đổi vai trò có hiệu lực tức thì
  const { data: appUser, error: userErr } = await adminDb
    .from("users")
    .select("id, email, name, role, isActive")
    .eq("authId" as never, authUser.id)
    .maybeSingle();

  if (userErr || !appUser || !appUser.isActive) {
    return {
      ok: false,
      response: NextResponse.json({ message: "Tài khoản không hoạt động." }, { status: 401 }),
    };
  }

  if (!allowedRoles.includes(appUser.role)) {
    return {
      ok: false,
      response: NextResponse.json({ message: "Không có quyền thực hiện thao tác này." }, { status: 403 }),
    };
  }

  return {
    ok: true,
    actor: {
      id: appUser.id,
      authId: authUser.id,
      email: appUser.email,
      name: appUser.name,
      role: appUser.role,
      ip: layIpClient(req),
    },
    adminDb,
  };
}
