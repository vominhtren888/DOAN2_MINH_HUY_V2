import type { KetQuaThi, LoaiKyThi, TrangThaiHoSo } from "./groupa";

export type ExamRegSummary = {
  id: number;
  kind: LoaiKyThi;
  examDate: string;
  status: TrangThaiHoSo;
  result: KetQuaThi | null;
  theoryResult?: KetQuaThi | null;
  saHinhResult?: KetQuaThi | null;
};

export type GraduationPartsEval = {
  /** PASSED nếu đậu cả 2 phần; RETAKE nếu rớt ít nhất 1 phần; null nếu chưa điền đủ */
  result: KetQuaThi | null;
  failedParts: ("Lý thuyết" | "Sa hình")[];
  failedLabel: string | null;
};

/**
 * Quy tắc Thi tốt nghiệp gồm 2 phần (Lý thuyết & Sa hình):
 * - Đậu cả 2 -> PASSED (được thi Sát hạch tiếp)
 * - Rớt 1 trong 2 hoặc cả 2 -> RETAKE (kết thúc khóa gốc, vào danh sách khóa sau thi lại phần rớt)
 * - Mới điền 1 phần Đậu -> null (chưa hoàn tất điền 2 phần)
 */
export function tinhKetQuaTotNghiep(
  theoryResult?: KetQuaThi | null,
  saHinhResult?: KetQuaThi | null,
): GraduationPartsEval {
  const failedParts: ("Lý thuyết" | "Sa hình")[] = [];
  if (theoryResult === "RETAKE") failedParts.push("Lý thuyết");
  if (saHinhResult === "RETAKE") failedParts.push("Sa hình");

  if (failedParts.length > 0) {
    return {
      result: "RETAKE",
      failedParts,
      failedLabel: failedParts.join(" & "),
    };
  }
  if (theoryResult === "PASSED" && saHinhResult === "PASSED") {
    return { result: "PASSED", failedParts: [], failedLabel: null };
  }
  return { result: null, failedParts: [], failedLabel: null };
}

export type ExamProgressionStage =
  | "LICENSED"
  | "RETAKE_LICENSING_SCHEDULED"
  | "RETAKE_LICENSING_WAITING"
  | "READY_FOR_LICENSING"
  | "RETAKE_GRADUATION_SCHEDULED"
  | "RETAKE_GRADUATION_WAITING"
  | "SCHEDULED_GRADUATION"
  | "NONE";

export type ExamProgression = {
  stage: ExamProgressionStage;
  badgeLabel: string;
  detail: string;
  tone: "emerald" | "amber" | "red" | "sky" | "slate";
  /** Phần thi bị trượt cần xếp lịch thi lại vào khóa sau (null nếu chưa cần xếp thêm) */
  retakeKind: LoaiKyThi | null;
  /** Chi tiết phần bị rớt ở kỳ Tốt nghiệp: "Lý thuyết", "Sa hình" hoặc "Lý thuyết & Sa hình" */
  retakePartsLabel: string | null;
  /** Ngày thi của lần trượt gần nhất (YYYY-MM-DD), dùng để lọc kỳ thi khóa sau */
  lastFailedDate: string | null;
  /** Ngày thi lại đã được xếp cùng khóa sau (YYYY-MM-DD) nếu có */
  nextRetakeDate: string | null;
  /** Đủ điều kiện dự thi sát hạch (đã đậu cả 2 phần Tốt nghiệp) */
  canTakeLicensing: boolean;
  /** Đã kết thúc toàn bộ (đậu Sát hạch) */
  isFinished: boolean;
};

function ymd(iso: string): string {
  return iso.slice(0, 10);
}

function fmtVn(iso: string): string {
  const [y, m, d] = ymd(iso).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

function effectiveResult(r: ExamRegSummary): KetQuaThi | null {
  if (r.kind === "GRADUATION" && (r.theoryResult != null || r.saHinhResult != null)) {
    return tinhKetQuaTotNghiep(r.theoryResult, r.saHinhResult).result;
  }
  return r.result;
}

/**
 * Tính trạng thái tiến trình thi (Tốt nghiệp 2 phần -> Sát hạch -> Kết thúc / Thi lại khóa sau):
 * - Thi tốt nghiệp: đậu cả Lý thuyết & Sa hình mới ĐẬU và được thi Sát hạch; rớt 1 trong 2 -> kết thúc khóa, vào danh sách khóa sau thi lại phần rớt (không học lại).
 * - Thi sát hạch: rớt -> vào lịch thi chung khóa sau; đậu -> kết thúc (Đã cấp bằng).
 */
export function tinhTrangThaiThi(
  regs: ExamRegSummary[],
  enrollmentStatus?: string | null,
): ExamProgression {
  const approved = regs
    .filter((r) => r.status === "APPROVED")
    .sort((a, b) => ymd(a.examDate).localeCompare(ymd(b.examDate)) || a.id - b.id);

  const gradRegs = approved.filter((r) => r.kind === "GRADUATION");
  const licRegs = approved.filter((r) => r.kind === "LICENSING");

  const passedGrad = gradRegs.find((r) => effectiveResult(r) === "PASSED") ?? null;
  const passedLic = licRegs.find((r) => r.result === "PASSED") ?? null;

  // 1. Đậu Sát hạch (hoặc đã cấp bằng) -> Kết thúc
  if (enrollmentStatus === "LICENSED" || (passedGrad && passedLic)) {
    return {
      stage: "LICENSED",
      badgeLabel: "Đậu Sát hạch — Kết thúc",
      detail: passedLic
        ? `Đã đậu Thi sát hạch ngày ${fmtVn(passedLic.examDate)}. Khóa đào tạo & sát hạch đã hoàn tất.`
        : "Đã hoàn tất Thi tốt nghiệp, Thi sát hạch và được cấp bằng.",
      tone: "emerald",
      retakeKind: null,
      retakePartsLabel: null,
      lastFailedDate: null,
      nextRetakeDate: null,
      canTakeLicensing: true,
      isFinished: true,
    };
  }

  // 2. Đã đậu cả 2 phần Tốt nghiệp -> Tiếp tục Sát hạch / Thi lại Sát hạch cùng khóa sau
  if (passedGrad) {
    const failedLic = [...licRegs].reverse().find((r) => r.result === "RETAKE") ?? null;
    const pendingLicAfterFail = failedLic
      ? licRegs.find((r) => r.result === null && ymd(r.examDate) > ymd(failedLic.examDate)) ?? null
      : null;

    if (failedLic && pendingLicAfterFail) {
      return {
        stage: "RETAKE_LICENSING_SCHEDULED",
        badgeLabel: `Thi lại Sát hạch (${fmtVn(pendingLicAfterFail.examDate)})`,
        detail: `Đã rớt Thi sát hạch ngày ${fmtVn(failedLic.examDate)} và được xếp lịch thi lại Sát hạch chung với khóa sau vào ngày ${fmtVn(pendingLicAfterFail.examDate)} (không cần học lại).`,
        tone: "amber",
        retakeKind: null,
        retakePartsLabel: null,
        lastFailedDate: ymd(failedLic.examDate),
        nextRetakeDate: ymd(pendingLicAfterFail.examDate),
        canTakeLicensing: true,
        isFinished: false,
      };
    }

    if (failedLic) {
      return {
        stage: "RETAKE_LICENSING_WAITING",
        badgeLabel: "Rớt Sát hạch — Chờ thi lại khóa sau",
        detail: `Rớt Thi sát hạch ngày ${fmtVn(failedLic.examDate)}. Không cần học lại, chờ xếp vào lịch Thi sát hạch chung với khóa sau.`,
        tone: "red",
        retakeKind: "LICENSING",
        retakePartsLabel: null,
        lastFailedDate: ymd(failedLic.examDate),
        nextRetakeDate: null,
        canTakeLicensing: true,
        isFinished: false,
      };
    }

    const upcomingLic = licRegs.find((r) => r.result === null) ?? null;
    return {
      stage: "READY_FOR_LICENSING",
      badgeLabel: upcomingLic
        ? `Đậu TN — Thi Sát hạch (${fmtVn(upcomingLic.examDate)})`
        : "Đậu Tốt nghiệp — Chờ Thi sát hạch",
      detail: upcomingLic
        ? `Đã đậu cả Lý thuyết & Sa hình Thi tốt nghiệp (${fmtVn(passedGrad.examDate)}), tiếp tục dự Thi sát hạch vào ngày ${fmtVn(upcomingLic.examDate)}.`
        : `Đã đậu cả Lý thuyết & Sa hình Thi tốt nghiệp (${fmtVn(passedGrad.examDate)}), đủ điều kiện xếp lịch Thi sát hạch.`,
      tone: "sky",
      retakeKind: null,
      retakePartsLabel: null,
      lastFailedDate: null,
      nextRetakeDate: null,
      canTakeLicensing: true,
      isFinished: false,
    };
  }

  // 3. Chưa đậu Tốt nghiệp -> Kiểm tra đã trượt (1 trong 2 phần hoặc cả 2) chưa
  const failedGrad = [...gradRegs].reverse().find((r) => effectiveResult(r) === "RETAKE") ?? null;
  if (failedGrad) {
    const failedPartsLabel = tinhKetQuaTotNghiep(failedGrad.theoryResult, failedGrad.saHinhResult).failedLabel;
    const partText = failedPartsLabel ? `phần ${failedPartsLabel}` : "Thi tốt nghiệp";
    const pendingGradAfterFail =
      gradRegs.find((r) => effectiveResult(r) === null && ymd(r.examDate) > ymd(failedGrad.examDate)) ?? null;

    if (pendingGradAfterFail) {
      return {
        stage: "RETAKE_GRADUATION_SCHEDULED",
        badgeLabel: failedPartsLabel
          ? `Thi lại ${failedPartsLabel} (${fmtVn(pendingGradAfterFail.examDate)})`
          : `Thi lại Tốt nghiệp (${fmtVn(pendingGradAfterFail.examDate)})`,
        detail: `Rớt ${partText} ngày ${fmtVn(failedGrad.examDate)} nên không được thi Sát hạch đợt cũ. Đã kết thúc khóa gốc (không cần học lại) và được xếp lịch thi lại ${partText} cùng khóa sau vào ngày ${fmtVn(pendingGradAfterFail.examDate)}.`,
        tone: "amber",
        retakeKind: null,
        retakePartsLabel: failedPartsLabel,
        lastFailedDate: ymd(failedGrad.examDate),
        nextRetakeDate: ymd(pendingGradAfterFail.examDate),
        canTakeLicensing: false,
        isFinished: false,
      };
    }

    return {
      stage: "RETAKE_GRADUATION_WAITING",
      badgeLabel: failedPartsLabel
        ? `Rớt ${failedPartsLabel} — Chờ thi lại khóa sau`
        : "Trượt TN — Chờ thi lại khóa sau",
      detail: `Rớt ${partText} ngày ${fmtVn(failedGrad.examDate)} nên không được thi Sát hạch. Học viên kết thúc khóa hiện tại, chỉ xếp lịch thi lại ${partText} vào khóa sau (không cần học lại).`,
      tone: "red",
      retakeKind: "GRADUATION",
      retakePartsLabel: failedPartsLabel,
      lastFailedDate: ymd(failedGrad.examDate),
      nextRetakeDate: null,
      canTakeLicensing: false,
      isFinished: false,
    };
  }

  // 4. Đang có lịch Thi tốt nghiệp lần đầu
  const upcomingGrad = gradRegs.find((r) => effectiveResult(r) === null) ?? null;
  if (upcomingGrad) {
    return {
      stage: "SCHEDULED_GRADUATION",
      badgeLabel: `Lịch Thi tốt nghiệp (${fmtVn(upcomingGrad.examDate)})`,
      detail: `Đã xếp lịch Thi tốt nghiệp ngày ${fmtVn(upcomingGrad.examDate)}. Cần đậu cả Lý thuyết & Sa hình để tiếp tục dự Thi sát hạch.`,
      tone: "sky",
      retakeKind: null,
      retakePartsLabel: null,
      lastFailedDate: null,
      nextRetakeDate: null,
      canTakeLicensing: false,
      isFinished: false,
    };
  }

  return {
    stage: "NONE",
    badgeLabel: "Chưa xếp lịch thi",
    detail: "Chưa có lịch Thi tốt nghiệp.",
    tone: "slate",
    retakeKind: null,
    retakePartsLabel: null,
    lastFailedDate: null,
    nextRetakeDate: null,
    canTakeLicensing: false,
    isFinished: false,
  };
}
