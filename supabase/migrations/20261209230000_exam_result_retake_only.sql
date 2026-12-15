-- BR22: kết quả thi chỉ còn PASSED và RETAKE ("Thi lại"/"Chưa đạt"). Bỏ FAILED.
-- Dòng cũ có FAILED chuyển sang RETAKE trước khi đổi kiểu. Không đụng index hay bảng nào khác.
UPDATE "exam_registrations" SET "result" = 'RETAKE' WHERE "result" = 'FAILED';

ALTER TYPE "ExamResult" RENAME TO "ExamResult_old";
CREATE TYPE "ExamResult" AS ENUM ('PASSED', 'RETAKE');
ALTER TABLE "exam_registrations" ALTER COLUMN "result" TYPE "ExamResult" USING ("result"::text::"ExamResult");
DROP TYPE "ExamResult_old";
