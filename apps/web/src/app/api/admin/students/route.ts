import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^0\d{9}$/;

function makeRegCode(): string {
  return `MH${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const fullName = String(body.fullName ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const phone = String(body.phone ?? "").trim().replace(/\s+/g, "");
  const password = String(body.password ?? "").trim() || "MinhHuy@2026";
  const licenseClassCode = String(body.licenseClassCode ?? "B").trim().toUpperCase();
  const transmission = String(body.transmission ?? "MANUAL").trim().toUpperCase();
  const classId = body.classId ? Number(body.classId) : null;
  const paidNow = body.paidNow === true;

  if (!fullName || fullName.length > 100) {
    return NextResponse.json({ message: "Họ tên học viên từ 1 đến 100 ký tự." }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ message: "Email không đúng định dạng." }, { status: 400 });
  }
  if (!PHONE_RE.test(phone)) {
    return NextResponse.json({ message: "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ message: "Mật khẩu phải từ 8 ký tự trở lên." }, { status: 400 });
  }
  if (!["B", "C1"].includes(licenseClassCode) || (transmission !== "AUTO" && transmission !== "MANUAL")) {
    return NextResponse.json({ message: "Hạng GPLX hoặc hộp số không hợp lệ." }, { status: 400 });
  }
  const txEnum: "AUTO" | "MANUAL" = transmission;

  const { data: courseRow } = await db
    .from("khoa_hoc")
    .select("id, tuition")
    .eq("licenseClassCode", licenseClassCode)
    .eq("transmission", txEnum)
    .maybeSingle();

  if (!courseRow) {
    return NextResponse.json({ message: `Không có gói khóa học Hạng ${licenseClassCode} (${transmission}).` }, { status: 400 });
  }

  // Kiểm tra khóa học mục tiêu (trạng thái & chỉ tiêu)
  if (classId) {
    const { data: cls } = await db
      .from("lop_hoc")
      .select("id, code, licenseClassCode, maxSlots, status")
      .eq("id", classId)
      .maybeSingle();
    if (!cls) {
      return NextResponse.json({ message: "Khóa học đã chọn không tồn tại." }, { status: 400 });
    }
    if (cls.status !== "OPEN" && cls.status !== "IN_PROGRESS") {
      return NextResponse.json({ message: `Khóa ${cls.code} đã đóng hoặc chưa mở tuyển sinh.` }, { status: 400 });
    }
    if (cls.licenseClassCode !== licenseClassCode) {
      return NextResponse.json({ message: `Khóa ${cls.code} thuộc hạng ${cls.licenseClassCode}, không khớp hạng đã chọn.` }, { status: 400 });
    }
    const { count } = await db
      .from("ghi_danh")
      .select("id", { count: "exact", head: true })
      .eq("classId", classId)
      .neq("status", "DROPPED");
    if ((count ?? 0) >= cls.maxSlots) {
      return NextResponse.json({ message: `Khóa ${cls.code} đã đủ chỉ tiêu tối đa (${count}/${cls.maxSlots}).` }, { status: 409 });
    }
  }

  const { data: dup } = await db.from("nguoi_dung").select("id").eq("email", email).maybeSingle();
  if (dup) {
    return NextResponse.json({ message: "Email này đã tồn tại trong hệ thống." }, { status: 409 });
  }

  const { data: authData, error: authErr } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name: fullName, role: "STUDENT" },
  });
  if (authErr || !authData.user) {
    return NextResponse.json({ message: authErr?.message ?? "Không tạo được tài khoản Auth." }, { status: 400 });
  }

  const now = new Date().toISOString();
  const { data: userRow, error: userErr } = await db
    .from("nguoi_dung")
    .insert({ authId: authData.user.id, email, name: fullName, role: "STUDENT", isActive: true, updatedAt: now })
    .select("id")
    .single();

  if (userErr || !userRow) {
    await db.auth.admin.deleteUser(authData.user.id);
    return NextResponse.json({ message: userErr?.message ?? "Không lưu được người dùng." }, { status: 500 });
  }

  const { data: studentProfile, error: spErr } = await db
    .from("ho_so_hoc_vien")
    .insert({ userId: userRow.id, updatedAt: now })
    .select("id")
    .single();

  if (spErr || !studentProfile) {
    return NextResponse.json({ message: spErr?.message ?? "Không tạo được hồ sơ học viên." }, { status: 500 });
  }

  const regCode = makeRegCode();
  const fakeCccdHash = createHash("sha256").update(`${email}-${Date.now()}`).digest("hex");
  const { data: regRow, error: regErr } = await db
    .from("ho_so_dang_ky")
    .insert({
      code: regCode,
      fullName,
      birthDate: "2000-01-01",
      phone,
      email,
      nationalId: "ENC_ADMIN_CREATED",
      nationalIdHash: fakeCccdHash,
      address: "Bạc Liêu",
      consentAt: now,
      courseId: courseRow.id,
      status: "APPROVED",
      feeSchedule: [2000],
      leadSource: "ZALO",
      updatedAt: now,
    })
    .select("id")
    .single();

  if (regErr || !regRow) {
    return NextResponse.json({ message: regErr?.message ?? "Không tạo được hồ sơ đăng ký." }, { status: 500 });
  }

  const { data: enrollRow, error: enrErr } = await db
    .from("ghi_danh")
    .insert({
      studentId: studentProfile.id,
      registrationId: regRow.id,
      classId,
      status: "STUDYING",
      enrolledAt: now,
      updatedAt: now,
    })
    .select("id")
    .single();

  if (enrErr || !enrollRow) {
    return NextResponse.json({ message: enrErr?.message ?? "Không tạo được ghi danh học viên." }, { status: 500 });
  }

  if (paidNow) {
    const orderCode = Number(`${Date.now().toString().slice(-7)}${Math.floor(Math.random() * 90 + 10)}`);
    await db.from("giao_dich_thanh_toan").insert({
      registrationId: regRow.id,
      installment: 1,
      orderCode,
      amount: 2000,
      channel: "CASH",
      status: "PAID",
      paidAt: now,
      recordedById: auth.actor.id,
      transactionRef: `TM-${regCode}`,
      updatedAt: now,
    });
  }

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "CREATE_STUDENT_MANUAL",
    entity: "Enrollment",
    entityId: String(enrollRow.id),
    after: { email, fullName, classId, paidNow },
  });

  return NextResponse.json({
    enrollmentId: enrollRow.id,
    userId: userRow.id,
    registrationId: regRow.id,
    code: regCode,
    email,
    password,
  });
}

export async function PATCH(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const enrollmentId = Number(body.enrollmentId);
  if (!Number.isInteger(enrollmentId)) {
    return NextResponse.json({ message: "Thiếu mã ghi danh học viên." }, { status: 400 });
  }

  const { data: enr } = await db
    .from("ghi_danh")
    .select("id, studentId, registrationId, classId, status, ho_so_hoc_vien(userId), ho_so_dang_ky(courseId, khoa_hoc(licenseClassCode))")
    .eq("id", enrollmentId)
    .maybeSingle();

  if (!enr) {
    return NextResponse.json({ message: "Không tìm thấy học viên." }, { status: 404 });
  }

  const sp = Array.isArray(enr.ho_so_hoc_vien) ? enr.ho_so_hoc_vien[0] : enr.ho_so_hoc_vien;
  const userId = sp?.userId as number | undefined;
  const fullName = body.fullName !== undefined ? String(body.fullName).trim() : undefined;
  const phone = body.phone !== undefined ? String(body.phone).trim().replace(/\s+/g, "") : undefined;
  const rawStatus = body.status !== undefined ? String(body.status).trim().toUpperCase() : undefined;
  const normalizedStatus = rawStatus === "RESERVED" ? "SUSPENDED" : rawStatus === "GRADUATED" ? "COMPLETED" : rawStatus;
  const VALID_ENROLL_STATUS = ["STUDYING", "SUSPENDED", "EXAMINING", "COMPLETED", "LICENSED", "DROPPED"] as const;
  type TrainingStatusEnum = (typeof VALID_ENROLL_STATUS)[number];
  const classId = body.classId !== undefined ? (body.classId ? Number(body.classId) : null) : undefined;
  const isActive = body.isActive !== undefined ? Boolean(body.isActive) : undefined;

  if (fullName !== undefined && (!fullName || fullName.length > 100)) {
    return NextResponse.json({ message: "Họ tên từ 1 đến 100 ký tự." }, { status: 400 });
  }
  if (phone !== undefined && phone !== "" && !PHONE_RE.test(phone)) {
    return NextResponse.json({ message: "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0." }, { status: 400 });
  }
  if (normalizedStatus !== undefined && !VALID_ENROLL_STATUS.includes(normalizedStatus as TrainingStatusEnum)) {
    return NextResponse.json({ message: "Trạng thái học viên không hợp lệ." }, { status: 400 });
  }
  const status = normalizedStatus as TrainingStatusEnum | undefined;

  if (classId !== undefined && classId !== null && classId !== enr.classId) {
    const { data: cls } = await db
      .from("lop_hoc")
      .select("id, code, maxSlots, status, licenseClassCode")
      .eq("id", classId)
      .maybeSingle();
    if (!cls) return NextResponse.json({ message: "Khóa học không tồn tại." }, { status: 400 });
    if (cls.status !== "OPEN" && cls.status !== "IN_PROGRESS") {
      return NextResponse.json({ message: `Khóa ${cls.code} đã kết thúc hoặc chưa mở tuyển sinh.` }, { status: 400 });
    }
    const { count } = await db
      .from("ghi_danh")
      .select("id", { count: "exact", head: true })
      .eq("classId", classId)
      .neq("status", "DROPPED");
    if ((count ?? 0) >= cls.maxSlots) {
      return NextResponse.json({ message: `Khóa ${cls.code} đã đủ chỉ tiêu (${count}/${cls.maxSlots}).` }, { status: 409 });
    }
  }

  const now = new Date().toISOString();
  if (userId && (fullName !== undefined || isActive !== undefined)) {
    await db
      .from("nguoi_dung")
      .update({
        ...(fullName !== undefined ? { name: fullName } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        updatedAt: now,
      })
      .eq("id", userId);
  }
  if (fullName !== undefined || phone !== undefined) {
    await db
      .from("ho_so_dang_ky")
      .update({
        ...(fullName !== undefined ? { fullName } : {}),
        ...(phone !== undefined && phone !== "" ? { phone } : {}),
        updatedAt: now,
      })
      .eq("id", enr.registrationId);
  }
  if (status !== undefined || classId !== undefined) {
    await db
      .from("ghi_danh")
      .update({
        ...(status !== undefined ? { status } : {}),
        ...(classId !== undefined ? { classId } : {}),
        updatedAt: now,
      })
      .eq("id", enrollmentId);
  }

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "UPDATE_STUDENT",
    entity: "Enrollment",
    entityId: String(enrollmentId),
    after: { fullName, phone, classId, status, isActive },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const db = auth.adminDb;

  const url = new URL(req.url);
  const enrollmentId = Number(url.searchParams.get("enrollmentId"));
  if (!Number.isInteger(enrollmentId)) {
    return NextResponse.json({ message: "Thiếu mã ghi danh cần xóa." }, { status: 400 });
  }

  const { data: enr } = await db
    .from("ghi_danh")
    .select("id, studentId, registrationId, ho_so_hoc_vien(userId, nguoi_dung(authId, email))")
    .eq("id", enrollmentId)
    .maybeSingle();

  if (!enr) {
    return NextResponse.json({ message: "Không tìm thấy học viên." }, { status: 404 });
  }

  const sp = Array.isArray(enr.ho_so_hoc_vien) ? enr.ho_so_hoc_vien[0] : enr.ho_so_hoc_vien;
  const usr = sp ? (Array.isArray(sp.nguoi_dung) ? sp.nguoi_dung[0] : sp.nguoi_dung) : null;
  const userId = sp?.userId as number | undefined;
  const authId = usr?.authId as string | undefined;

  // Kiểm tra xem học viên đã có dữ liệu đào tạo/thanh toán chưa
  const [schRes, datRes, payRes] = await Promise.all([
    db.from("lich_thuc_hanh").select("id", { count: "exact", head: true }).eq("enrollmentId", enrollmentId),
    db.from("phien_chay_dat").select("id", { count: "exact", head: true }).eq("enrollmentId", enrollmentId),
    db.from("giao_dich_thanh_toan").select("id", { count: "exact", head: true }).eq("registrationId", enr.registrationId).eq("status", "PAID"),
  ]);

  const hasHistory = (schRes.count ?? 0) > 0 || (datRes.count ?? 0) > 0 || (payRes.count ?? 0) > 0;
  const now = new Date().toISOString();

  if (hasHistory) {
    // Đã có lịch sử học/thanh toán: khóa tài khoản & chuyển trạng thái Nghỉ học + đóng phân công
    await db.from("phan_cong_giao_vien").update({ endedAt: now, updatedAt: now }).eq("enrollmentId", enrollmentId).is("endedAt", null);
    await db.from("ghi_danh").update({ status: "DROPPED", endedAt: now, updatedAt: now }).eq("id", enrollmentId);
    if (userId) await db.from("nguoi_dung").update({ isActive: false, updatedAt: now }).eq("id", userId);
    await db.from("nhat_ky_thao_tac").insert({
      actorId: auth.actor.id,
      action: "ARCHIVE_STUDENT",
      entity: "Enrollment",
      entityId: String(enrollmentId),
      after: { mode: "soft_delete_has_history" },
    });
    return NextResponse.json({ deleted: "archived", message: "Học viên đã có dữ liệu học/thanh toán nên đã chuyển sang Nghỉ học và khóa tài khoản an toàn." });
  }

  // Chưa có dữ liệu ràng buộc: xóa sạch
  await db.from("phan_cong_giao_vien").delete().eq("enrollmentId", enrollmentId);
  await db.from("luot_thi_thu").delete().eq("enrollmentId", enrollmentId);
  await db.from("tien_do_bai_hoc").delete().eq("enrollmentId", enrollmentId);
  await db.from("ghi_danh").delete().eq("id", enrollmentId);
  await db.from("giao_dich_thanh_toan").delete().eq("registrationId", enr.registrationId);
  await db.from("giay_to_hoc_vien").delete().eq("registrationId", enr.registrationId);
  await db.from("ho_so_dang_ky").delete().eq("id", enr.registrationId);
  await db.from("ho_so_hoc_vien").delete().eq("id", enr.studentId);
  if (userId) {
    await db.from("nguoi_nhan_thong_bao").delete().eq("userId", userId);
    await db.from("nguoi_dung").delete().eq("id", userId);
  }
  if (authId) {
    await db.auth.admin.deleteUser(authId).catch(() => null);
  }

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "DELETE_STUDENT",
    entity: "Enrollment",
    entityId: String(enrollmentId),
    after: { mode: "hard_delete" },
  });

  return NextResponse.json({ deleted: "hard", message: "Đã xóa hoàn toàn học viên khỏi hệ thống." });
}
