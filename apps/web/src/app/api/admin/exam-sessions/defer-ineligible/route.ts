import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const registrationId = Number(body.registrationId);
  const targetClassIdRaw = body.targetClassId;
  const targetClassId =
    targetClassIdRaw !== undefined && targetClassIdRaw !== null && String(targetClassIdRaw).trim() !== ""
      ? Number(targetClassIdRaw)
      : null;
  const note = String(body.note ?? "").trim().slice(0, 400) || null;

  if (!Number.isInteger(registrationId) || registrationId <= 0) {
    return NextResponse.json({ message: "Mã đăng ký dự thi không hợp lệ." }, { status: 400 });
  }
  if (targetClassId !== null && (!Number.isInteger(targetClassId) || targetClassId <= 0)) {
    return NextResponse.json({ message: "Mã khóa học đích không hợp lệ." }, { status: 400 });
  }

  const { data, error } = await db.rpc("admin_doi_chua_du_dieu_kien_khoa_sau" as never, {
    p_reg_id: registrationId,
    p_actor_id: auth.actor.id,
    p_target_class_id: targetClassId,
    p_note: note,
  } as never);

  if (error) {
    return NextResponse.json(
      { message: error.message || "Không thể dời học viên chưa đủ điều kiện sang khóa sau." },
      { status: 400 },
    );
  }

  return NextResponse.json(data ?? { ok: true });
}
