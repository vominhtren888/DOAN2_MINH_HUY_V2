import { redirect } from "next/navigation";

// Đã bỏ mục "Buổi đã tập"; chuyển hướng sang trang Đăng ký chạy thêm giờ sa hình
export default function TrangThucHanhHocVien() {
  redirect("/student/extra-practice");
}
