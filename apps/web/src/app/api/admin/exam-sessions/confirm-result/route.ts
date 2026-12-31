import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";
import { tinhKetQuaTotNghiep } from "@/lib/exam-progression";
import type { KetQuaThi } from "@/lib/groupa";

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

  // Trường hợp chỉ đánh dấu "Đã thi" / bỏ đánh dấu (trước khi ghi kết quả Đậu/Trượt)
  if (typeof body.attended === "boolean" && !directResult && !theoryArg && !saHinhArg) {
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
        { message: "Vui lòng chọn đầy đủ kết quả cả Lý thuyết và Sa hình (Đạt / Trượt)." },
        { status: 400 },
      );
    }
    // Bảo lưu phần đã đạt khi học viên đang thi lại (chưa chốt result nhưng đã có phần PASSED)
    nextTheory = !isEdit && reg.theoryResult === "PASSED" ? "PASSED" : theoryArg;
    nextSaHinh = !isEdit && reg.saHinhResult === "PASSED" ? "PASSED" : saHinhArg;
    const ev = tinhKetQuaTotNghiep(nextTheory, nextSaHinh);
    finalResult = ev.result;
    failedLabel = ev.failedLabel;
    note =
      finalResult === "PASSED"
        ? "Admin xác nhận: Đạt cả Lý thuyết và Sa hình — Đậu Thi tốt nghiệp"
        : `Admin xác nhận: Trượt phần ${failedLabel ?? "Thi tốt nghiệp"} — Kết thúc khóa hiện tại, không được thi Sát hạch, xếp thi lại cùng khóa sau`;
  } else {
    if (!directResult) {
      return NextResponse.json(
        { message: "Vui lòng chọn kết quả Thi sát hạch (Đậu hoặc Trượt)." },
        { status: 400 },
      );
    }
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
            "Học viên chưa đậu Thi tốt nghiệp (cần đạt cả Lý thuyết và Sa hình) nên không thể dự Thi sát hạch — phải xếp thi lại cùng khóa sau.",
        },
        { status: 400 },
      );
    }
    finalResult = directResult;
    note =
      directResult === "PASSED"
        ? "Admin xác nhận: Đậu Thi sát hạch"
        : "Admin xác nhận: Trượt Thi sát hạch — xếp thi lại cùng khóa sau";
  }

  if (resultNoteInput) note = `${note} · Biên bản: ${resultNoteInput}`;
  if (isEdit && editReason) note = `${note} · Lý do đính chính: ${editReason}`;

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

  const { data: postData } = await db.rpc("xu_ly_sau_ket_qua_thi", {
    p_reg_id: registrationId,
    p_actor_id: auth.actor.id,
  });

  const postObj = (postData && typeof postData === "object" ? postData : null) as {
    expectedLicensingDate?: string | null;
    autoScheduled?: { examDate?: string | null; kind?: string | null } | null;
    enrollmentStatus?: string | null;
    retakeKind?: string | null;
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
    },
  });

  return NextResponse.json({
    ok: true,
    isEdit,
    result: finalResult,
    theoryResult: nextTheory,
    saHinhResult: nextSaHinh,
    failedLabel,
    expectedLicensingDate: postObj?.expectedLicensingDate ?? null,
    autoScheduled: postObj?.autoScheduled ?? null,
    postData: postData ?? null,
  });
}
