// DỮ LIỆU MẪU cho bản demo Đồ án 2: tên giáo viên (trừ thầy lấy từ database), lời đánh giá và số liệu đều KHÔNG có thật.
// Người dùng chốt 13/12/2026: hiển thị trên bản demo, không gắn nhãn. Bản production tự ẩn; NEXT_PUBLIC_DEMO=1 thì bật, =0 thì tắt.
export const DEMO =
  process.env.NEXT_PUBLIC_DEMO === "1" || (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_DEMO !== "0");

export const SO_LIEU_MAU: [string, string][] = [
  ["10 năm", "Kinh nghiệm đào tạo"],
  ["98%", "Tỉ lệ thi đậu"],
  ["4,8/5", "Học viên đánh giá"],
];

export const GIAO_VIEN_MAU = [
  ["Thầy Nguyễn Văn Hòa", "Sa hình hạng B"],
  ["Thầy Trần Minh Khang", "Đường trường"],
  ["Cô Phạm Thị Ngọc Lan", "Lý thuyết"],
  ["Thầy Lý Quốc Bảo", "Xe tải hạng C1"],
  ["Thầy Võ Thanh Tâm", "Số tự động"],
];

export const DANH_GIA_MAU = [
  ["Ngọc Hân", "B số tự động", "Thầy hướng dẫn kỹ từng thao tác. Mình chưa từng cầm lái mà sau vài buổi đã bớt run."],
  ["Quốc Đạt", "C1", "Lịch học xếp được theo ca làm của mình. Học phí báo rõ từ đầu."],
  ["Thu Trang", "B số sàn", "Thi thử trên điện thoại nhiều lần nên vào phòng thi khá tự tin."],
  ["Minh Nhật", "B số sàn", "Được nhắc lỗi ngay trên sân nên sửa nhanh, chạy đường trường thoải mái."],
  ["Kim Ngân", "B số tự động", "Theo dõi được số km đã chạy, biết mình còn thiếu bao nhiêu."],
  ["Hoàng Phúc", "C1", "Xe tập ổn, thầy kiên nhẫn chỉ cách canh gương khi lùi."],
];
