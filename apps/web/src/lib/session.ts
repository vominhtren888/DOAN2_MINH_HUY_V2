import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { trangChuCua, type Role, type User } from "./roles";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

// Chạy ở server: chuyển cookie của người xem sang API. Quyền do API quyết định.
export async function layDuLieuXacThuc<T>(path: string): Promise<T> {
  const token = (await cookies()).get("mh_token")?.value;
  if (!token) redirect("/login");
  const res = await fetch(`${API_URL}/api/${path}`, {
    headers: { cookie: `mh_token=${token}` },
    cache: "no-store",
  });
  if (res.status === 401) redirect("/login");
  // Học viên chưa đóng đủ đợt 1: mọi trang học tập đưa về Học phí
  if (res.status === 403 && (await res.clone().json().catch(() => null))?.code === "ACCOUNT_PENDING_ACTIVATION")
    redirect("/student/payments");
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

const getUser = cache(() => layDuLieuXacThuc<User>("auth/me"));

export async function yeuCauDangNhap(...roles: Role[]) {
  const user = await getUser();
  if (roles.length && !roles.includes(user.role)) redirect(trangChuCua(user.role));
  return user;
}

/** Vai trò của người đang xem, hoặc null nếu là khách (kể cả cookie đã hết hạn). Không chuyển trang. */
export async function vaiTroHienTai(): Promise<Role | null> {
  const token = (await cookies()).get("mh_token")?.value;
  if (!token) return null;
  const res = await fetch(`${API_URL}/api/auth/me`, { headers: { cookie: `mh_token=${token}` }, cache: "no-store" }).catch(() => null);
  return res?.ok ? ((await res.json()) as User).role : null;
}
