import type { DieuKienDuThi, KetQuaThi, LoaiKyThi, TrangThaiHoSo } from "./groupa";

export type RetakeReason = "FAILED" | "INELIGIBLE";

/** Liệt kê ngắn gọn các điều kiện còn thiếu trong 4 điều kiện dự thi bắt buộc */
export function missingEligibilityLabels(e: DieuKienDuThi | null | undefined): string[] {
  if (!e) return ["Chưa tính được điều kiện dự thi"];
  const missing: string[] = [];
  if (!e.theory.ok) {
    missing.push(`Lý thuyết (${e.theory.done}/${e.theory.total} đề đạt)`);
  }
  const kmOk = e.dat.kmOk ?? e.dat.ok;
  if (!kmOk) {
    missing.push(`DAT km (${e.dat.km ?? 0}/${e.dat.minKm ?? 0} km)`);
  }
  const nightOk = e.dat.nightOk ?? e.dat.ok;
  if (!nightOk) {
    missing.push(`DAT ban đêm (${e.dat.nightHours ?? 0}/${e.dat.minNightHours ?? 2} giờ)`);
  }
  const saHinhOk = e.saHinh?.ok ?? false;
  if (!saHinhOk) {
    missing.push(`Sa hình (${e.saHinh?.hours ?? 0}/${e.saHinh?.minHours ?? 2} giờ)`);
  }
  return missing;
}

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
  failedParts: string[];
  failedLabel: string | null;
};

/**
 * Quy tắc 2 phần (Lý thuyết & Thực hành) áp dụng cho CẢ Thi tốt nghiệp & Thi sát hạch:
 * - Đậu cả 2 -> PASSED
 * - Rớt 1 trong 2 hoặc cả 2 -> RETAKE (chuyển khóa sau, rớt phần nào thi lại phần đó)
 * - Mới điền 1 phần Đậu -> null (chưa hoàn tất điền 2 phần)
 */
export function tinhKetQuaKyThi(
  theoryResult?: KetQuaThi | null,
  saHinhResult?: KetQuaThi | null,
  kind: LoaiKyThi = "GRADUATION",
): GraduationPartsEval {
  const practiceLabel = kind === "GRADUATION" ? "Thực hành (Sa hình)" : "Thực hành";
  const failedParts: string[] = [];
  if (theoryResult === "RETAKE") failedParts.push("Lý thuyết");
  if (saHinhResult === "RETAKE") failedParts.push(practiceLabel);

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

export function tinhKetQuaTotNghiep(
  theoryResult?: KetQuaThi | null,
  saHinhResult?: KetQuaThi | null,
): GraduationPartsEval {
  return tinhKetQuaKyThi(theoryResult, saHinhResult, "GRADUATION");
}

export type ExamProgressionStage =
  | "LICENSED"
  | "RETAKE_LICENSING_SCHEDULED"
  | "RETAKE_LICENSING_WAITING"
  | "READY_FOR_LICENSING"
  | "RETAKE_GRADUATION_SCHEDULED"
  | "RETAKE_GRADUATION_WAITING"
  | "DEFERRED_INELIGIBLE"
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
  /** Lý do dời khóa: 'FAILED' (thi trượt) hoặc 'INELIGIBLE' (chưa đủ 100% 4 điều kiện) */
  retakeReason: RetakeReason | null;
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
  if (r.theoryResult != null || r.saHinhResult != null) {
    return tinhKetQuaKyThi(r.theoryResult, r.saHinhResult, r.kind).result;
  }
  return r.result;
}

export function formatLicenseRankLabel(
  licenseClassCode?: string | null,
  transmission?: string | null,
): string | null {
  const code = String(licenseClassCode ?? "").trim().toUpperCase();
  if (!code) return null;
  if (transmission === "AUTO") return `Hạng ${code} (số tự động)`;
  if (transmission === "MANUAL") return `Hạng ${code} (số sàn)`;
  return `Hạng ${code}`;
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
  retakeReason?: RetakeReason | null,
  licenseLabel?: string | null,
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
    const cleanRank = licenseLabel?.trim() || null;
    const rankSuffix = cleanRank ? ` ${cleanRank}` : "";
    return {
      stage: "LICENSED",
      badgeLabel: cleanRank
        ? `Đậu cả 2 kỳ — Được cấp bằng ${cleanRank}`
        : "Đậu cả 2 kỳ — Được cấp bằng",
      detail: passedLic
        ? `Chúc mừng! Bạn đã đậu cả 2 kỳ thi (Thi tốt nghiệp và Thi sát hạch ngày ${fmtVn(passedLic.examDate)}) — Bạn đã được cấp bằng lái xe${rankSuffix}!`
        : `Chúc mừng! Bạn đã hoàn tất cả 2 kỳ thi (Thi tốt nghiệp & Thi sát hạch) và đã được cấp bằng lái xe${rankSuffix}!`,
      tone: "emerald",
      retakeKind: null,
      retakePartsLabel: null,
      lastFailedDate: null,
      nextRetakeDate: null,
      expectedLicensingDate: null,
      retakeClassCode: null,
      retakeReason: null,
      canTakeLicensing: true,
      isFinished: true,
    };
  }

  // 1b. Chưa đủ 100% 4 điều kiện -> Dời qua khóa sau (khác với trượt thi)
  if (retakeReason === "INELIGIBLE") {
    const hasPassedGrad = Boolean(passedGrad);
    return {
      stage: "DEFERRED_INELIGIBLE",
      badgeLabel: retakeClass?.code
        ? `Đã dời khóa ${retakeClass.code} — Chưa đủ 4 ĐK`
        : "Chưa đủ 4 ĐK — Dời khóa sau",
      detail: retakeClass?.code
        ? `Chưa đạt 100% đủ 4 điều kiện dự thi nên đã được dời sang khóa ${retakeClass.code}. Vui lòng hoàn thành đủ 100% 4 điều kiện trước ngày thi của khóa mới.`
        : "Chưa đạt 100% đủ 4 điều kiện dự thi nên không được dự thi đợt này và sẽ dời sang khóa sau. Cần hoàn thành đủ 4 điều kiện trước ngày thi khóa mới.",
      tone: retakeClass?.code ? "amber" : "red",
      retakeKind: hasPassedGrad ? "LICENSING" : "GRADUATION",
      retakePartsLabel: null,
      lastFailedDate: null,
      nextRetakeDate: null,
      expectedLicensingDate: null,
      retakeClassCode: retakeClass?.code ?? null,
      retakeReason: "INELIGIBLE",
      canTakeLicensing: hasPassedGrad,
      isFinished: false,
    };
  }

  // 2. Đã đậu cả 2 phần Tốt nghiệp -> Đợi Sát hạch (+14 ngày) / Thi lại Sát hạch cùng khóa mới
  if (passedGrad) {
    const failedLic = [...licRegs].reverse().find((r) => effectiveResult(r) === "RETAKE") ?? null;
    const pendingLicAfterFail = failedLic
      ? licRegs.find((r) => effectiveResult(r) === null && ymd(r.examDate) > ymd(failedLic.examDate)) ?? null
      : null;

    if (failedLic && pendingLicAfterFail) {
      const licFailedParts = tinhKetQuaKyThi(failedLic.theoryResult, failedLic.saHinhResult, "LICENSING").failedLabel;
      const partText = licFailedParts ? `phần ${licFailedParts}` : "Thi sát hạch";
      return {
        stage: "RETAKE_LICENSING_SCHEDULED",
        badgeLabel: licFailedParts
          ? `Thi lại SH ${licFailedParts} (${fmtVn(pendingLicAfterFail.examDate)})`
          : `Thi lại Sát hạch (${fmtVn(pendingLicAfterFail.examDate)})`,
        detail: `Đã trượt ${partText} ngày ${fmtVn(failedLic.examDate)} và được xếp lịch thi lại ${partText} chung với ${retakeClass?.code ? `khóa ${retakeClass.code}` : "khóa mới"} vào ngày ${fmtVn(pendingLicAfterFail.examDate)} (rớt phần nào thi lại phần đó, không cần học lại).`,
        tone: "amber",
        retakeKind: null,
        retakePartsLabel: licFailedParts,
        lastFailedDate: ymd(failedLic.examDate),
        nextRetakeDate: ymd(pendingLicAfterFail.examDate),
        expectedLicensingDate: null,
        retakeClassCode: retakeClass?.code ?? null,
        retakeReason: "FAILED",
        canTakeLicensing: true,
        isFinished: false,
      };
    }

    if (failedLic) {
      const licFailedParts = tinhKetQuaKyThi(failedLic.theoryResult, failedLic.saHinhResult, "LICENSING").failedLabel;
      const partText = licFailedParts ? `phần ${licFailedParts}` : "Thi sát hạch";
      return {
        stage: "RETAKE_LICENSING_WAITING",
        badgeLabel: retakeClass?.code
          ? `Đã chuyển khóa ${retakeClass.code} — Thi lại ${licFailedParts ?? "SH"}`
          : licFailedParts
            ? `Trượt SH ${licFailedParts} — Chờ chuyển khóa`
            : "Trượt Sát hạch — Chờ chuyển khóa",
        detail: retakeClass?.code
          ? `Trượt ${partText} ngày ${fmtVn(failedLic.examDate)}. Đã được Admin chuyển vào khóa ${retakeClass.code} để thi lại ${partText} (bảo lưu phần Đạt, không cần học lại).`
          : `Trượt ${partText} ngày ${fmtVn(failedLic.examDate)} (giữ Đậu Tốt nghiệp). Rớt phần nào thi lại phần đó — chờ Admin chuyển vào khóa mới.`,
        tone: retakeClass?.code ? "amber" : "red",
        retakeKind: "LICENSING",
        retakePartsLabel: licFailedParts,
        lastFailedDate: ymd(failedLic.examDate),
        nextRetakeDate: null,
        expectedLicensingDate: null,
        retakeClassCode: retakeClass?.code ?? null,
        retakeReason: "FAILED",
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
      retakeReason: null,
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
        retakeReason: "FAILED",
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
      retakeReason: "FAILED",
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
      retakeReason: null,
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
    retakeReason: null,
    canTakeLicensing: false,
    isFinished: false,
  };
}
