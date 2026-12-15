import { redirect } from "next/navigation";
import { cache } from "react";
import { chayRoute, LoiHttp } from "./data/routes";
import { supabaseServer } from "./supabase";
import { trangChuCua, type Role, type User } from "./roles";

// Chạy ở server: gọi thẳng bảng ánh xạ với JWT của người xem (cookie phiên Supabase). Quyền do RLS quyết định.
export async function layDuLieuXacThuc<T>(path: string): Promise<T> {
  const [p, q = ""] = path.split("?");
  try {
    return (await chayRoute(await supabaseServer(), "GET", p, new URLSearchParams(q), undefined)) as T;
  } catch (e) {
    if (e instanceof LoiHttp && e.status === 401) redirect("/login");
    // Học viên chưa đóng đủ đợt 1: mọi trang học tập đưa về Học phí
    if (e instanceof LoiHttp && e.status === 403 && e.message === "ACCOUNT_PENDING_ACTIVATION") redirect("/student/payments");
    throw e instanceof LoiHttp ? new Error(`API ${e.status}: ${path} (${e.message})`) : e;
  }
}

const getUser = cache(() => layDuLieuXacThuc<User>("auth/me"));

export async function yeuCauDangNhap(...roles: Role[]) {
  const user = await getUser();
  if (roles.length && !roles.includes(user.role)) redirect(trangChuCua(user.role));
  return user;
}

/** Vai trò của người đang xem, hoặc null nếu là khách (kể cả phiên đã hết hạn). Không chuyển trang. */
export async function vaiTroHienTai(): Promise<Role | null> {
  const me = await (await supabaseServer()).rpc("auth_me");
  return (me.data as User | null)?.role ?? null;
}
