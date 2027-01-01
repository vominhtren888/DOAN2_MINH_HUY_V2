import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";
import { missingEligibilityLabels } from "@/lib/exam-progression";
import { type DieuKienDuThi, type LoaiKyThi, tenLoaiKyThi } from "@/lib/groupa";
import { gioPhutVietNam, ngayVietNam } from "@/lib/teaching-schedule-requests";

function fmtDdMmYyyy(ymd: string): string {
  const [y, m, d] = ymd.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : ymd;
}

function isoUtcNow(value: Date): string {
  return value.toISOString();
}

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["STUDENT"]);
  if (!auth.ok) return auth.response;

  const db = auth.adminDb;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const rawRegId = Number(body.registrationId);
  const rawSessionId = Number(body.sessionId);
  const rawEnrollmentId = Number(body.enrollmentId);

  const hasPositiveRegId = Number.isInteger(rawRegId) && rawRegId > 0;
  const hasSessionAndEnroll =
    Number.isInteger(rawSessionId) &&
    rawSessionId > 0 &&
    Number.isInteger(rawEnrollmentId) &&
    rawEnrollmentId > 0;

  if (!hasPositiveRegId && !hasSessionAndEnroll) {
    return NextResponse.json(
      { message: "Thiếu thông tin kỳ thi hợp lệ để xác nhận đã thi xong." },
      { status: 400 },
    );
  }

  type RegJoined = {
    id: number;
    sessionId: number;
    enrollmentId: number;
    status: string;
    attended: boolean;
    studentConfirmedAt: string | null;
    result: string | null;
    ky_thi:
      | { id: number; kind: LoaiKyThi; classId: number | null; licenseClassCode: string | null; examDate: string | null }
      | { id: number; kind: LoaiKyThi; classId: number | null; licenseClassCode: string | null; examDate: string | null }[]
      | null;
    ghi_danh:
      | {
          id: number;
          status: string;
          classId: number | null;
          ho_so_hoc_vien: { userId: number } | { userId: number }[] | null;
          lop_hoc: { code: string | null } | { code: string | null }[] | null;
        }
      | {
          id: number;
          status: string;
          classId: number | null;
          ho_so_hoc_vien: { userId: number } | { userId: number }[] | null;
          lop_hoc: { code: string | null } | { code: string | null }[] | null;
        }[]
      | null;
  };

  let regId: number | null = null;
  let sessionId = 0;
  let enrollmentId = 0;
  let sessionKind: LoaiKyThi = "GRADUATION";
  let sessionExamDate = "";
  let sessionLicenseCode = "";
  let classCode = "";
  let existingRow: {
    id: number;
    status: string;
    attended: boolean;
    studentConfirmedAt: string | null;
    result: string | null;
  } | null = null;

  if (hasPositiveRegId) {
    const { data: regRaw, error: regErr } = await db
      .from("dang_ky_du_thi")
      .select(
        "id, sessionId, enrollmentId, status, attended, studentConfirmedAt, result, ky_thi!inner(id, kind, classId, licenseClassCode, examDate), ghi_danh!inner(id, status, classId, ho_so_hoc_vien!inner(userId), lop_hoc!enrollments_classId_fkey(code))" as never,
      )
      .eq("id", rawRegId)
      .maybeSingle();

    const row = regRaw as unknown as RegJoined | null;
    if (regErr || !row) {
      return NextResponse.json({ message: "Không tìm thấy hồ sơ dự thi này." }, { status: 404 });
    }
    const ky = Array.isArray(row.ky_thi) ? row.ky_thi[0] : row.ky_thi;
    const gd = Array.isArray(row.ghi_danh) ? row.ghi_danh[0] : row.ghi_danh;
    const hv = gd ? (Array.isArray(gd.ho_so_hoc_vien) ? gd.ho_so_hoc_vien[0] : gd.ho_so_hoc_vien) : null;
    const cls = gd ? (Array.isArray(gd.lop_hoc) ? gd.lop_hoc[0] : gd.lop_hoc) : null;

    if (!ky || !gd || !hv) {
      return NextResponse.json({ message: "Không đọc được thông tin kỳ thi của học viên." }, { status: 404 });
    }
    if (Number(hv.userId) !== auth.actor.id) {
      return NextResponse.json({ message: "Bạn không có quyền thao tác lịch thi của học viên khác." }, { status: 403 });
    }

    regId = Number(row.id);
    sessionId = Number(row.sessionId);
    enrollmentId = Number(row.enrollmentId);
    sessionKind = ky.kind;
    sessionExamDate = String(ky.examDate ?? "").slice(0, 10);
    sessionLicenseCode = String(ky.licenseClassCode ?? "");
    classCode = String(cls?.code ?? "");
    existingRow = {
      id: Number(row.id),
      status: String(row.status),
      attended: Boolean(row.attended),
      studentConfirmedAt: row.studentConfirmedAt ? String(row.studentConfirmedAt) : null,
      result: row.result ? String(row.result) : null,
    };
  } else {
    const [sessionRes, enrollRes, existRes] = await Promise.all([
      db
        .from("ky_thi")
        .select("id, kind, classId, licenseClassCode, examDate")
        .eq("id", rawSessionId)
        .maybeSingle(),
      db
        .from("ghi_danh")
        .select("id, status, classId, ho_so_hoc_vien!inner(userId), lop_hoc!enrollments_classId_fkey(code)" as never)
        .eq("id", rawEnrollmentId)
        .maybeSingle(),
      db
        .from("dang_ky_du_thi")
        .select("id, status, attended, studentConfirmedAt, result" as never)
        .eq("sessionId", rawSessionId)
        .eq("enrollmentId", rawEnrollmentId)
        .maybeSingle(),
    ]);

    const ky = sessionRes.data as {
      id: number;
      kind: LoaiKyThi;
      classId: number | null;
      licenseClassCode: string | null;
      examDate: string | null;
    } | null;
    const gd = enrollRes.data as unknown as {
      id: number;
      status: string;
      classId: number | null;
      ho_so_hoc_vien: { userId: number } | { userId: number }[] | null;
      lop_hoc: { code: string | null } | { code: string | null }[] | null;
    } | null;
    const hv = gd ? (Array.isArray(gd.ho_so_hoc_vien) ? gd.ho_so_hoc_vien[0] : gd.ho_so_hoc_vien) : null;
    const cls = gd ? (Array.isArray(gd.lop_hoc) ? gd.lop_hoc[0] : gd.lop_hoc) : null;

    if (!ky || !gd || !hv) {
      return NextResponse.json({ message: "Không tìm thấy kỳ thi hoặc hồ sơ học viên." }, { status: 404 });
    }
    if (Number(hv.userId) !== auth.actor.id) {
      return NextResponse.json({ message: "Bạn không có quyền thao tác lịch thi của học viên khác." }, { status: 403 });
    }

    const existTyped = existRes.data as unknown as {
      id: number;
      status: string;
      attended: boolean;
      studentConfirmedAt: string | null;
      result: string | null;
    } | null;

    if (!existTyped) {
      if (ky.classId == null || Number(gd.classId) !== Number(ky.classId)) {
        return NextResponse.json({ message: "Học viên không thuộc danh sách dự thi của kỳ thi này." }, { status: 403 });
      }
      if (gd.status !== "STUDYING" && gd.status !== "EXAMINING") {
        return NextResponse.json({ message: "Hồ sơ học viên không còn ở trạng thái đang học/dự thi." }, { status: 400 });
      }
    } else {
      regId = Number(existTyped.id);
      existingRow = {
        id: Number(existTyped.id),
        status: String(existTyped.status),
        attended: Boolean(existTyped.attended),
        studentConfirmedAt: existTyped.studentConfirmedAt ? String(existTyped.studentConfirmedAt) : null,
        result: existTyped.result ? String(existTyped.result) : null,
      };
    }

    sessionId = Number(ky.id);
    enrollmentId = Number(gd.id);
    sessionKind = ky.kind;
    sessionExamDate = String(ky.examDate ?? "").slice(0, 10);
    sessionLicenseCode = String(ky.licenseClassCode ?? "");
    classCode = String(cls?.code ?? "");
  }

  if (existingRow) {
    if (existingRow.status !== "APPROVED") {
      return NextResponse.json(
        { message: "Lịch thi này không ở trạng thái Được dự thi (có thể đã hoãn/dời khóa sau)." },
        { status: 400 },
      );
    }
    if (existingRow.result !== null) {
      return NextResponse.json(
        { message: "Kỳ thi này đã có kết quả từ Admin, không cần xác nhận lại." },
        { status: 400 },
      );
    }
    if (existingRow.studentConfirmedAt || existingRow.attended) {
      const normalizedIso = existingRow.studentConfirmedAt
        ? `${existingRow.studentConfirmedAt.replace(/Z?$/, "")}Z`
        : null;
      return NextResponse.json({
        ok: true,
        alreadyConfirmed: true,
        registrationId: existingRow.id,
        attended: true,
        studentConfirmedAt: normalizedIso,
      });
    }
  }

  // Kiểm tra đúng ngày thi theo múi giờ Việt Nam (Asia/Ho_Chi_Minh)
  const now = new Date();
  const todayVn = ngayVietNam(now);
  const examDateLabel = fmtDdMmYyyy(sessionExamDate);
  if (!sessionExamDate || todayVn < sessionExamDate) {
    return NextResponse.json(
      {
        message: `Chưa đến ngày thi (${examDateLabel}). Chỉ được xác nhận đã thi xong đúng ngày thi.`,
      },
      { status: 400 },
    );
  }
  if (todayVn > sessionExamDate) {
    return NextResponse.json(
      {
        message: `Đã qua ngày thi (${examDateLabel}). Vui lòng liên hệ trung tâm (Admin) để xác nhận.`,
      },
      { status: 400 },
    );
  }

  // Kiểm tra tiên quyết Thi sát hạch + đủ 100% 4 điều kiện dự thi (song song)
  const [gradCheckRes, eligRes, adminsRes] = await Promise.all([
    sessionKind === "LICENSING"
      ? db
          .from("dang_ky_du_thi")
          .select("id, ky_thi!inner(kind)")
          .eq("enrollmentId", enrollmentId)
          .eq("status", "APPROVED")
          .eq("result", "PASSED")
          .eq("ky_thi.kind", "GRADUATION")
      : Promise.resolve({ data: [{ id: 1 }], error: null }),
    db.rpc("kiem_tra_dieu_kien_enrollment", { p_enrollment: enrollmentId }),
    db.from("nguoi_dung").select("id").eq("role", "ADMIN").eq("isActive", true),
  ]);

  if (sessionKind === "LICENSING" && (!gradCheckRes.data || gradCheckRes.data.length === 0)) {
    return NextResponse.json(
      { message: "Bạn chưa đậu Thi tốt nghiệp nên chưa thể xác nhận đã thi Sát hạch." },
      { status: 400 },
    );
  }

  const elig = (eligRes.data ?? null) as DieuKienDuThi | null;
  if (elig && !elig.allMet) {
    const missing = missingEligibilityLabels(elig);
    return NextResponse.json(
      {
        message: `Bạn chưa đạt 100% đủ 4 điều kiện dự thi (${missing.join(", ")}). Vui lòng liên hệ Admin để xử lý dời khóa.`,
        code: "INELIGIBLE",
        missing,
      },
      { status: 400 },
    );
  }

  const nowIso = isoUtcNow(now);
  if (regId !== null) {
    const { error: updErr } = await db
      .from("dang_ky_du_thi")
      .update({
        attended: true,
        studentConfirmedAt: nowIso,
        updatedAt: nowIso,
      } as never)
      .eq("id", regId);
    if (updErr) {
      return NextResponse.json(
        { message: `Không thể ghi nhận xác nhận đã thi: ${updErr.message}` },
        { status: 500 },
      );
    }
  } else {
    const insRes = await db
      .from("dang_ky_du_thi")
      .insert({
        sessionId,
        enrollmentId,
        status: "APPROVED",
        attended: true,
        studentConfirmedAt: nowIso,
        approvedAt: nowIso,
        updatedAt: nowIso,
      } as never)
      .select("id")
      .single();

    if (insRes.error) {
      // Bắt race condition bấm đúp nhờ unique index (sessionId, enrollmentId)
      if (insRes.error.code === "23505") {
        const { data: dupe } = await db
          .from("dang_ky_du_thi")
          .select("id, attended, studentConfirmedAt" as never)
          .eq("sessionId", sessionId)
          .eq("enrollmentId", enrollmentId)
          .maybeSingle();
        const typedDupe = dupe as unknown as {
          id: number;
          studentConfirmedAt?: string | null;
        } | null;
        if (typedDupe?.id) {
          return NextResponse.json({
            ok: true,
            alreadyConfirmed: true,
            registrationId: Number(typedDupe.id),
            attended: true,
            studentConfirmedAt: typedDupe.studentConfirmedAt
              ? `${typedDupe.studentConfirmedAt.replace(/Z?$/, "")}Z`
              : nowIso,
          });
        }
      }
      return NextResponse.json(
        { message: `Không thể tạo hồ sơ xác nhận đã thi: ${insRes.error.message}` },
        { status: 500 },
      );
    }
    regId = Number((insRes.data as { id: number }).id);
  }

  // Gửi thông báo tới toàn bộ Admin đang hoạt động + ghi audit log song song
  const adminIds = ((adminsRes.data ?? []) as { id: number }[]).map((a) => Number(a.id)).filter((id) => id > 0);
  const timeVn = gioPhutVietNam(nowIso).text;
  const kindLabel = tenLoaiKyThi[sessionKind];
  const nextStepText =
    sessionKind === "GRADUATION"
      ? "xác nhận kết quả Đậu / Trượt và xếp lịch Thi sát hạch (+14 ngày) hoặc chuyển khóa sau."
      : "xác nhận kết quả Đậu (cấp bằng) hoặc Trượt (chuyển khóa sau).";
  const notifTitle = `HV ${auth.actor.name} đã xác nhận thi xong — ${kindLabel}`.slice(0, 150);
  const notifBody =
    `${auth.actor.name}${classCode ? ` (${classCode})` : ""} đã xác nhận hoàn thành kỳ thi ${kindLabel}` +
    `${sessionLicenseCode ? ` hạng ${sessionLicenseCode}` : ""} ngày ${examDateLabel} lúc ${timeVn}. ` +
    `Vui lòng mở Quản lý kỳ thi để ${nextStepText}`;

  const notifyAdmins = async () => {
    if (adminIds.length === 0) return;
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const nRes = await db
        .from("thong_bao")
        .insert({ title: notifTitle, body: notifBody, createdById: auth.actor.id })
        .select("id")
        .single();
      if (!nRes.error && nRes.data?.id) {
        const recRes = await db.from("nguoi_nhan_thong_bao").insert(
          adminIds.map((userId) => ({
            notificationId: nRes.data.id,
            userId,
            emailStatus: "SKIPPED" as const,
          })),
        );
        if (!recRes.error) return;
      }
    }
    await Promise.all(
      adminIds.map((adminUserId) =>
        db.rpc("gui_thong_bao_he_thong", {
          p_actor_id: auth.actor.id,
          p_user_id: adminUserId,
          p_title: notifTitle,
          p_body: notifBody,
        }),
      ),
    );
  };

  await Promise.all([
    notifyAdmins(),
    db.from("nhat_ky_thao_tac").insert({
      actorId: auth.actor.id,
      action: "STUDENT_CONFIRM_EXAM_ATTENDED",
      entity: "ExamRegistration",
      entityId: String(regId),
      ip: auth.actor.ip,
      after: {
        sessionId,
        enrollmentId,
        kind: sessionKind,
        examDate: sessionExamDate,
        attended: true,
        studentConfirmedAt: nowIso,
      },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    alreadyConfirmed: false,
    registrationId: regId,
    attended: true,
    studentConfirmedAt: nowIso,
    notifiedAdmins: adminIds.length,
  });
}
