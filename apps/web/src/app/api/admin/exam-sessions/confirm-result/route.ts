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

  const { data: reg, error: regErr } = await db
    .from("dang_ky_du_thi")
    .select(
      "id, enrollmentId, status, result, theoryResult, saHinhResult, ky_thi!inner(id, kind, licenseClassCode, examDate), ghi_danh!inner(id, ho_so_hoc_vien!inner(userId, nguoi_dung!inner(name)))",
    )
    .eq("id", registrationId)
    .maybeSingle();

  if (regErr || !reg) {
    return NextResponse.json({ message: "Không tìm thấy hồ sơ dự thi này." }, { status: 404 });
  }

  const session = Array.isArray(reg.ky_thi) ? reg.ky_thi[0] : reg.ky_thi;
  const gd = Array.isArray(reg.ghi_danh) ? reg.ghi_danh[0] : reg.ghi_danh;
  const hv = gd ? (Array.isArray(gd.ho_so_hoc_vien) ? gd.ho_so_hoc_vien[0] : gd.ho_so_hoc_vien) : null;
  const studentUser = hv ? (Array.isArray(hv.nguoi_dung) ? hv.nguoi_dung[0] : hv.nguoi_dung) : null;
  const studentUserId = hv?.userId ? Number(hv.userId) : null;
  const studentName = studentUser?.name ? String(studentUser.name) : `HV #${reg.enrollmentId}`;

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
    nextTheory = theoryArg;
    nextSaHinh = saHinhArg;
    const ev = tinhKetQuaTotNghiep(nextTheory, nextSaHinh);
    finalResult = ev.result;
    failedLabel = ev.failedLabel;
    if (finalResult === "PASSED") {
      note = "Admin xác nhận: Đạt cả Lý thuyết và Sa hình — Đậu Thi tốt nghiệp";
    } else {
      note = `Admin xác nhận: Trượt phần ${failedLabel ?? "Thi tốt nghiệp"} — Kết thúc khóa hiện tại, không được thi Sát hạch, xếp thi lại cùng khóa sau`;
    }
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

  // Gửi thông báo kết quả chính thức sang trang Học viên
  if (studentUserId) {
    const examDateStr = String(session.examDate ?? "").slice(0, 10).split("-").reverse().join("/");
    let title = "";
    let notifBody = "";
    if (session.kind === "GRADUATION") {
      if (finalResult === "PASSED") {
        title = `Kết quả Thi tốt nghiệp (${examDateStr}): ĐẬU`;
        notifBody = `Chúc mừng ${studentName}! Admin đã xác nhận bạn ĐẠT cả Lý thuyết và Sa hình kỳ Thi tốt nghiệp ngày ${examDateStr}. Bạn đủ điều kiện tiếp tục dự Thi sát hạch.`;
      } else {
        title = `Kết quả Thi tốt nghiệp (${examDateStr}): TRƯỢT — Thi lại khóa sau`;
        notifBody = `Admin đã xác nhận kết quả Thi tốt nghiệp ngày ${examDateStr}: bạn chưa đạt phần ${failedLabel ?? "Thi tốt nghiệp"} (yêu cầu đạt cả Lý thuyết lẫn Sa hình). Khóa hiện tại kết thúc, bạn chưa được dự Thi sát hạch và sẽ được xếp thi lại cùng khóa sau.`;
      }
    } else if (finalResult === "PASSED") {
      title = `Kết quả Thi sát hạch (${examDateStr}): ĐẬU`;
      notifBody = `Chúc mừng ${studentName}! Admin đã xác nhận bạn ĐẬU kỳ Thi sát hạch ngày ${examDateStr}.`;
    } else {
      title = `Kết quả Thi sát hạch (${examDateStr}): TRƯỢT — Thi lại khóa sau`;
      notifBody = `Admin đã xác nhận kết quả Thi sát hạch ngày ${examDateStr}: bạn chưa đạt và sẽ được xếp lịch thi lại cùng khóa sau.`;
    }

    await db.rpc("gui_thong_bao_he_thong", {
      p_actor_id: auth.actor.id,
      p_user_id: studentUserId,
      p_title: title,
      p_body: notifBody,
    });
  }

  await db.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: "ADMIN_CONFIRM_EXAM_RESULT",
    entity: "ExamRegistration",
    entityId: String(registrationId),
    ip: auth.actor.ip,
    after: {
      kind: session.kind,
      result: finalResult,
      theoryResult: nextTheory,
      saHinhResult: nextSaHinh,
      failedLabel,
    },
  });

  return NextResponse.json({
    ok: true,
    result: finalResult,
    theoryResult: nextTheory,
    saHinhResult: nextSaHinh,
    failedLabel,
    postData: postData ?? null,
  });
}
