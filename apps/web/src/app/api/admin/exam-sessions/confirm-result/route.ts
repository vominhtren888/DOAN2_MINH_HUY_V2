import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";
import { missingEligibilityLabels, tinhKetQuaKyThi } from "@/lib/exam-progression";
import type { DieuKienDuThi, KetQuaThi } from "@/lib/groupa";

function parsePart(v: unknown): KetQuaThi | null {
  if (v === "PASSED" || v === "RETAKE") return v;
  return null;
}

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;

  const db = auth.adminDb;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const registrationId = Number(body.registrationId);
  const directResult = parsePart(body.result);
  const theoryArg = parsePart(body.theoryResult);
  const saHinhArg = parsePart(body.saHinhResult);

  if (!Number.isInteger(registrationId) || registrationId <= 0) {
    return NextResponse.json({ message: "Mã đăng ký dự thi không hợp lệ." }, { status: 400 });
  }

  const { data: regRaw, error: regErr } = await db
    .from("dang_ky_du_thi")
    .select(
      "id, enrollmentId, status, attended, result, theoryResult, saHinhResult, ky_thi!inner(id, kind, licenseClassCode, examDate), ghi_danh!inner(id, ho_so_hoc_vien!inner(userId, nguoi_dung!inner(name)))",
    )
    .eq("id", registrationId)
    .maybeSingle();

  type RegRow = {
    id: number;
    enrollmentId: number;
    status: string;
    attended?: boolean | null;
    result: KetQuaThi | null;
    theoryResult: KetQuaThi | null;
    saHinhResult: KetQuaThi | null;
    ky_thi:
      | { id: number; kind: string; licenseClassCode: string | null; examDate: string | null }
      | { id: number; kind: string; licenseClassCode: string | null; examDate: string | null }[]
      | null;
  };
  const reg = regRaw as unknown as RegRow | null;

  if (regErr || !reg) {
    return NextResponse.json({ message: "Không tìm thấy hồ sơ dự thi này." }, { status: 404 });
  }

  const session = Array.isArray(reg.ky_thi) ? reg.ky_thi[0] : reg.ky_thi;
  const resultNoteInput = String(body.resultNote ?? "").trim().slice(0, 400);
  const editReason = String(body.editReason ?? "").trim().slice(0, 400);

  if (!session) {
    return NextResponse.json({ message: "Không tìm thấy thông tin kỳ thi." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();

  // Chặn cứng nếu học viên chưa hoàn thành 100% 4 điều kiện (khi điểm danh Đã thi hoặc chấm mới)
  const checkElig = async (): Promise<NextResponse | null> => {
    const { data: eligData } = await db.rpc("kiem_tra_dieu_kien_enrollment", {
      p_enrollment: reg.enrollmentId,
    });
    const elig = (eligData ?? null) as DieuKienDuThi | null;
    if (elig && !elig.allMet) {
      const missing = missingEligibilityLabels(elig);
      return NextResponse.json(
        {
          message: `Học viên chưa đạt 100% đủ 4 điều kiện dự thi (${missing.join(", ")}). Không thể điểm danh Đã thi hoặc ghi kết quả — vui lòng bấm "Dời qua khóa sau".`,
          code: "INELIGIBLE",
          missing,
        },
        { status: 400 },
      );
    }
    return null;
  };

  // Trường hợp chỉ đánh dấu "Đã thi" / bỏ đánh dấu (trước khi ghi kết quả Đậu/Trượt)
  if (typeof body.attended === "boolean" && !directResult && !theoryArg && !saHinhArg) {
    if (body.attended && reg.result === null) {
      const blocked = await checkElig();
      if (blocked) return blocked;
    }
    if (!body.attended && reg.result !== null) {
      return NextResponse.json(
        { message: "Học viên này đã được ghi kết quả thi, không thể bỏ đánh dấu đã thi." },
        { status: 400 },
      );
    }
    const { error: attErr } = await db
      .from("dang_ky_du_thi")
      .update({
        attended: body.attended,
        ...(body.attended ? {} : { studentConfirmedAt: null }),
        status: "APPROVED",
        updatedAt: nowIso,
      } as never)
      .eq("id", registrationId);

    if (attErr) {
      return NextResponse.json({ message: `Không thể cập nhật trạng thái đã thi: ${attErr.message}` }, { status: 500 });
    }

    await db.from("nhat_ky_thao_tac").insert({
      actorId: auth.actor.id,
      action: "ADMIN_MARK_EXAM_ATTENDED",
      entity: "ExamRegistration",
      entityId: String(registrationId),
      ip: auth.actor.ip,
      after: { attended: body.attended },
    });

    return NextResponse.json({ ok: true, attended: body.attended });
  }

  // Bắt buộc đánh dấu "Đã thi" trước khi nhập kết quả chính thức
  if (!reg.attended && reg.result === null) {
    return NextResponse.json(
      { message: "Học viên chưa được điểm danh Đã thi. Vui lòng hoàn thành Bước 1 trước khi lưu kết quả." },
      { status: 400 },
    );
  }

  // Nếu kết quả đã chốt trước đó: bắt buộc nhập lý do đính chính & chặn sửa Tốt nghiệp nếu đã đậu Sát hạch
  const isEdit = reg.result !== null;
  if (!isEdit) {
    const blocked = await checkElig();
    if (blocked) return blocked;
  }
  if (isEdit) {
    if (editReason.length < 5) {
      return NextResponse.json(
        { message: "Kết quả đã được chốt trước đó. Vui lòng nhập lý do đính chính (tối thiểu 5 ký tự)." },
        { status: 400 },
      );
    }
    if (session.kind === "GRADUATION") {
      const { data: passedLic } = await db
        .from("dang_ky_du_thi")
        .select("id, ky_thi!inner(kind)")
        .eq("enrollmentId", reg.enrollmentId)
        .eq("status", "APPROVED")
        .eq("result", "PASSED")
        .eq("ky_thi.kind", "LICENSING");
      if (passedLic && passedLic.length > 0) {
        return NextResponse.json(
          { message: "Học viên đã ĐẬU Thi sát hạch, không thể chỉnh sửa kết quả Thi tốt nghiệp." },
          { status: 400 },
        );
      }
    }
  }

  let nextTheory: KetQuaThi | null = null;
  let nextSaHinh: KetQuaThi | null = null;
  let finalResult: KetQuaThi | null = null;
  let failedLabel: string | null = null;
  let note: string | null = null;

  if (session.kind === "GRADUATION") {
    if (!theoryArg || !saHinhArg) {
      return NextResponse.json(
        { message: "Vui lòng chọn đầy đủ kết quả cả Lý thuyết và Thực hành (Sa hình) (Đạt / Trượt)." },
        { status: 400 },
      );
    }
    // Bảo lưu phần đã đạt khi học viên đang thi lại (chưa chốt result nhưng đã có phần PASSED)
    nextTheory = !isEdit && reg.theoryResult === "PASSED" ? "PASSED" : theoryArg;
    nextSaHinh = !isEdit && reg.saHinhResult === "PASSED" ? "PASSED" : saHinhArg;
    const ev = tinhKetQuaKyThi(nextTheory, nextSaHinh, "GRADUATION");
    finalResult = ev.result;
    failedLabel = ev.failedLabel;
    note =
      finalResult === "PASSED"
        ? "Admin xác nhận: Đạt cả Lý thuyết và Thực hành (Sa hình) — Đậu Thi tốt nghiệp"
        : `Admin xác nhận: Trượt phần ${failedLabel ?? "Thi tốt nghiệp"} — Kết thúc đợt thi, sang khóa sau chỉ thi lại phần đó`;
  } else {
    const { data: gradRows } = await db
      .from("dang_ky_du_thi")
      .select("id, result, ky_thi!inner(kind)")
      .eq("enrollmentId", reg.enrollmentId)
      .eq("status", "APPROVED")
      .eq("result", "PASSED")
      .eq("ky_thi.kind", "GRADUATION");

    if (!gradRows || gradRows.length === 0) {
      return NextResponse.json(
        {
          message:
            "Học viên chưa đậu Thi tốt nghiệp (cần đạt cả Lý thuyết và Thực hành) nên không thể dự Thi sát hạch — phải xếp thi lại cùng khóa sau.",
        },
        { status: 400 },
      );
    }

    if (theoryArg && saHinhArg) {
      nextTheory = !isEdit && reg.theoryResult === "PASSED" ? "PASSED" : theoryArg;
      nextSaHinh = !isEdit && reg.saHinhResult === "PASSED" ? "PASSED" : saHinhArg;
      const ev = tinhKetQuaKyThi(nextTheory, nextSaHinh, "LICENSING");
      finalResult = ev.result;
      failedLabel = ev.failedLabel;
    } else if (directResult) {
      finalResult = directResult;
      if (directResult === "PASSED") {
        nextTheory = "PASSED";
        nextSaHinh = "PASSED";
      } else {
        nextTheory = reg.theoryResult;
        nextSaHinh = reg.saHinhResult;
      }
    } else {
      return NextResponse.json(
        { message: "Vui lòng chọn đầy đủ kết quả cả Lý thuyết và Thực hành Thi sát hạch (Đạt / Trượt)." },
        { status: 400 },
      );
    }

    note =
      finalResult === "PASSED"
        ? "Admin xác nhận: Đạt cả Lý thuyết và Thực hành — Đậu Thi sát hạch (Được cấp bằng)"
        : `Admin xác nhận: Trượt phần ${failedLabel ?? "Thi sát hạch"} — Bảo lưu phần đã đạt & Đậu Tốt nghiệp, chuyển sang khóa sau chỉ thi lại phần rớt`;
  }

  if (resultNoteInput) note = `${note} · Biên bản: ${resultNoteInput}`;
  if (isEdit && editReason) note = `${note} · Lý do đính chính: ${editReason}`;

  // Kiểm tra ngày & địa điểm Thi sát hạch TRƯỚC khi ghi DB để tránh cập nhật nửa chừng
  let licensingExamDateArg: string | null = null;
  let licensingLocationArg: string | null = null;
  if (session.kind === "GRADUATION" && finalResult === "PASSED") {
    const rawLicDate = String(body.licensingExamDate ?? "").trim().slice(0, 10);
    const rawLicLoc = String(body.licensingLocation ?? "").trim().slice(0, 300);
    if (rawLicDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawLicDate)) {
        return NextResponse.json({ message: "Ngày Thi sát hạch không đúng định dạng YYYY-MM-DD." }, { status: 400 });
      }
      const gradYmd = String(session.examDate ?? "").slice(0, 10);
      if (gradYmd && rawLicDate <= gradYmd) {
        return NextResponse.json(
          { message: "Ngày Thi sát hạch phải sau ngày Thi tốt nghiệp (mặc định cách 14 ngày)." },
          { status: 400 },
        );
      }
      licensingExamDateArg = rawLicDate;
    }
    if (rawLicLoc) licensingLocationArg = rawLicLoc;
  }

  const prevSnapshot = {
    status: reg.status,
    attended: Boolean(reg.attended),
    result: reg.result,
    theoryResult: reg.theoryResult,
    saHinhResult: reg.saHinhResult,
  };

  const { error: updErr } = await db
    .from("dang_ky_du_thi")
    .update({
      status: "APPROVED",
      attended: true,
      result: finalResult,
      theoryResult: nextTheory,
      saHinhResult: nextSaHinh,
      resultNote: note,
      resultRecordedById: auth.actor.id,
      updatedAt: nowIso,
    } as never)
    .eq("id", registrationId);

  if (updErr) {
    return NextResponse.json({ message: `Không lưu được kết quả thi: ${updErr.message}` }, { status: 500 });
  }

  const { data: postData, error: postErr } = await db.rpc("xu_ly_sau_ket_qua_thi" as never, {
    p_reg_id: registrationId,
    p_actor_id: auth.actor.id,
    p_licensing_date: licensingExamDateArg,
    p_licensing_location: licensingLocationArg,
  } as never);

  if (postErr) {
    // Khôi phục lại bản ghi dang_ky_du_thi nếu RPC xử lý hậu kết quả thất bại
    await db
      .from("dang_ky_du_thi")
      .update({
        status: prevSnapshot.status,
        attended: prevSnapshot.attended,
        result: prevSnapshot.result,
        theoryResult: prevSnapshot.theoryResult,
        saHinhResult: prevSnapshot.saHinhResult,
        updatedAt: new Date().toISOString(),
      } as never)
      .eq("id", registrationId);
    return NextResponse.json({ message: `Không thể xử lý sau kết quả thi: ${postErr.message}` }, { status: 400 });
  }

  const postObj = (postData && typeof postData === "object" ? postData : null) as {
    expectedLicensingDate?: string | null;
    autoScheduled?: { examDate?: string | null; kind?: string | null } | null;
    enrollmentStatus?: string | null;
    retakeKind?: string | null;
    licenseLabel?: string | null;
    licensingSession?: {
      id: number;
      examDate: string;
      location: string | null;
      daysAfterGrad: number;
      created: boolean;
      updated: boolean;
      notifiedOthers: number;
    } | null;
  } | null;

  // Thông báo duy nhất được gửi trong SQL `xu_ly_sau_ket_qua_thi` (tránh gửi trùng 2 thông báo)
  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: isEdit ? "ADMIN_EDIT_EXAM_RESULT" : "ADMIN_CONFIRM_EXAM_RESULT",
    entity: "ExamRegistration",
    entityId: String(registrationId),
    ip: auth.actor.ip,
    before: isEdit
      ? {
          result: reg.result,
          theoryResult: reg.theoryResult,
          saHinhResult: reg.saHinhResult,
        }
      : null,
    after: {
      kind: session.kind,
      result: finalResult,
      theoryResult: nextTheory,
      saHinhResult: nextSaHinh,
      failedLabel,
      resultNote: resultNoteInput || null,
      editReason: isEdit ? editReason : null,
      expectedLicensingDate: postObj?.expectedLicensingDate ?? null,
      licensingSession: postObj?.licensingSession ?? null,
      retakeKind: postObj?.retakeKind ?? null,
    },
  });

  return NextResponse.json({
    ok: true,
    isEdit,
    result: finalResult,
    theoryResult: nextTheory,
    saHinhResult: nextSaHinh,
    failedLabel,
    retakeKind: postObj?.retakeKind ?? null,
    pushedToRetakeList: Boolean(postObj?.retakeKind),
    licensed: postObj?.enrollmentStatus === "LICENSED",
    licenseLabel: postObj?.licenseLabel ?? null,
    expectedLicensingDate: postObj?.expectedLicensingDate ?? null,
    autoScheduled: postObj?.autoScheduled ?? null,
    licensingSession: postObj?.licensingSession ?? null,
    postData: postData ?? null,
  });
}
