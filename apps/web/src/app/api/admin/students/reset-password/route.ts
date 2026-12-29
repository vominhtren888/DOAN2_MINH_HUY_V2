import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

const DEFAULT_RESET_PASSWORD = "MinhHuy@2026";

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const userId = Number(body.userId);
  const password = DEFAULT_RESET_PASSWORD;

  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ message: "Thiếu mã tài khoản học viên." }, { status: 400 });
  }

  const { data: target, error: targetErr } = await db
    .from("nguoi_dung")
    .select("id, authId, email, name, role")
    .eq("id", userId)
    .maybeSingle();

  if (targetErr || !target || !target.authId) {
    return NextResponse.json({ message: "Không tìm thấy tài khoản học viên." }, { status: 404 });
  }
  if (target.role !== "STUDENT") {
    return NextResponse.json({ message: "Chức năng này chỉ áp dụng cho tài khoản học viên." }, { status: 400 });
  }

  const { error: updateErr } = await db.auth.admin.updateUserById(target.authId, { password });
  if (updateErr) {
    return NextResponse.json({ message: updateErr.message || "Không đặt lại được mật khẩu." }, { status: 500 });
  }

  // Thu hồi phiên cũ để bắt buộc đăng nhập lại bằng mật khẩu mới
  try {
    await db.rpc("thu_hoi_phien", { auth_id: target.authId });
  } catch {
    // Không chặn kết quả chính
  }

  const now = new Date().toISOString();
  const { error: resolveErr } = await db
    .from("yeu_cau_cap_lai_mat_khau" as never)
    .update({
      status: "RESOLVED",
      resolvedAt: now,
      resolvedById: auth.actor.id,
    } as never)
    .eq("userId", target.id)
    .eq("status", "PENDING");

  if (resolveErr) {
    console.error("Không đánh dấu resolved yeu_cau_cap_lai_mat_khau:", resolveErr.message);
  }

  try {
    await db.from("nhat_ky_thao_tac").insert({
      actorId: auth.actor.id,
      action: "RESET_PASSWORD",
      entity: "nguoi_dung",
      entityId: String(target.id),
      after: { source: "admin/students", email: target.email },
      ip: auth.actor.ip,
    });
  } catch {
    // Không chặn kết quả chính
  }

  // Gửi thông báo xuống hộp thư học viên kèm mật khẩu mới ở dạng ẩn [[PW:...]] (có nút con mắt hiện/ẩn trên UI)
  try {
    await db.rpc("gui_thong_bao_he_thong", {
      p_actor_id: auth.actor.id,
      p_user_id: target.id,
      p_title: "Mật khẩu tài khoản đã được cấp lại",
      p_body: [
        "Quản trị viên đã cấp lại mật khẩu mới cho tài khoản của bạn (các phiên đăng nhập cũ đã được thu hồi).",
        `Mật khẩu mới: [[PW:${password}]]`,
        "Vui lòng đổi sang mật khẩu khác ngay tại mục Đổi mật khẩu để đảm bảo bảo mật.",
      ].join("\n"),
    });
  } catch {
    // Không chặn kết quả chính
  }

  return NextResponse.json({
    ok: true,
    userId: target.id,
    name: target.name,
    email: target.email,
    password,
    message: `Đã cấp lại mật khẩu cho học viên ${target.name}.`,
  });
}

export async function DELETE(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const requestId = Number(url.searchParams.get("requestId"));
  if (!Number.isInteger(requestId) || requestId <= 0) {
    return NextResponse.json({ message: "Thiếu mã yêu cầu." }, { status: 400 });
  }

  const now = new Date().toISOString();
  const { error } = await auth.adminDb
    .from("yeu_cau_cap_lai_mat_khau" as never)
    .update({
      status: "REJECTED",
      resolvedAt: now,
      resolvedById: auth.actor.id,
    } as never)
    .eq("id", requestId)
    .eq("status", "PENDING");

  if (error) {
    return NextResponse.json({ message: "Không đóng được yêu cầu." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, message: "Đã đóng yêu cầu cấp lại mật khẩu." });
}
