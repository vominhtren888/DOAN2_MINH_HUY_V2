import type { Faq, LicenseClass, SiteInfo } from "./api";
import { money } from "./api";

/** Câu hỏi dựng từ số liệu trong database, dùng khi quản trị chưa nhập FAQ. */
export function faqMacDinh(classes: LicenseClass[], info: SiteInfo): Faq[] {
  const hoi: [string, string, string][] = [
    ["Khóa học", "Trung tâm đào tạo hạng nào?", `Ô tô hạng B và xe tải hạng C1.`],
    ["Khóa học", "Chưa biết lái xe có học được không?", "Được. Chương trình bắt đầu từ lý thuyết và thao tác cơ bản trên sân."],
    ["Khóa học", "Thời gian học bao lâu?", info.duration ? `Khoảng ${info.duration}.` : "Gọi trung tâm để được tư vấn."],
    ["Học phí", "Học phí bao nhiêu?", classes.map((c) => `Hạng ${c.code}: ${c.courses[0] ? money(c.courses[0].tuition) : "liên hệ"}`).join(". ") + "."],
    ["Học phí", "Học phí đã gồm những gì?", classes[0]?.courses[0]?.description ?? "Gọi trung tâm để được tư vấn."],
    ["Học phí", "Hình thức đóng học phí như thế nào?", "Học viên đóng toàn bộ học phí một lần ngay khi cấp tài khoản qua PayOS hoặc tại trung tâm để kích hoạt học tập (mức demo: 2.000đ)."],
    ["Hồ sơ", "Bao nhiêu tuổi thì đăng ký được?", classes.map((c) => `Hạng ${c.code}: từ đủ ${c.minAge} tuổi`).join(". ") + "."],
    ["Hồ sơ", "Đăng ký bằng cách nào?", "Đăng ký ngay trên web hoặc gọi trung tâm, sau đó nộp giấy tờ tại văn phòng."],
    ["Ôn thi", "Có thi thử trước khi thi thật không?", "Có. Khách thi thử được ngay trên web; học viên có thêm lộ trình bộ đề và lịch sử làm bài."],
  ];
  return hoi.map(([group, question, answer], id) => ({ id, group, question, answer }));
}
