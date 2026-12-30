import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { chayRoute, LoiHttp } from "./data/routes";
import { supabaseServer } from "./supabase";
import { trangChuCua, type Role, type User } from "./roles";

// Chạy ở server: gọi thẳng bảng ánh xạ với JWT của người xem (cookie phiên Supabase). Quyền do RLS quyết định.
export function layDuLieuXacThuc<T>(path: string): Promise<T> {
  return docMotLan(path) as Promise<T>;
}

function laLoiTamThoi(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e ?? "");
  return /statement timeout|fetch failed|ECONNRESET|ETIMEDOUT|network|503|502|504/i.test(msg);
}

// React cache: cùng đường dẫn trong một lượt render chỉ gọi Supabase một lần (khung và trang hay hỏi trùng). Không giữ sang request khác.
const docMotLan = cache(async (path: string): Promise<unknown> => {
  const [p, q = ""] = path.split("?");
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await chayRoute(await supabaseServer(), "GET", p, new URLSearchParams(q), undefined);
    } catch (e) {
      if (e instanceof LoiHttp && e.status === 401) redirect("/login");
      // Học viên chưa đóng đủ đợt 1: mọi trang học tập đưa về Học phí
      if (e instanceof LoiHttp && e.status === 403 && e.message === "ACCOUNT_PENDING_ACTIVATION") redirect("/student/payments");
      // Tự thử lại 1 lần cho lệnh đọc GET nếu gặp timeout / lỗi mạng thoáng qua
      if (attempt === 0 && laLoiTamThoi(e)) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
      throw e instanceof LoiHttp ? new Error(`API ${e.status}: ${path} (${e.message})`) : e;
    }
  }
  return null;
});

/**
 * Bắt đầu tải trước khi chờ kiểm vai trò, đỡ một lượt khứ hồi. Lần gọi layDuLieuXacThuc cùng đường dẫn sau đó dùng lại kết quả (React cache).
 * Trang vẫn phải await yeuCauDangNhap trước khi đọc: sai vai trò thì chuyển trang, lỗi tải sớm bị bỏ qua.
 */
export function taiTruoc(...paths: string[]) {
  for (const p of paths) layDuLieuXacThuc(p).catch(() => {});
}

export async function yeuCauDangNhap(...roles: Role[]) {
  const user = await layDuLieuXacThuc<User>("auth/me");
  if (roles.length && !roles.includes(user.role)) redirect(trangChuCua(user.role));
  return user;
}

/** Vai trò của người đang xem, hoặc null nếu là khách (kể cả phiên đã hết hạn). Không chuyển trang. */
export async function vaiTroHienTai(): Promise<Role | null> {
  const sb = await supabaseServer();
  // Khách không có cookie phiên: khỏi tốn một lượt hỏi Supabase
  if (!(await cookies()).getAll().some((c) => /^sb-.+-auth-token/.test(c.name))) return null;
  const me = await sb.rpc("auth_me");
  return (me.data as User | null)?.role ?? null;
}
