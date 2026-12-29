import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "").trim() || "MinhHuy@2026";
  const note = String(body.note ?? "").trim() || null;

  if (!name || name.length > 100) {
    return NextResponse.json({ message: "Họ tên giáo viên từ 1 đến 100 ký tự." }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ message: "Email không hợp lệ." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ message: "Mật khẩu phải từ 8 ký tự trở lên." }, { status: 400 });
  }

  const { data: dup } = await db.from("nguoi_dung").select("id").eq("email", email).maybeSingle();
  if (dup) {
    return NextResponse.json({ message: "Email này đã tồn tại trong hệ thống." }, { status: 409 });
  }

  const { data: authData, error: authErr } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name, role: "TEACHER" },
  });
  if (authErr || !authData.user) {
    return NextResponse.json({ message: authErr?.message ?? "Không tạo được tài khoản giáo viên." }, { status: 400 });
  }

  const now = new Date().toISOString();
  const { data: userRow, error: userErr } = await db
    .from("nguoi_dung")
    .insert({ authId: authData.user.id, email, name, role: "TEACHER", isActive: true, updatedAt: now })
    .select("id")
    .single();

  if (userErr || !userRow) {
    await db.auth.admin.deleteUser(authData.user.id);
    return NextResponse.json({ message: userErr?.message ?? "Không lưu được người dùng." }, { status: 500 });
  }

  const { data: teacherRow, error: tErr } = await db
    .from("ho_so_giao_vien")
    .insert({ userId: userRow.id, note, updatedAt: now })
    .select("id")
    .single();

  if (tErr || !teacherRow) {
    return NextResponse.json({ message: tErr?.message ?? "Không tạo được hồ sơ giáo viên." }, { status: 500 });
  }

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "CREATE_TEACHER",
    entity: "Teacher",
    entityId: String(teacherRow.id),
    after: { email, name, note },
  });

  return NextResponse.json({ id: teacherRow.id, userId: userRow.id, email, name });
}

export async function PATCH(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const teacherId = Number(body.teacherId);
  if (!Number.isInteger(teacherId)) {
    return NextResponse.json({ message: "Thiếu mã giáo viên." }, { status: 400 });
  }

  const { data: t } = await db.from("ho_so_giao_vien").select("id, userId").eq("id", teacherId).maybeSingle();
  if (!t) return NextResponse.json({ message: "Không tìm thấy giáo viên." }, { status: 404 });

  const name = body.name !== undefined ? String(body.name).trim() : undefined;
  const note = body.note !== undefined ? (String(body.note).trim() || null) : undefined;
  const isActive = body.isActive !== undefined ? Boolean(body.isActive) : undefined;

  if (name !== undefined && (!name || name.length > 100)) {
    return NextResponse.json({ message: "Họ tên từ 1 đến 100 ký tự." }, { status: 400 });
  }

  const now = new Date().toISOString();
  if (name !== undefined || isActive !== undefined) {
    await db
      .from("nguoi_dung")
      .update({
        ...(name !== undefined ? { name } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        updatedAt: now,
      })
      .eq("id", t.userId);
  }
  if (note !== undefined) {
    await db.from("ho_so_giao_vien").update({ note, updatedAt: now }).eq("id", teacherId);
  }

  const isRestore = body.restore === true && isActive === true;
  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: isRestore ? "RESTORE_TEACHER" : "UPDATE_TEACHER",
    entity: "Teacher",
    entityId: String(teacherId),
    after: { name, note, isActive, ...(isRestore ? { restored: true } : {}) },
  });

  return NextResponse.json({
    ok: true,
    ...(isRestore ? { restored: true, message: "Đã hồi phục tài khoản giáo viên." } : {}),
  });
}

export async function DELETE(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const url = new URL(req.url);
  const teacherId = Number(url.searchParams.get("teacherId"));
  if (!Number.isInteger(teacherId)) {
    return NextResponse.json({ message: "Thiếu mã giáo viên cần xóa." }, { status: 400 });
  }

  const { data: t } = await db
    .from("ho_so_giao_vien")
    .select("id, userId, nguoi_dung(authId)")
    .eq("id", teacherId)
    .maybeSingle();

  if (!t) return NextResponse.json({ message: "Không tìm thấy giáo viên." }, { status: 404 });

  const { count: activeAssigns } = await db
    .from("phan_cong_giao_vien")
    .select("id", { count: "exact", head: true })
    .eq("teacherId", teacherId)
    .is("endedAt", null);

  if ((activeAssigns ?? 0) > 0) {
    return NextResponse.json(
      { message: `Giáo viên đang phụ trách ${activeAssigns} học viên. Vui lòng chuyển phân công sang giáo viên khác trước khi xóa.` },
      { status: 409 },
    );
  }

  const usr = Array.isArray(t.nguoi_dung) ? t.nguoi_dung[0] : t.nguoi_dung;
  const authId = usr?.authId as string | undefined;
  const now = new Date().toISOString();

  // Luôn xóa mềm (khóa tạm isActive = false + thu hồi phiên) để Admin có thể Hồi phục lại tài khoản bất cứ lúc nào
  await db.from("nguoi_dung").update({ isActive: false, updatedAt: now }).eq("id", t.userId);
  if (authId) {
    try {
      await db.rpc("thu_hoi_phien", { auth_id: authId });
    } catch {
      // Không chặn kết quả chính
    }
  }

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "DEACTIVATE_TEACHER",
    entity: "Teacher",
    entityId: String(teacherId),
    after: { mode: "soft_delete_restorable" },
  });

  return NextResponse.json({
    deleted: "archived",
    teacherId,
    message: "Đã xóa (tạm khóa) tài khoản giáo viên. Bạn có thể bấm Hồi phục lại tài khoản bất cứ lúc nào.",
  });
}
