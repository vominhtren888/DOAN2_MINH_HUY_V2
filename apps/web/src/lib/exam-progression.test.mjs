import assert from "node:assert/strict";
import { tinhKetQuaTotNghiep, tinhTrangThaiThi } from "./exam-progression.ts";

// 0. Kiểm tra quy tắc 2 phần Thi tốt nghiệp (Lý thuyết & Sa hình)
assert.deepEqual(tinhKetQuaTotNghiep("PASSED", "PASSED"), { result: "PASSED", failedParts: [], failedLabel: null });
assert.deepEqual(tinhKetQuaTotNghiep("PASSED", null), { result: null, failedParts: [], failedLabel: null });
assert.deepEqual(tinhKetQuaTotNghiep("PASSED", "RETAKE"), { result: "RETAKE", failedParts: ["Sa hình"], failedLabel: "Sa hình" });
assert.deepEqual(tinhKetQuaTotNghiep("RETAKE", "PASSED"), { result: "RETAKE", failedParts: ["Lý thuyết"], failedLabel: "Lý thuyết" });
assert.deepEqual(tinhKetQuaTotNghiep("RETAKE", "RETAKE"), {
  result: "RETAKE",
  failedParts: ["Lý thuyết", "Sa hình"],
  failedLabel: "Lý thuyết & Sa hình",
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
  assert.equal(p.retakePartsLabel, "Sa hình");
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

// 5. Đậu cả 2 phần (Lý thuyết & Sa hình) -> mở khóa & tiếp tục thi Sát hạch
{
  const p = tinhTrangThaiThi([
    { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
    { id: 2, kind: "LICENSING", examDate: "2027-01-15", status: "APPROVED", result: null },
  ]);
  assert.equal(p.stage, "READY_FOR_LICENSING");
  assert.equal(p.canTakeLicensing, true);
  assert.equal(p.retakeKind, null);
  assert.equal(p.isFinished, false);
}

// 6. Đậu Tốt nghiệp, rớt Sát hạch -> chờ vào lịch thi sát hạch chung với khóa sau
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
  assert.equal(p.lastFailedDate, "2027-01-15");
  assert.equal(p.isFinished, false);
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

// 8. Thi lại phần rớt Tốt nghiệp đậu -> đậu Sát hạch -> Kết thúc
{
  const p = tinhTrangThaiThi([
    { id: 1, kind: "GRADUATION", examDate: "2027-01-01", status: "APPROVED", result: "RETAKE", theoryResult: "PASSED", saHinhResult: "RETAKE" },
    { id: 3, kind: "GRADUATION", examDate: "2027-04-06", status: "APPROVED", result: "PASSED", theoryResult: "PASSED", saHinhResult: "PASSED" },
    { id: 4, kind: "LICENSING", examDate: "2027-04-20", status: "APPROVED", result: "PASSED" },
  ]);
  assert.equal(p.stage, "LICENSED");
  assert.equal(p.isFinished, true);
  assert.equal(p.retakeKind, null);
}

console.log("All 2-part graduation & licensing exam-progression tests passed!");
