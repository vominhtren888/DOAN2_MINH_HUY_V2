import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

const VALID_STATUS = new Set(["UPCOMING", "OPEN", "IN_PROGRESS", "COMPLETED"]);

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(body.code ?? "").trim().toUpperCase();
  const name = String(body.name ?? "").trim();
  const licenseClassCode = String(body.licenseClassCode ?? "B").trim().toUpperCase();
  const rawTx = String(body.transmission ?? "MANUAL").trim().toUpperCase();
  const maxSlots = Number(body.maxSlots ?? 30);
  const regOpenDate = String(body.regOpenDate ?? "").slice(0, 10);
  const regCloseDate = String(body.regCloseDate ?? "").slice(0, 10);
  const startDate = String(body.startDate ?? "").slice(0, 10);
  const endDate = String(body.endDate ?? "").slice(0, 10);
  const status = String(body.status ?? "OPEN").trim().toUpperCase();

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
  if (!Number.isInteger(maxSlots) || maxSlots < 1 || maxSlots > 500) {
    return NextResponse.json({ message: "Chỉ tiêu tối đa phải từ 1 đến 500 học viên." }, { status: 400 });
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

  const now = new Date().toISOString();
  const { data, error } = await db
    .from("lop_hoc")
    .insert({
      code,
      name,
      licenseClassCode,
      transmission,
      maxSlots,
      regOpenDate,
      regCloseDate,
      startDate,
      endDate,
      status,
      createdAt: now,
      updatedAt: now,
    })
    .select("id, code, name, licenseClassCode, transmission, maxSlots, regOpenDate, regCloseDate, startDate, endDate, status, createdAt, updatedAt")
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
    regOpenDate?: string;
    regCloseDate?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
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
    if (!Number.isInteger(s) || s < 1 || s > 500) return NextResponse.json({ message: "Chỉ tiêu từ 1–500." }, { status: 400 });
    patch.maxSlots = s;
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

  const { data, error } = await db
    .from("lop_hoc")
    .update(patch)
    .eq("id", id)
    .select("id, code, name, licenseClassCode, transmission, maxSlots, regOpenDate, regCloseDate, startDate, endDate, status, createdAt, updatedAt")
    .single();
  if (error) {
    return NextResponse.json({ message: error.code === "23505" ? "Mã khóa bị trùng." : error.message }, { status: 400 });
  }

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "UPDATE_COURSE_COHORT",
    entity: "Class",
    entityId: String(id),
    after: patch,
  });

  return NextResponse.json(data);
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
