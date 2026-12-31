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
  const rawDeferIds = Array.isArray(body.deferRegistrationIds) ? body.deferRegistrationIds : [];
  const deferRegistrationIds = [
    ...new Set(rawDeferIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0)),
  ];

  if (!Number.isInteger(classId) || classId <= 0) {
    return NextResponse.json({ message: "Mã khóa học đích không hợp lệ." }, { status: 400 });
  }
  if (enrollmentIds.length === 0 && deferRegistrationIds.length === 0) {
    return NextResponse.json({ message: "Vui lòng chọn ít nhất 1 học viên cần chuyển khóa." }, { status: 400 });
  }

  let deferredCount = 0;
  let targetCourseCode = "";
  const deferErrors: string[] = [];

  for (const regId of deferRegistrationIds) {
    const { data: dData, error: dErr } = await db.rpc("admin_doi_chua_du_dieu_kien_khoa_sau" as never, {
      p_reg_id: regId,
      p_actor_id: auth.actor.id,
      p_target_class_id: classId,
      p_note: null,
    } as never);
    if (dErr) {
      deferErrors.push(dErr.message);
    } else {
      deferredCount += 1;
      const obj = dData as { targetClassCode?: string } | null;
      if (obj?.targetClassCode) targetCourseCode = obj.targetClassCode;
    }
  }

  let assignedCount = 0;
  let scheduledCount = 0;
  let skipped: unknown[] = [];

  if (enrollmentIds.length > 0) {
    const { data, error } = await db.rpc("admin_ghep_thi_lai_vao_khoa" as never, {
      p_enrollment_ids: enrollmentIds,
      p_class_id: classId,
      p_actor_id: auth.actor.id,
    } as never);

    if (error) {
      if (deferredCount === 0) {
        return NextResponse.json(
          { message: error.message || "Không thể thêm học viên thi lại vào khóa mới." },
          { status: 400 },
        );
      }
      deferErrors.push(error.message);
    } else if (data && typeof data === "object") {
      const resObj = data as {
        assignedCount?: number;
        scheduledCount?: number;
        courseCode?: string;
        skipped?: unknown[];
      };
      assignedCount = resObj.assignedCount ?? 0;
      scheduledCount = resObj.scheduledCount ?? 0;
      skipped = resObj.skipped ?? [];
      if (resObj.courseCode) targetCourseCode = resObj.courseCode;
    }
  }

  const skippedList = Array.isArray(skipped)
    ? (skipped as { enrollmentId?: number; reason?: string }[])
    : [];
  const totalAssigned = assignedCount + deferredCount;

  if (totalAssigned === 0 && (skippedList.length > 0 || deferErrors.length > 0)) {
    const firstReason =
      skippedList.map((s) => s.reason).find(Boolean) ??
      deferErrors[0] ??
      "Không thể chuyển học viên do không cùng hạng bằng hoặc hộp số với khóa đích.";
    return NextResponse.json(
      {
        ok: false,
        message: firstReason,
        assignedCount: 0,
        deferredCount: 0,
        scheduledCount: 0,
        courseCode: targetCourseCode,
        skipped: skippedList,
        errors: deferErrors,
      },
      { status: 400 },
    );
  }

  return NextResponse.json({
    ok: true,
    assignedCount: totalAssigned,
    deferredCount,
    scheduledCount,
    courseCode: targetCourseCode,
    skipped: skippedList,
    errors: deferErrors,
  });
}
