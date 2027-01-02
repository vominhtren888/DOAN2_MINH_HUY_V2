import type { Role } from "./roles";

export type DichThongBao = {
  href: string;
  label: string;
};

/** Trích xuất ngày dạng dd/MM/yyyy từ nội dung thông báo -> YYYY-MM-DD */
function trichNgayYmd(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** Trích xuất mã số (#7, #5...) từ tiêu đề/nội dung thông báo */
function trichMaId(text: string): string | null {
  const m = text.match(/#(\d+)/);
  return m ? m[1] : null;
}

/**
 * Xác định đường dẫn đích trực tiếp khi người dùng bấm vào một dòng thông báo,
 * giúp nhảy ngay tới màn hình vừa cập nhật hoặc Thời khóa biểu tuần đã cập nhật.
 */
export function dichDenThongBao(role: Role, title: string, body: string): DichThongBao {
  const lowerTitle = title.toLowerCase();
  const full = `${lowerTitle} ${body.toLowerCase()}`;
  const reqId = trichMaId(title) ?? trichMaId(body);
  // Ưu tiên ngày trong tiêu đề (vd: ngày mới sau khi dời lịch) trước ngày trong nội dung (chứa cả ngày cũ)
  const dateYmd = trichNgayYmd(title) ?? trichNgayYmd(body);

  if (role === "ADMIN") {
    const qs = dateYmd ? `?week=${dateYmd}` : "";
    if (full.includes("cấp lại mật khẩu")) {
      return { href: "/admin/students", label: "Mở Quản lý học viên để cấp lại MK" };
    }
    if (lowerTitle.includes("dời lịch")) {
      return {
        href: `/admin/schedule-requests?tab=reschedule${reqId ? `#doi-lich-${reqId}` : ""}`,
        label: "Mở Duyệt hủy / dời lịch",
      };
    }
    if (lowerTitle.includes("nghỉ phép") || lowerTitle.includes("xin nghỉ")) {
      return {
        href: `/admin/schedule-requests?tab=leave${reqId ? `#nghi-${reqId}` : ""}`,
        label: "Mở Duyệt xin nghỉ phép",
      };
    }
    if (full.includes("đăng ký lịch dạy") || full.includes("lịch dạy mới")) {
      return {
        href: `/admin/schedule-requests?tab=register${reqId ? `#don-${reqId}` : ""}`,
        label: "Mở Duyệt đăng ký lịch dạy",
      };
    }
    if (full.includes("tập thêm") || full.includes("sa hình thêm") || full.includes("giờ sa hình")) {
      return {
        href: `/admin/extra-practice-requests${reqId ? `#don-${reqId}` : ""}`,
        label: "Mở Duyệt tập thêm sa hình",
      };
    }
    if (lowerTitle.includes("dời lịch") === false && full.includes("dời lịch")) {
      return {
        href: `/admin/schedule-requests?tab=reschedule${reqId ? `#doi-lich-${reqId}` : ""}`,
        label: "Mở Duyệt hủy / dời lịch",
      };
    }
    if (lowerTitle.includes("báo bận") || full.includes("báo bận")) {
      return { href: `/admin/schedules${qs}`, label: "Xem lịch báo bận trên bảng xếp lịch" };
    }
    if (full.includes("đề xuất") || full.includes("dự thi") || full.includes("kỳ thi") || full.includes("lịch thi")) {
      return { href: "/admin/exam-sessions", label: "Mở Quản lý kỳ thi" };
    }
    if (full.includes("dat") || full.includes("lý thuyết") || full.includes("thực hành") || full.includes("sa hình")) {
      return { href: `/admin/schedules${qs}`, label: "Mở Xếp lịch dạy và học" };
    }
    if (full.includes("học phí") || full.includes("thanh toán") || full.includes("công nợ")) {
      return { href: "/admin/payments", label: "Mở Học phí & Hóa đơn" };
    }
    if (full.includes("hồ sơ") || full.includes("tư vấn")) {
      return { href: "/admin/registrations", label: "Mở Hồ sơ đăng ký" };
    }
    return { href: "/admin/notifications", label: "Xem thông báo" };
  }

  if (role === "TEACHER") {
    if (lowerTitle.includes("nghỉ phép") || lowerTitle.includes("xin nghỉ")) {
      return {
        href: "/teacher/schedule-requests?tab=leave#danh-sach-nghi-phep",
        label: "Xem đơn xin nghỉ phép",
      };
    }
    if (lowerTitle.includes("dời lịch")) {
      const qs = dateYmd ? `?week=${dateYmd}` : "";
      if (lowerTitle.includes("từ chối") || lowerTitle.includes("không được duyệt")) {
        return {
          href: `/teacher/schedule${qs}#lich-su-doi-lich`,
          label: "Xem lý do từ chối dời lịch",
        };
      }
      return {
        href: `/teacher/schedule${qs}#thoi-khoa-bieu-tuan`,
        label: "Mở Thời khóa biểu đã cập nhật",
      };
    }
    if (
      (full.includes("không được duyệt") || full.includes("từ chối")) &&
      (full.includes("lịch dạy") || full.includes("đăng ký"))
    ) {
      return {
        href: "/teacher/schedule-requests?tab=register#lich-su-dang-ky",
        label: "Xem lý do trong lịch sử đăng ký",
      };
    }
    if (
      full.includes("đã duyệt lịch dạy") ||
      full.includes("lịch dạy") ||
      full.includes("sắp đến giờ") ||
      full.includes("lịch thực hành") ||
      full.includes("lịch lý thuyết") ||
      full.includes("sa hình") ||
      full.includes("chạy dat")
    ) {
      const qs = dateYmd ? `?week=${dateYmd}` : "";
      return {
        href: `/teacher/schedule${qs}#thoi-khoa-bieu-tuan`,
        label: "Mở Thời khóa biểu đã cập nhật",
      };
    }
    if (full.includes("kỳ thi") || full.includes("dự thi") || full.includes("lịch thi")) {
      return { href: "/teacher/students", label: "Xem Học viên của tôi" };
    }
    if (full.includes("dat")) {
      return { href: "/teacher/dat", label: "Mở Tiến độ DAT" };
    }
    if (full.includes("phân công")) {
      return { href: "/teacher/students", label: "Xem Học viên của tôi" };
    }
    return { href: "/teacher/notifications", label: "Xem thông báo" };
  }

  // STUDENT
  if (full.includes("mật khẩu")) {
    return { href: "/account/password", label: "Đổi mật khẩu mới ngay" };
  }
  if (full.includes("tập thêm") && (full.includes("chờ thanh toán") || full.includes("vui lòng thanh toán"))) {
    return { href: "/student/extra-practice#ds-don", label: "Thanh toán PayOS ngay (15 phút)" };
  }
  if (full.includes("tập thêm") && (full.includes("không được duyệt") || full.includes("tự động hủy") || full.includes("quá 15 phút"))) {
    return { href: "/student/extra-practice#ds-don", label: "Xem trạng thái đơn tập thêm sa hình" };
  }
  // Kết quả Thi tốt nghiệp / Thi sát hạch — kiểm tra TRƯỚC từ khóa "sa hình" để không nhảy nhầm sang TKB học
  if (
    full.includes("cấp bằng") ||
    full.includes("kết quả thi") ||
    full.includes("thi tốt nghiệp") ||
    full.includes("thi sát hạch") ||
    full.includes("đậu thi") ||
    full.includes("trượt thi") ||
    full.includes("thi lại")
  ) {
    const qs = dateYmd ? `?week=${dateYmd}` : "";
    return { href: `/student/exam-schedule${qs}#ket-qua-thi`, label: "Xem ngay khung Kết quả thi" };
  }
  if (full.includes("kỳ thi") || full.includes("dự thi") || full.includes("lịch thi")) {
    const qs = dateYmd ? `?week=${dateYmd}` : "";
    return { href: `/student/exam-schedule${qs}#ket-qua-thi`, label: "Mở Thời khóa biểu & Kết quả thi" };
  }
  if (
    full.includes("thay đổi lịch") ||
    full.includes("dời lịch") ||
    full.includes("lịch học") ||
    full.includes("lịch thực hành") ||
    full.includes("lịch lý thuyết") ||
    full.includes("lịch sa hình") ||
    full.includes("lịch chạy dat") ||
    full.includes("sắp đến giờ") ||
    full.includes("sa hình")
  ) {
    const qs = dateYmd ? `?week=${dateYmd}` : "";
    return { href: `/student/schedule${qs}#thoi-khoa-bieu-tuan`, label: "Mở Thời khóa biểu đã cập nhật" };
  }
  if (full.includes("học phí") || full.includes("thanh toán") || full.includes("công nợ") || full.includes("kích hoạt")) {
    return { href: "/student/payments", label: "Mở trang Học phí" };
  }
  if (full.includes("dat")) {
    return { href: "/student/progress#dat", label: "Xem Tiến độ & Chi tiết DAT" };
  }
  return { href: "/student/dashboard", label: "Mở Bảng điều khiển" };
}
