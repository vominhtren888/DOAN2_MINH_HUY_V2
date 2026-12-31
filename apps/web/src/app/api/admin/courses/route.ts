import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

const VALID_STATUS = new Set(["UPCOMING", "OPEN", "IN_PROGRESS", "COMPLETED"]);

async function validateCourseTeacher(
  db: Awaited<ReturnType<typeof xacThucPhienServer>> extends infer R
    ? R extends { ok: true; adminDb: infer D }
      ? D
      : never
    : never,
  teacherId: number,
  _licenseClassCode: string,
  _transmission: "AUTO" | "MANUAL",
): Promise<{ ok: true; teacherName: string } | { ok: false; message: string }> {
  const { data: tp, error } = await db
    .from("ho_so_giao_vien")
    .select("id, nguoi_dung(name, isActive)")
    .eq("id", teacherId)
    .maybeSingle();

  if (error || !tp) {
    return { ok: false, message: "Giáo viên phụ trách không tồn tại." };
  }
  const usr = Array.isArray(tp.nguoi_dung) ? tp.nguoi_dung[0] : tp.nguoi_dung;
  if (!usr || usr.isActive === false) {
    return { ok: false, message: "Giáo viên phụ trách đã bị khóa hoặc ngừng hoạt động." };
  }
  return { ok: true, teacherName: String(usr.name ?? "") };
}

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(body.code ?? "").trim().toUpperCase();
  const name = String(body.name ?? "").trim();
  const licenseClassCode = String(body.licenseClassCode ?? "B").trim().toUpperCase();
  const rawTx = String(body.transmission ?? "MANUAL").trim().toUpperCase();
  const maxSlots = Number(body.maxSlots ?? 9);
  const regOpenDate = String(body.regOpenDate ?? "").slice(0, 10);
  const regCloseDate = String(body.regCloseDate ?? "").slice(0, 10);
  const startDate = String(body.startDate ?? "").slice(0, 10);
  const endDate = String(body.endDate ?? "").slice(0, 10);
  const status = String(body.status ?? "OPEN").trim().toUpperCase();
  const teacherId = Number(body.teacherId);
  const rawIntakeId =
    body.intakeId !== undefined &&
    body.intakeId !== null &&
    String(body.intakeId).trim() !== "" &&
    String(body.intakeId) !== "AUTO"
      ? Number(body.intakeId)
      : null;

  if (!/^[A-Z0-9-]{2,24}$/.test(code)) {
    return NextResponse.json({ message: "Mã khóa học gồm 2–24 ký tự chữ hoa, số hoặc gạch nối (vd: K237-B-AUTO)." }, { status: 400 });
  }
  if (!name || name.length > 120) {
    return NextResponse.json({ message: "Tên khóa học từ 1 đến 120 ký tự." }, { status: 400 });
  }
  if (!["B", "C1"].includes(licenseClassCode) || (rawTx !== "AUTO" && rawTx !== "MANUAL")) {
    return NextResponse.json({ message: "Hạng bằng hoặc hộp số không hợp lệ." }, { status: 400 });
  }
  const transmission: "AUTO" | "MANUAL" = rawTx;
  if (!Number.isInteger(teacherId) || teacherId <= 0) {
    return NextResponse.json(
      { message: "Vui lòng chọn giáo viên phụ trách cho khóa học." },
      { status: 400 },
    );
  }
  const teacherCheck = await validateCourseTeacher(db, teacherId, licenseClassCode, transmission);
  if (!teacherCheck.ok) {
    return NextResponse.json({ message: teacherCheck.message }, { status: 400 });
  }
  if (!Number.isInteger(maxSlots) || maxSlots < 1 || maxSlots > 10) {
    return NextResponse.json(
      { message: "Chỉ tiêu mỗi khóa phải từ 1 đến 10 học viên (chuẩn trung tâm: dưới 10 HV/khóa, ~30 HV/đợt tuyển sinh)." },
      { status: 400 },
    );
  }
  if (!regOpenDate || !regCloseDate || !startDate || !endDate) {
    return NextResponse.json({ message: "Vui lòng nhập đủ 4 mốc ngày (mở đăng ký, chốt hồ sơ, khai giảng, kết thúc)." }, { status: 400 });
  }
  if (regCloseDate < regOpenDate) {
    return NextResponse.json({ message: "Ngày chốt hồ sơ phải sau hoặc bằng ngày mở đăng ký." }, { status: 400 });
  }
  if (endDate <= startDate) {
    return NextResponse.json({ message: "Ngày kết thúc khóa phải sau ngày khai giảng (chuẩn 3 tháng)." }, { status: 400 });
  }
  if (!VALID_STATUS.has(status)) {
    return NextResponse.json({ message: "Trạng thái khóa học không hợp lệ." }, { status: 400 });
  }

  // Tự động gắn/tạo đợt tuyển sinh (~30 HV/đợt) và kiểm tra tổng chỉ tiêu trong tháng
  const monthKey = startDate.slice(0, 7);
  const monthStart = `${monthKey}-01`;
  const [yy, mm] = monthKey.split("-").map(Number);
  const nextMonth = mm === 12 ? `${yy + 1}-01-01` : `${yy}-${String(mm + 1).padStart(2, "0")}-01`;

  let resolvedIntakeId: number | null = rawIntakeId;
  if (resolvedIntakeId !== null) {
    if (!Number.isInteger(resolvedIntakeId) || resolvedIntakeId <= 0) {
      return NextResponse.json({ message: "Mã đợt tuyển sinh không hợp lệ." }, { status: 400 });
    }
    const { data: intakeRow } = await db
      .from("dot_khai_giang")
      .select("id, licenseClassCode")
      .eq("id", resolvedIntakeId)
      .maybeSingle();
    if (!intakeRow) {
      return NextResponse.json({ message: "Không tìm thấy đợt tuyển sinh đã chọn." }, { status: 400 });
    }
    if (intakeRow.licenseClassCode !== licenseClassCode) {
      return NextResponse.json(
        { message: `Đợt tuyển sinh đã chọn dành cho hạng ${intakeRow.licenseClassCode}, không khớp hạng ${licenseClassCode} của khóa học.` },
        { status: 400 },
      );
    }
  } else {
    const { data: existingIntake } = await db
      .from("dot_khai_giang")
      .select("id")
      .eq("licenseClassCode", licenseClassCode)
      .gte("startDate", monthStart)
      .lt("startDate", nextMonth)
      .order("id", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (existingIntake) {
      resolvedIntakeId = Number(existingIntake.id);
    } else {
      const { data: newIntake, error: iErr } = await db
        .from("dot_khai_giang")
        .insert({
          licenseClassCode,
          startDate,
          capacity: licenseClassCode === "C1" ? 10 : 20,
          status: "OPEN",
        })
        .select("id")
        .single();
      if (iErr || !newIntake) {
        return NextResponse.json({ message: `Không thể tạo đợt tuyển sinh mới: ${iErr?.message ?? ""}` }, { status: 400 });
      }
      resolvedIntakeId = Number(newIntake.id);
    }
  }

  // Kiểm tra tổng chỉ tiêu các khóa trong cùng đợt tháng không vượt quá tổng chỉ tiêu đợt (mặc định 30 HV)
  const [{ data: monthIntakes }, { data: monthCourses }] = await Promise.all([
    db.from("dot_khai_giang").select("capacity").gte("startDate", monthStart).lt("startDate", nextMonth),
    db.from("lop_hoc").select("maxSlots").gte("startDate", monthStart).lt("startDate", nextMonth),
  ]);
  const intakeCapSum = (monthIntakes ?? []).reduce((s, x) => s + Number(x.capacity ?? 0), 0);
  const cohortCap = Math.max(30, intakeCapSum);
  const usedSlots = (monthCourses ?? []).reduce((s, x) => s + Number(x.maxSlots ?? 0), 0);
  if (usedSlots + maxSlots > cohortCap) {
    return NextResponse.json(
      {
        message: `Tổng chỉ tiêu các khóa trong đợt ${mm}/${yy} (${usedSlots} + ${maxSlots} = ${usedSlots + maxSlots} HV) vượt quá chỉ tiêu đợt tuyển sinh (${cohortCap} HV). Còn lại ${Math.max(0, cohortCap - usedSlots)} slot.`,
      },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const { data, error } = await db
    .from("lop_hoc")
    .insert({
      code,
      name,
      licenseClassCode,
      transmission,
      maxSlots,
      intakeId: resolvedIntakeId,
      regOpenDate,
      regCloseDate,
      startDate,
      endDate,
      status,
      teacherId,
      createdAt: now,
      updatedAt: now,
    })
    .select("id, code, name, licenseClassCode, transmission, maxSlots, intakeId, regOpenDate, regCloseDate, startDate, endDate, status, teacherId, createdAt, updatedAt")
    .single();

  if (error) {
    const msg = error.code === "23505" ? `Mã khóa "${code}" đã tồn tại.` : error.message;
    return NextResponse.json({ message: msg }, { status: error.code === "23505" ? 409 : 400 });
  }

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "CREATE_COURSE_COHORT",
    entity: "Class",
    entityId: String(data.id),
    after: data,
  });

  // Tùy chọn: ghép ngay các học viên chờ thi lại được Admin tick chọn khi mở khóa mới (chỉ thi chung, không học lại)
  const rawRetakeIds = Array.isArray(body.retakeEnrollmentIds) ? body.retakeEnrollmentIds : [];
  const retakeEnrollmentIds = [...new Set(rawRetakeIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))];
  let retakeResult: unknown = null;
  if (retakeEnrollmentIds.length > 0) {
    const { data: rData, error: rErr } = await db.rpc("admin_ghep_thi_lai_vao_khoa" as never, {
      p_enrollment_ids: retakeEnrollmentIds,
      p_class_id: data.id,
      p_actor_id: auth.actor.id,
    } as never);
    if (!rErr) retakeResult = rData;
    else retakeResult = { error: rErr.message };
  }

  return NextResponse.json({ ...data, retakeResult });
}

export async function PATCH(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = Number(body.id);
  if (!Number.isInteger(id)) {
    return NextResponse.json({ message: "Thiếu mã khóa học." }, { status: 400 });
  }

  const patch: {
    updatedAt: string;
    code?: string;
    name?: string;
    licenseClassCode?: string;
    transmission?: "AUTO" | "MANUAL";
    maxSlots?: number;
    intakeId?: number | null;
    regOpenDate?: string;
    regCloseDate?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    teacherId?: number | null;
  } = { updatedAt: new Date().toISOString() };
  if (body.code !== undefined) {
    const code = String(body.code).trim().toUpperCase();
    if (!/^[A-Z0-9-]{2,24}$/.test(code)) return NextResponse.json({ message: "Mã khóa không hợp lệ." }, { status: 400 });
    patch.code = code;
  }
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name || name.length > 120) return NextResponse.json({ message: "Tên khóa không hợp lệ." }, { status: 400 });
    patch.name = name;
  }
  if (body.licenseClassCode !== undefined) patch.licenseClassCode = String(body.licenseClassCode).trim().toUpperCase();
  if (body.transmission !== undefined) {
    const tx = String(body.transmission).trim().toUpperCase();
    if (tx !== "AUTO" && tx !== "MANUAL") return NextResponse.json({ message: "Hộp số không hợp lệ." }, { status: 400 });
    patch.transmission = tx;
  }
  if (body.maxSlots !== undefined) {
    const s = Number(body.maxSlots);
    if (!Number.isInteger(s) || s < 1 || s > 10) {
      return NextResponse.json(
        { message: "Chỉ tiêu mỗi khóa phải từ 1 đến 10 học viên (chuẩn trung tâm: dưới 10 HV/khóa, ~30 HV/đợt tuyển sinh)." },
        { status: 400 },
      );
    }
    patch.maxSlots = s;
  }
  if (body.intakeId !== undefined) {
    if (body.intakeId === null || body.intakeId === "") {
      patch.intakeId = null;
    } else {
      const iId = Number(body.intakeId);
      if (!Number.isInteger(iId) || iId <= 0) {
        return NextResponse.json({ message: "Mã đợt tuyển sinh không hợp lệ." }, { status: 400 });
      }
      patch.intakeId = iId;
    }
  }
  if (body.regOpenDate !== undefined) patch.regOpenDate = String(body.regOpenDate).slice(0, 10);
  if (body.regCloseDate !== undefined) patch.regCloseDate = String(body.regCloseDate).slice(0, 10);
  if (body.startDate !== undefined) patch.startDate = String(body.startDate).slice(0, 10);
  if (body.endDate !== undefined) patch.endDate = String(body.endDate).slice(0, 10);
  if (body.status !== undefined) {
    const st = String(body.status).trim().toUpperCase();
    if (!VALID_STATUS.has(st)) return NextResponse.json({ message: "Trạng thái không hợp lệ." }, { status: 400 });
    patch.status = st;
  }
  if (body.teacherId !== undefined || patch.licenseClassCode !== undefined || patch.transmission !== undefined) {
    const { data: currentRow } = await db
      .from("lop_hoc")
      .select("licenseClassCode, transmission, teacherId")
      .eq("id", id)
      .maybeSingle();
    if (!currentRow) {
      return NextResponse.json({ message: "Không tìm thấy khóa học." }, { status: 404 });
    }
    const finalLic = patch.licenseClassCode ?? String(currentRow.licenseClassCode ?? "B");
    const finalTx = (patch.transmission ?? String(currentRow.transmission ?? "MANUAL")) as "AUTO" | "MANUAL";
    const nextTeacherId =
      body.teacherId !== undefined
        ? body.teacherId === null || body.teacherId === ""
          ? null
          : Number(body.teacherId)
        : (currentRow.teacherId as number | null);

    if (nextTeacherId !== null) {
      if (!Number.isInteger(nextTeacherId) || nextTeacherId <= 0) {
        return NextResponse.json({ message: "Mã giáo viên phụ trách không hợp lệ." }, { status: 400 });
      }
      const teacherCheck = await validateCourseTeacher(db, nextTeacherId, finalLic, finalTx);
      if (!teacherCheck.ok) {
        return NextResponse.json({ message: teacherCheck.message }, { status: 400 });
      }
      patch.teacherId = nextTeacherId;
    } else if (body.teacherId !== undefined) {
      return NextResponse.json(
        { message: "Vui lòng chọn giáo viên phụ trách tương ứng với hạng bằng và hộp số của khóa học." },
        { status: 400 },
      );
    }
  }

  const { data, error } = await db
    .from("lop_hoc")
    .update(patch)
    .eq("id", id)
    .select("id, code, name, licenseClassCode, transmission, maxSlots, intakeId, regOpenDate, regCloseDate, startDate, endDate, status, teacherId, createdAt, updatedAt")
    .single();
  if (error) {
    return NextResponse.json({ message: error.code === "23505" ? "Mã khóa bị trùng." : error.message }, { status: 400 });
  }

  // Đồng bộ 1 khóa = 1 giáo viên phụ trách cho toàn bộ học viên đang học trong khóa
  let syncedStudents = 0;
  if (patch.teacherId !== undefined && patch.teacherId !== null) {
    const newTeacherId = patch.teacherId;
    const { data: classEnrollments } = await db
      .from("ghi_danh")
      .select("id")
      .eq("classId", id)
      .neq("status", "DROPPED");
    const enrIds = (classEnrollments ?? []).map((e) => Number(e.id));
    if (enrIds.length > 0) {
      const { data: activeAssigns } = await db
        .from("phan_cong_giao_vien")
        .select("id, enrollmentId, teacherId")
        .in("enrollmentId", enrIds)
        .is("endedAt", null);
      const activeByEnr = new Map<number, { id: number; teacherId: number }>();
      for (const a of activeAssigns ?? []) {
        activeByEnr.set(Number(a.enrollmentId), { id: Number(a.id), teacherId: Number(a.teacherId) });
      }
      const nowIso = new Date().toISOString();
      const closeIds: number[] = [];
      const newRows: {
        enrollmentId: number;
        teacherId: number;
        assignedById: number;
        startedAt: string;
        endedAt: null;
        reason: string;
        updatedAt: string;
      }[] = [];
      for (const enrId of enrIds) {
        const cur = activeByEnr.get(enrId);
        if (cur?.teacherId === newTeacherId) continue;
        if (cur) closeIds.push(cur.id);
        newRows.push({
          enrollmentId: enrId,
          teacherId: newTeacherId,
          assignedById: auth.actor.id,
          startedAt: nowIso,
          endedAt: null,
          reason: `Đồng bộ giáo viên phụ trách duy nhất của khóa ${data.code}`,
          updatedAt: nowIso,
        });
      }
      if (closeIds.length > 0) {
        await db.from("phan_cong_giao_vien").update({ endedAt: nowIso, updatedAt: nowIso }).in("id", closeIds);
      }
      if (newRows.length > 0) {
        await db.from("phan_cong_giao_vien").insert(newRows);
        syncedStudents = newRows.length;
      }
    }
  }

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "UPDATE_COURSE_COHORT",
    entity: "Class",
    entityId: String(id),
    after: { ...patch, syncedStudents },
  });

  return NextResponse.json({ ...data, syncedStudents });
}

export async function DELETE(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) {
    return NextResponse.json({ message: "Thiếu mã khóa cần xóa." }, { status: 400 });
  }

  const { count } = await db.from("ghi_danh").select("id", { count: "exact", head: true }).eq("classId", id);
  if ((count ?? 0) > 0) {
    return NextResponse.json(
      { message: `Khóa này đang có ${count} học viên. Vui lòng chuyển học viên sang khóa khác trước khi xóa.` },
      { status: 409 },
    );
  }

  await db.from("lich_ly_thuyet").delete().eq("classId", id);
  const { error } = await db.from("lop_hoc").delete().eq("id", id);
  if (error) return NextResponse.json({ message: error.message }, { status: 400 });

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "DELETE_COURSE_COHORT",
    entity: "Class",
    entityId: String(id),
  });

  return NextResponse.json({ ok: true });
}
