import { NextResponse } from "next/server";
import { xacThucPhienServer } from "../_auth";
import { buildXlsx } from "../_spreadsheet";

export async function GET(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN", "TEACHER"]);
  if (!auth.ok) return auth.response;

  const buffer = buildXlsx([
    {
      name: "Mau_nhap_DAT",
      rows: [
        [
          "Mã học viên / Email / CCCD",
          "Ngày chạy",
          "Số km",
          "Số giờ ban ngày",
          "Số giờ ban đêm",
          "Ghi chú",
        ],
        ["MH-2026-0001", "2026-12-20", 45.5, 2, 0.5, "Ví dụ mẫu - hãy xóa hoặc thay bằng dữ liệu thật"],
      ],
      headerRowIndex: 0,
      autoWidth: true,
    },
    {
      name: "Huong_dan",
      titleRows: ["HƯỚNG DẪN NHẬP TIẾN ĐỘ DAT BẰNG EXCEL"],
      rows: [
        ["Cột", "Bắt buộc", "Định dạng & Lưu ý"],
        [
          "Mã học viên / Email / CCCD",
          "Có",
          "Nhập mã hồ sơ (vd: MH-2026-0001), email đăng nhập học viên, mã ghi danh (số), hoặc số CCCD 12 số.",
        ],
        [
          "Ngày chạy",
          "Có",
          "Dạng YYYY-MM-DD (vd: 2026-12-20) hoặc DD/MM/YYYY (vd: 20/12/2026).",
        ],
        ["Số km", "Có", "Số >= 0 (có thể nhập thập phân bằng dấu chấm hoặc dấu phẩy, vd: 45.5)."],
        ["Số giờ ban ngày", "Không*", "Số >= 0. *Tổng (giờ ban ngày + giờ ban đêm) phải > 0 và <= 24 giờ/ngày."],
        ["Số giờ ban đêm", "Không*", "Số >= 0. Ghi nhận riêng để kiểm tra điều kiện chạy đêm."],
        ["Ghi chú", "Không", "Ghi chú buổi học (tối đa 500 ký tự)."],
      ],
      autoWidth: true,
    },
  ]);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": 'attachment; filename="mau-nhap-dat-minh-huy.xlsx"',
      "cache-control": "no-store",
    },
  });
}
