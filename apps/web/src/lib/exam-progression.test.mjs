import assert from "node:assert/strict";
import { addDaysYmd, missingEligibilityLabels, tinhKetQuaKyThi, tinhKetQuaTotNghiep, tinhTrangThaiThi } from "./exam-progression.ts";

// 0. Kiểm tra quy tắc 2 phần Thi tốt nghiệp & Thi sát hạch (Lý thuyết & Thực hành)
assert.deepEqual(tinhKetQuaTotNghiep("PASSED", "PASSED"), { result: "PASSED", failedParts: [], failedLabel: null });
assert.deepEqual(tinhKetQuaTotNghiep("PASSED", null), { result: null, failedParts: [], failedLabel: null });
assert.deepEqual(tinhKetQuaTotNghiep("PASSED", "RETAKE"), { result: "RETAKE", failedParts: ["Thực hành (Sa hình)"], failedLabel: "Thực hành (Sa hình)" });
assert.deepEqual(tinhKetQuaTotNghiep("RETAKE", "PASSED"), { result: "RETAKE", failedParts: ["Lý thuyết"], failedLabel: "Lý thuyết" });
assert.deepEqual(tinhKetQuaTotNghiep("RETAKE", "RETAKE"), {
  result: "RETAKE",
  failedParts: ["Lý thuyết", "Thực hành (Sa hình)"],
  failedLabel: "Lý thuyết & Thực hành (Sa hình)",
});
assert.deepEqual(tinhKetQuaKyThi("PASSED", "RETAKE", "LICENSING"), {
  result: "RETAKE",
  failedParts: ["Thực hành"],
  failedLabel: "Thực hành",
});
assert.deepEqual(tinhKetQuaKyThi("RETAKE", "PASSED", "LICENSING"), {
  result: "RETAKE",
  failedParts: ["Lý thuyết"],
  failedLabel: "Lý thuyết",
});

// 1. Chưa xếp lịch thi
{
  const p = tinhTrangThaiThi([], "STUDYING");
  assert.equal(p.stage, "NONE");
  assert.equal(p.canTakeLicensing, false);
  assert.equal(p.retakeKind, null);
  assert.equal(p.isFinished, false);
}

// 2. Mới đậu Lý thuyết, chưa điền Sa hình -> chưa đậu Tốt nghiệp (vẫn khóa Sát hạch)
{
  const p = tinhTrangThaiThi([
    { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: null, theoryResult: "PASSED", saHinhResult: null },
    { id: 2, kind: "LICENSING", examDate: "2027-01-15", status: "APPROVED", result: null },
  ]);
  assert.equal(p.stage, "SCHEDULED_GRADUATION");
  assert.equal(p.canTakeLicensing, false);
  assert.equal(p.retakeKind, null);
}

// 3. Đậu Lý thuyết nhưng rớt Sa hình -> Trượt Tốt nghiệp, khóa Sát hạch, chờ thi lại Sa hình cùng khóa sau
{
  const p = tinhTrangThaiThi(
    [
      { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "RETAKE", theoryResult: "PASSED", saHinhResult: "RETAKE" },
      { id: 2, kind: "LICENSING", examDate: "2027-01-15", status: "APPROVED", result: null },
    ],
    "COMPLETED",
  );
  assert.equal(p.stage, "RETAKE_GRADUATION_WAITING");
  assert.equal(p.canTakeLicensing, false);
  assert.equal(p.retakeKind, "GRADUATION");
  assert.equal(p.retakePartsLabel, "Thực hành (Sa hình)");
  assert.equal(p.lastFailedDate, "2027-01-01");
  assert.equal(p.isFinished, false);
}

// 4. Rớt Lý thuyết, đã xếp lịch thi lại Lý thuyết khóa sau (bảo lưu Sa hình)
{
  const p = tinhTrangThaiThi(
    [
      { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "RETAKE", theoryResult: "RETAKE", saHinhResult: "PASSED" },
      { id: 3, kind: "GRADUATION", examDate: "2027-04-06", status: "APPROVED", result: null, theoryResult: null, saHinhResult: "PASSED" },
    ],
    "COMPLETED",
  );
  assert.equal(p.stage, "RETAKE_GRADUATION_SCHEDULED");
  assert.equal(p.canTakeLicensing, false);
  assert.equal(p.retakeKind, null);
  assert.equal(p.retakePartsLabel, "Lý thuyết");
  assert.equal(p.nextRetakeDate, "2027-04-06");
}

// 5. Đậu cả 2 phần (Lý thuyết & Sa hình) -> đợi Thi sát hạch cách đúng 14 ngày
{
  const p = tinhTrangThaiThi([
    { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
  ]);
  assert.equal(p.stage, "READY_FOR_LICENSING");
  assert.equal(p.canTakeLicensing, true);
  assert.equal(p.expectedLicensingDate, "2027-01-15");
  assert.equal(addDaysYmd("2027-01-01", 14), "2027-01-15");
  assert.match(p.detail, /14 ngày/);
  assert.match(p.detail, /cấp bằng/);
  assert.equal(p.retakeKind, null);
  assert.equal(p.isFinished, false);
}

// 5b. Đậu Tốt nghiệp và đã có lịch Thi sát hạch +14 ngày
{
  const p = tinhTrangThaiThi([
    { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
    { id: 2, kind: "LICENSING", examDate: "2027-01-15", status: "APPROVED", result: null },
  ]);
  assert.equal(p.stage, "READY_FOR_LICENSING");
  assert.equal(p.expectedLicensingDate, "2027-01-15");
  assert.equal(p.canTakeLicensing, true);
  assert.equal(p.retakeKind, null);
  assert.equal(p.isFinished, false);
}

// 6. Đậu Tốt nghiệp, rớt Sát hạch -> chờ Admin mở khóa mới và ghép thi chung
{
  const p = tinhTrangThaiThi(
    [
      { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
      { id: 2, kind: "LICENSING", examDate: "2027-01-15", status: "APPROVED", result: "RETAKE" },
    ],
    "COMPLETED",
  );
  assert.equal(p.stage, "RETAKE_LICENSING_WAITING");
  assert.equal(p.canTakeLicensing, true);
  assert.equal(p.retakeKind, "LICENSING");
  assert.equal(p.retakeClassCode, null);
  assert.equal(p.lastFailedDate, "2027-01-15");
  assert.equal(p.isFinished, false);
}

// 6b. Trượt Sát hạch, đã được Admin thêm vào khóa mới (chưa mở ngày thi)
{
  const p = tinhTrangThaiThi(
    [
      { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
      { id: 2, kind: "LICENSING", examDate: "2027-01-15", status: "APPROVED", result: "RETAKE" },
    ],
    "COMPLETED",
    { id: 99, code: "K2704-B-AUTO", name: "Khóa 04/2027" },
  );
  assert.equal(p.stage, "RETAKE_LICENSING_WAITING");
  assert.equal(p.retakeClassCode, "K2704-B-AUTO");
  assert.equal(p.tone, "amber");
  assert.match(p.detail, /K2704-B-AUTO/);
  assert.match(p.detail, /không cần học lại/);
}

// 7. Rớt Sát hạch & đã được xếp lịch thi lại Sát hạch cùng khóa sau
{
  const p = tinhTrangThaiThi([
    { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
    { id: 2, kind: "LICENSING", examDate: "2027-01-15", status: "APPROVED", result: "RETAKE" },
    { id: 4, kind: "LICENSING", examDate: "2027-04-20", status: "APPROVED", result: null },
  ]);
  assert.equal(p.stage, "RETAKE_LICENSING_SCHEDULED");
  assert.equal(p.canTakeLicensing, true);
  assert.equal(p.retakeKind, null);
  assert.equal(p.nextRetakeDate, "2027-04-20");
}

// 8. Thi lại phần rớt Tốt nghiệp đậu -> đậu Sát hạch -> Kết thúc & được cấp bằng
{
  const p = tinhTrangThaiThi([
    { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "RETAKE", theoryResult: "PASSED", saHinhResult: "RETAKE" },
    { id: 3, kind: "GRADUATION", examDate: "2027-04-06", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
    { id: 4, kind: "LICENSING", examDate: "2027-04-20", status: "APPROVED", result: "PASSED" },
  ]);
  assert.equal(p.stage, "LICENSED");
  assert.equal(p.isFinished, true);
  assert.equal(p.retakeKind, null);
  assert.match(p.badgeLabel, /cấp bằng/);
}

// 9. Chưa đủ 100% 4 điều kiện -> DEFERRED_INELIGIBLE (phân biệt rõ với FAILED)
{
  const missing = missingEligibilityLabels({
    allMet: false,
    theory: { ok: false, done: 14, total: 20, percent: 70, mockPassed: false },
    dat: { ok: false, kmOk: true, km: 810, minKm: 810, nightOk: false, nightHours: 1, minNightHours: 2 },
    saHinh: { ok: false, hours: 1, minHours: 2, percent: 50 },
    tuition: { ok: true, debt: 0 },
  });
  assert.equal(missing.length, 3);
  assert.match(missing[0], /Lý thuyết/);
  assert.match(missing[1], /DAT ban đêm/);
  assert.match(missing[2], /Sa hình/);

  const p = tinhTrangThaiThi([], "COMPLETED", null, "INELIGIBLE");
  assert.equal(p.stage, "DEFERRED_INELIGIBLE");
  assert.equal(p.retakeReason, "INELIGIBLE");
  assert.equal(p.retakeKind, "GRADUATION");
  assert.equal(p.tone, "red");

  const pAssigned = tinhTrangThaiThi([], "COMPLETED", { id: 9, code: "K2705-B-AUTO" }, "INELIGIBLE");
  assert.equal(pAssigned.stage, "DEFERRED_INELIGIBLE");
  assert.equal(pAssigned.retakeClassCode, "K2705-B-AUTO");
  assert.equal(pAssigned.tone, "amber");
  assert.match(pAssigned.detail, /K2705-B-AUTO/);
  assert.match(pAssigned.detail, /4 điều kiện/);
}

// 10. Thi sát hạch 2 phần (Lý thuyết & Thực hành): rớt phần nào thi lại phần đó
{
  const p = tinhTrangThaiThi(
    [
      { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
      { id: 2, kind: "LICENSING", examDate: "2027-01-15", status: "APPROVED", result: "RETAKE", theoryResult: "RETAKE", saHinhResult: "PASSED" },
    ],
    "COMPLETED",
  );
  assert.equal(p.stage, "RETAKE_LICENSING_WAITING");
  assert.equal(p.retakeKind, "LICENSING");
  assert.equal(p.retakePartsLabel, "Lý thuyết");
  assert.match(p.detail, /Lý thuyết/);

  const p2 = tinhTrangThaiThi(
    [
      { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
      { id: 2, kind: "LICENSING", examDate: "2027-01-15", status: "APPROVED", result: "RETAKE", theoryResult: "PASSED", saHinhResult: "RETAKE" },
      { id: 5, kind: "LICENSING", examDate: "2027-04-20", status: "APPROVED", result: null, theoryResult: "PASSED", saHinhResult: null },
    ],
    "COMPLETED",
    { id: 12, code: "K2704-B-AUTO" },
  );
  assert.equal(p2.stage, "RETAKE_LICENSING_SCHEDULED");
  assert.equal(p2.retakePartsLabel, "Thực hành");
  assert.match(p2.detail, /Thực hành/);
  assert.match(p2.detail, /K2704-B-AUTO/);
}

console.log("All 2-part graduation & licensing exam-progression tests passed!");
