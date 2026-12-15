// BR24: ADMIN xem CCCD đầy đủ (mỗi lần ghi audit_logs trong RPC xem_cccd_ma_hoa); CONSULTANT chỉ thấy 6 số đầu, phần còn lại che. Vai trò khác bị chặn.
// Body: { registrationId }. Khóa giải mã nằm trong secrets của Edge Function.
import { admin, giaiMaCccd, json, loiRpc, nguoiGoi } from "../_shared/chung.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { message: "Chỉ nhận POST" });
  const body = await req.json().catch(() => null);
  const id = Number(body?.registrationId);
  if (!Number.isInteger(id)) return json(400, { message: "Thiếu registrationId" });
  const user = nguoiGoi(req);
  const { data: role, error: loiVaiTro } = await user.rpc("auth_role");
  if (loiVaiTro || !role) return json(401, { message: "Chưa đăng nhập" });
  let enc: string | null;
  if (role === "ADMIN") {
    const { data, error } = await user.rpc("xem_cccd_ma_hoa", { reg_id: id }); // kiểm vai trò + ghi audit nằm trong RPC
    if (error) return loiRpc(error);
    enc = data;
  } else if (role === "CONSULTANT") {
    enc = (await admin().from("registrations").select("nationalId").eq("id", id).maybeSingle()).data?.nationalId ?? null;
  } else return json(403, { message: "Không có quyền xem CCCD" });
  if (!enc) return json(404, { message: "Không có hồ sơ này" });
  try {
    const plain = await giaiMaCccd(enc);
    return json(200, { nationalId: role === "ADMIN" ? plain : `${plain.slice(0, 6)}******` });
  } catch {
    return json(200, { nationalId: null }); // thiếu hoặc sai khóa: vẫn mở được hồ sơ, chỉ không hiện CCCD
  }
});
