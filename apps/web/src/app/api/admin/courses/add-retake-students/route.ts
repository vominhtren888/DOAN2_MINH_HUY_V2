import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const classId = Number(body.classId);
  const rawIds = Array.isArray(body.enrollmentIds) ? body.enrollmentIds : [];
  const enrollmentIds = [...new Set(rawIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))];

  if (!Number.isInteger(classId) || classId <= 0) {
    return NextResponse.json({ message: "Mã khóa học đích không hợp lệ." }, { status: 400 });
  }
  if (enrollmentIds.length === 0) {
    return NextResponse.json({ message: "Vui lòng chọn ít nhất 1 học viên chờ thi lại." }, { status: 400 });
  }

  const { data, error } = await db.rpc("admin_ghep_thi_lai_vao_khoa" as never, {
    p_enrollment_ids: enrollmentIds,
    p_class_id: classId,
    p_actor_id: auth.actor.id,
  } as never);

  if (error) {
    return NextResponse.json({ message: error.message || "Không thể thêm học viên thi lại vào khóa mới." }, { status: 400 });
  }

  return NextResponse.json(data ?? { ok: true });
}
