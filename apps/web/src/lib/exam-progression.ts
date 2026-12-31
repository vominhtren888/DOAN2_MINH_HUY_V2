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

export type RetakeClassInfo = {
  id: number;
  code: string;
  name?: string | null;
};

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
  /** Ngày dự kiến Thi sát hạch (= ngày đậu Tốt nghiệp + 14 ngày, YYYY-MM-DD) */
  expectedLicensingDate: string | null;
  /** Mã khóa mới đã được Admin ghép để thi lại chung (nếu có) */
  retakeClassCode: string | null;
  /** Đủ điều kiện dự thi sát hạch (đã đậu cả 2 phần Tốt nghiệp) */
  canTakeLicensing: boolean;
  /** Đã kết thúc toàn bộ (đậu Sát hạch & được cấp bằng) */
  isFinished: boolean;
};

function ymd(iso: string): string {
  return iso.slice(0, 10);
}

export function addDaysYmd(isoDate: string, days: number): string {
  const [y, m, d] = ymd(isoDate).split("-").map(Number);
  if (!y || !m || !d) return ymd(isoDate);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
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
 * Tính trạng thái tiến trình thi (Tốt nghiệp 2 phần -> +14 ngày Sát hạch -> Được cấp bằng / Dời sang khóa mới):
 * - Thi tốt nghiệp: đậu cả Lý thuyết & Sa hình -> ĐẬU, đợi kỳ Thi sát hạch cách đây 14 ngày. Rớt 1 trong 2 -> kết thúc khóa gốc, chờ Admin mở khóa mới & thêm vào thi chung (không học lại).
 * - Thi sát hạch: đậu cả 2 kỳ -> được cấp bằng; rớt -> chờ Admin mở khóa mới & thêm vào thi lại chung (không học lại).
 */
export function tinhTrangThaiThi(
  regs: ExamRegSummary[],
  enrollmentStatus?: string | null,
  retakeClass?: RetakeClassInfo | null,
): ExamProgression {
  const approved = regs
    .filter((r) => r.status === "APPROVED")
    .sort((a, b) => ymd(a.examDate).localeCompare(ymd(b.examDate)) || a.id - b.id);

  const gradRegs = approved.filter((r) => r.kind === "GRADUATION");
  const licRegs = approved.filter((r) => r.kind === "LICENSING");

  const passedGrad = gradRegs.find((r) => effectiveResult(r) === "PASSED") ?? null;
  const passedLic = licRegs.find((r) => r.result === "PASSED") ?? null;

  // 1. Đậu cả 2 kỳ (Tốt nghiệp & Sát hạch) hoặc đã cấp bằng -> Kết thúc
  if (enrollmentStatus === "LICENSED" || (passedGrad && passedLic)) {
    return {
      stage: "LICENSED",
      badgeLabel: "Đậu cả 2 kỳ — Được cấp bằng",
      detail: passedLic
        ? `Bạn đã đậu cả 2 kỳ thi (Thi tốt nghiệp và Thi sát hạch ngày ${fmtVn(passedLic.examDate)}) — Bạn được cấp bằng lái xe!`
        : "Bạn đã hoàn tất cả 2 kỳ thi (Thi tốt nghiệp & Thi sát hạch) và được cấp bằng lái xe!",
      tone: "emerald",
      retakeKind: null,
      retakePartsLabel: null,
      lastFailedDate: null,
      nextRetakeDate: null,
      expectedLicensingDate: null,
      retakeClassCode: null,
      canTakeLicensing: true,
      isFinished: true,
    };
  }

  // 2. Đã đậu cả 2 phần Tốt nghiệp -> Đợi Sát hạch (+14 ngày) / Thi lại Sát hạch cùng khóa mới
  if (passedGrad) {
    const failedLic = [...licRegs].reverse().find((r) => r.result === "RETAKE") ?? null;
    const pendingLicAfterFail = failedLic
      ? licRegs.find((r) => r.result === null && ymd(r.examDate) > ymd(failedLic.examDate)) ?? null
      : null;

    if (failedLic && pendingLicAfterFail) {
      return {
        stage: "RETAKE_LICENSING_SCHEDULED",
        badgeLabel: `Thi lại Sát hạch (${fmtVn(pendingLicAfterFail.examDate)})`,
        detail: `Đã trượt Thi sát hạch ngày ${fmtVn(failedLic.examDate)} và được xếp lịch thi lại Sát hạch chung với ${retakeClass?.code ? `khóa ${retakeClass.code}` : "khóa mới"} vào ngày ${fmtVn(pendingLicAfterFail.examDate)} (chỉ đi thi chung, không cần học lại).`,
        tone: "amber",
        retakeKind: null,
        retakePartsLabel: null,
        lastFailedDate: ymd(failedLic.examDate),
        nextRetakeDate: ymd(pendingLicAfterFail.examDate),
        expectedLicensingDate: null,
        retakeClassCode: retakeClass?.code ?? null,
        canTakeLicensing: true,
        isFinished: false,
      };
    }

    if (failedLic) {
      return {
        stage: "RETAKE_LICENSING_WAITING",
        badgeLabel: retakeClass?.code
          ? `Đã dời khóa ${retakeClass.code} — Chờ lịch Sát hạch`
          : "Trượt Sát hạch — Chờ dời khóa mới",
        detail: retakeClass?.code
          ? `Trượt Thi sát hạch ngày ${fmtVn(failedLic.examDate)}. Đã được Admin thêm vào khóa ${retakeClass.code} để thi lại chung kỳ Thi sát hạch (không cần học lại, chờ ngày thi).`
          : `Trượt Thi sát hạch ngày ${fmtVn(failedLic.examDate)} (giữ kết quả Đậu Tốt nghiệp). Không cần học lại — chờ Admin mở khóa mới và thêm vào thi chung kỳ Thi sát hạch.`,
        tone: retakeClass?.code ? "amber" : "red",
        retakeKind: "LICENSING",
        retakePartsLabel: null,
        lastFailedDate: ymd(failedLic.examDate),
        nextRetakeDate: null,
        expectedLicensingDate: null,
        retakeClassCode: retakeClass?.code ?? null,
        canTakeLicensing: true,
        isFinished: false,
      };
    }

    const expectedLicYmd = addDaysYmd(passedGrad.examDate, 14);
    const upcomingLic = licRegs.find((r) => r.result === null) ?? null;
    const licDateYmd = upcomingLic ? ymd(upcomingLic.examDate) : expectedLicYmd;
    return {
      stage: "READY_FOR_LICENSING",
      badgeLabel: upcomingLic
        ? `Đậu TN — Đợi Sát hạch (${fmtVn(upcomingLic.examDate)})`
        : `Đậu TN — Đợi Sát hạch (${fmtVn(expectedLicYmd)})`,
      detail: upcomingLic
        ? `Đã đậu cả Lý thuyết & Sa hình Thi tốt nghiệp (${fmtVn(passedGrad.examDate)}). Hãy đợi kỳ Thi sát hạch cách 14 ngày vào ngày ${fmtVn(upcomingLic.examDate)}. Đậu cả 2 kỳ bạn sẽ được cấp bằng.`
        : `Đã đậu cả Lý thuyết & Sa hình Thi tốt nghiệp (${fmtVn(passedGrad.examDate)}). Hãy đợi kỳ thi tiếp theo cách đây 14 ngày là kỳ Thi sát hạch (dự kiến ${fmtVn(expectedLicYmd)}). Đậu cả 2 kỳ bạn sẽ được cấp bằng.`,
      tone: "sky",
      retakeKind: null,
      retakePartsLabel: null,
      lastFailedDate: null,
      nextRetakeDate: null,
      expectedLicensingDate: licDateYmd,
      retakeClassCode: null,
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
        detail: `Trượt ${partText} ngày ${fmtVn(failedGrad.examDate)} nên chưa được dự Thi sát hạch. Đã được ghép thi lại ${partText} chung với ${retakeClass?.code ? `khóa ${retakeClass.code}` : "khóa mới"} vào ngày ${fmtVn(pendingGradAfterFail.examDate)} (không cần học lại).`,
        tone: "amber",
        retakeKind: null,
        retakePartsLabel: failedPartsLabel,
        lastFailedDate: ymd(failedGrad.examDate),
        nextRetakeDate: ymd(pendingGradAfterFail.examDate),
        expectedLicensingDate: null,
        retakeClassCode: retakeClass?.code ?? null,
        canTakeLicensing: false,
        isFinished: false,
      };
    }

    return {
      stage: "RETAKE_GRADUATION_WAITING",
      badgeLabel: retakeClass?.code
        ? `Đã dời khóa ${retakeClass.code} — Chờ thi lại ${failedPartsLabel ?? "TN"}`
        : failedPartsLabel
          ? `Trượt ${failedPartsLabel} — Chờ dời khóa mới`
          : "Trượt TN — Chờ dời khóa mới",
      detail: retakeClass?.code
        ? `Trượt ${partText} ngày ${fmtVn(failedGrad.examDate)}. Đã được Admin thêm vào khóa ${retakeClass.code} để thi lại chung kỳ Thi tốt nghiệp (không cần học lại, chờ ngày thi).`
        : `Trượt ${partText} ngày ${fmtVn(failedGrad.examDate)} nên chưa được dự Thi sát hạch. Không cần học lại — chờ Admin mở khóa mới và thêm vào thi chung kỳ Thi tốt nghiệp.`,
      tone: retakeClass?.code ? "amber" : "red",
      retakeKind: "GRADUATION",
      retakePartsLabel: failedPartsLabel,
      lastFailedDate: ymd(failedGrad.examDate),
      nextRetakeDate: null,
      expectedLicensingDate: null,
      retakeClassCode: retakeClass?.code ?? null,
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
      detail: `Đã xếp lịch Thi tốt nghiệp ngày ${fmtVn(upcomingGrad.examDate)}. Đậu cả Lý thuyết & Sa hình để đợi Thi sát hạch (+14 ngày); đậu cả 2 kỳ sẽ được cấp bằng.`,
      tone: "sky",
      retakeKind: null,
      retakePartsLabel: null,
      lastFailedDate: null,
      nextRetakeDate: null,
      expectedLicensingDate: null,
      retakeClassCode: null,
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
    expectedLicensingDate: null,
    retakeClassCode: null,
    canTakeLicensing: false,
    isFinished: false,
  };
}
