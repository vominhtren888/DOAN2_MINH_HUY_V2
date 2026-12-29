import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { FormDoiMatKhau } from "./password-form";
import { XinCapLaiMatKhau, type PendingResetInfo } from "./request-reset-card";

export default async function TrangDoiMatKhau() {
  const user = await yeuCauDangNhap();
  const canRequestReset = user.role === "STUDENT" || user.role === "TEACHER";
  let initialPending: PendingResetInfo | null = null;

  if (canRequestReset) {
    const sb = await supabaseServer();
    const { data } = await sb
      .from("yeu_cau_cap_lai_mat_khau" as never)
      .select("id, note, createdAt")
      .eq("userId", user.id)
      .eq("status", "PENDING")
      .maybeSingle();
    initialPending = (data as unknown as PendingResetInfo | null) ?? null;
  }

  return (
    <div className="max-w-md">
      <h1 className="mb-6 text-2xl font-extrabold">Đổi mật khẩu</h1>
      <FormDoiMatKhau />
      {canRequestReset ? <XinCapLaiMatKhau initialPending={initialPending} /> : null}
    </div>
  );
}
