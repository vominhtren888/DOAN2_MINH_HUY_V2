import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";
import {
  provisionCourseStudentAccounts,
  type ProvisionAccountsResult,
} from "@/lib/provision-course-accounts";

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const classId = Number(body.classId);
  const finalizeCourse = Boolean(body.finalizeCourse);
  if (!Number.isInteger(classId) || classId <= 0) {
    return NextResponse.json({ message: "Mã khóa học không hợp lệ." }, { status: 400 });
  }

  const { data: cls, error: clsErr } = await db
    .from("lop_hoc")
    .select("id, code, name, licenseClassCode, transmission, teacherId")
    .eq("id", classId)
    .maybeSingle();

  if (clsErr || !cls) {
    return NextResponse.json({ message: "Không tìm thấy khóa học." }, { status: 404 });
  }
  if (!cls.teacherId) {
    return NextResponse.json(
      { message: `Khóa ${cls.code} chưa có giáo viên phụ trách. Vui lòng cập nhật giáo viên phụ trách tại trang Quản lý khóa học trước.` },
      { status: 400 },
    );
  }

  const { data: tp } = await db
    .from("ho_so_giao_vien")
    .select("id, note, nguoi_dung(id, name, isActive)")
    .eq("id", cls.teacherId)
    .maybeSingle();

  if (!tp) {
    return NextResponse.json({ message: "Giáo viên phụ trách của khóa không tồn tại." }, { status: 400 });
  }
  const gvUsr = Array.isArray(tp.nguoi_dung) ? tp.nguoi_dung[0] : tp.nguoi_dung;
  if (!gvUsr || gvUsr.isActive === false) {
    return NextResponse.json({ message: "Giáo viên phụ trách của khóa đã bị khóa." }, { status: 400 });
  }

  const [{ data: enrollments }, { data: activeAssigns }] = await Promise.all([
    db.from("ghi_danh").select("id").eq("classId", classId).neq("status", "DROPPED"),
    db.from("phan_cong_giao_vien").select("enrollmentId").is("endedAt", null),
  ]);

  const assignedSet = new Set((activeAssigns ?? []).map((a) => Number(a.enrollmentId)));
  const unassignedIds = (enrollments ?? [])
    .map((e) => Number(e.id))
    .filter((id) => !assignedSet.has(id));

  let finalized = false;
  let provisionedAccounts: ProvisionAccountsResult | null = null;
  const finalizeIfRequested = async () => {
    if (!finalizeCourse) return;
    const { data: u } = await db
      .from("lop_hoc")
      .update({ status: "IN_PROGRESS", updatedAt: new Date().toISOString() })
      .eq("id", classId)
      .in("status", ["UPCOMING", "OPEN", "IN_PROGRESS"])
      .select("id")
      .maybeSingle();
    if (u) {
      finalized = true;
      provisionedAccounts = await provisionCourseStudentAccounts(db, classId, auth.actor.id);
    }
  };

  if (unassignedIds.length === 0) {
    await finalizeIfRequested();
    return NextResponse.json({
      ok: true,
      assignedCount: 0,
      teacherName: gvUsr.name,
      courseCode: cls.code,
      finalized,
      provisionedAccounts,
      message: finalized
        ? `Đã chốt khóa ${cls.code} sang Đang đào tạo (tất cả học viên đã được phân công GV).`
        : `Tất cả học viên trong khóa ${cls.code} đã được phân công giáo viên.`,
    });
  }

  const now = new Date().toISOString();
  const rows = unassignedIds.map((enrollmentId) => ({
    enrollmentId,
    teacherId: tp.id,
    assignedById: auth.actor.id,
    startedAt: now,
    endedAt: null,
    reason: `Phân công theo giáo viên phụ trách khóa ${cls.code}`,
    updatedAt: now,
  }));

  const { error: insErr } = await db.from("phan_cong_giao_vien").insert(rows);
  if (insErr) {
    return NextResponse.json({ message: `Không thể phân công hàng loạt: ${insErr.message}` }, { status: 400 });
  }

  await db.rpc("gui_thong_bao_he_thong", {
    p_actor_id: auth.actor.id,
    p_user_id: Number(gvUsr.id),
    p_title: `Phân công ${unassignedIds.length} học viên khóa ${cls.code}`,
    p_body: `Bạn vừa được phân công phụ trách ${unassignedIds.length} học viên của khóa ${cls.code} (${cls.name}).`,
  });

  await finalizeIfRequested();

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: finalized ? "ASSIGN_UNASSIGNED_AND_FINALIZE_COURSE" : "ASSIGN_UNASSIGNED_TO_COURSE_TEACHER",
    entity: "Class",
    entityId: String(classId),
    ip: auth.actor.ip,
    after: { courseCode: cls.code, teacherId: tp.id, assignedCount: unassignedIds.length, finalized },
  });

  return NextResponse.json({
    ok: true,
    assignedCount: unassignedIds.length,
    teacherName: gvUsr.name,
    courseCode: cls.code,
    finalized,
    provisionedAccounts,
  });
}
