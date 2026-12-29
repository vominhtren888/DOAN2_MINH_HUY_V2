import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

export type PasswordResetRequestRow = {
  id: number;
  userId: number;
  note: string | null;
  status: "PENDING" | "RESOLVED" | "REJECTED";
  createdAt: string;
  resolvedAt: string | null;
  resolvedById: number | null;
};

export async function GET(req: Request) {
  const auth = await xacThucPhienServer(req, ["STUDENT", "TEACHER"]);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.adminDb
    .from("yeu_cau_cap_lai_mat_khau" as never)
    .select("id, userId, note, status, createdAt, resolvedAt, resolvedById")
    .eq("userId", auth.actor.id)
    .eq("status", "PENDING")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ message: "Không tải được trạng thái yêu cầu." }, { status: 500 });
  }

  return NextResponse.json({ pending: (data as unknown as PasswordResetRequestRow | null) ?? null });
}

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["STUDENT", "TEACHER"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const note = String(body.note ?? "").trim().slice(0, 500) || null;

  const { data: existing } = await db
    .from("yeu_cau_cap_lai_mat_khau" as never)
    .select("id, userId, note, status, createdAt, resolvedAt, resolvedById")
    .eq("userId", auth.actor.id)
    .eq("status", "PENDING")
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      {
        message: "Bạn đã gửi yêu cầu cấp lại mật khẩu đang chờ xử lý. Vui lòng chờ quản trị viên hỗ trợ.",
        pending: existing as unknown as PasswordResetRequestRow,
      },
      { status: 409 },
    );
  }

  const { data: created, error } = await db
    .from("yeu_cau_cap_lai_mat_khau" as never)
    .insert({
      userId: auth.actor.id,
      note,
      status: "PENDING",
    } as never)
    .select("id, userId, note, status, createdAt, resolvedAt, resolvedById")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { message: "Bạn đã gửi yêu cầu cấp lại mật khẩu đang chờ xử lý." },
        { status: 409 },
      );
    }
    return NextResponse.json({ message: "Không gửi được yêu cầu. Vui lòng thử lại." }, { status: 500 });
  }

  // Gửi thông báo nội bộ cho tất cả quản trị viên đang hoạt động
  try {
    const { data: admins } = await db
      .from("nguoi_dung")
      .select("id")
      .eq("role", "ADMIN")
      .eq("isActive", true);

    const roleLabel = auth.actor.role === "TEACHER" ? "Giáo viên" : "Học viên";
    const adminPath = auth.actor.role === "TEACHER" ? "/admin/teachers" : "/admin/students";
    const adminSection = auth.actor.role === "TEACHER" ? "Quản lý giáo viên" : "Quản lý học viên";
    const notifTitle = `Yêu cầu cấp lại mật khẩu: ${auth.actor.name}`;
    const notifBody = [
      `${roleLabel} ${auth.actor.name} (${auth.actor.email}) vừa gửi yêu cầu xin cấp lại mật khẩu từ trang Đổi mật khẩu.`,
      note ? `Ghi chú: ${note}` : null,
      `Vào mục ${adminSection} (${adminPath}) để cấp lại mật khẩu cho ${roleLabel.toLowerCase()}.`,
    ]
      .filter(Boolean)
      .join("\n");

    for (const adm of admins ?? []) {
      await db.rpc("gui_thong_bao_he_thong", {
        p_actor_id: auth.actor.id,
        p_user_id: adm.id,
        p_title: notifTitle,
        p_body: notifBody,
      });
    }
  } catch {
    // Không làm fail yêu cầu chính nếu lỗi gửi thông báo phụ
  }

  try {
    await db.from("nhat_ky_thao_tac").insert({
      actorId: auth.actor.id,
      action: "REQUEST_PASSWORD_RESET",
      entity: "nguoi_dung",
      entityId: String(auth.actor.id),
      after: { requestId: (created as unknown as PasswordResetRequestRow).id },
      ip: auth.actor.ip,
    });
  } catch {
    // Không chặn kết quả chính
  }

  return NextResponse.json({
    ok: true,
    pending: created as unknown as PasswordResetRequestRow,
    message: "Đã gửi yêu cầu cấp lại mật khẩu cho quản trị viên.",
  });
}
