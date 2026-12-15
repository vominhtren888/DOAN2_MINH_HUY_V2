-- Viết tay: cho phép thu tại quầy nhiều lần cho cùng một đợt (đóng thiếu, bổ sung sau).
-- Chống ghi trùng do bấm hai lần vẫn dựa vào giao dịch Serializable và kiểm tra công nợ còn lại.
DROP INDEX IF EXISTS "payments_one_paid_cash";
