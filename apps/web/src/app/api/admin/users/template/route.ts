import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";
import { buildXlsx } from "@/app/api/dat/_spreadsheet";

export async function GET(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;

  const buffer = buildXlsx([
    {
      name: "Mau_tai_khoan",
      rows: [
        ["Họ tên", "Email", "Vai trò", "Mật khẩu (để trống = 12345678)"],
        ["Nguyễn Văn A", "hocvien01@gmail.com", "STUDENT", ""],
        ["Trần Thị B", "giaovien01@gmail.com", "TEACHER", ""],
      ],
      headerRowIndex: 0,
      autoWidth: true,
    },
    {
      name: "Huong_dan",
      titleRows: ["HƯỚNG DẪN NHẬP TÀI KHOẢN HÀNG LOẠT TỪ EXCEL"],
      rows: [
        ["Cột", "Bắt buộc", "Định dạng & Ghi chú"],
        ["Họ tên", "Có", "Họ và tên đầy đủ (tối đa 100 ký tự)."],
        ["Email", "Có", "Email đăng nhập hợp lệ, không trùng với tài khoản đã có."],
        [
          "Vai trò",
          "Không",
          "STUDENT (Học viên - mặc định), TEACHER (Giáo viên), CONSULTANT (Tư vấn viên), ACCOUNTANT (Kế toán), ADMIN (Quản trị).",
        ],
        [
          "Mật khẩu",
          "Không",
          "Để trống sẽ tự dùng mật khẩu mặc định 12345678. Nếu nhập phải từ 8 ký tự trở lên.",
        ],
      ],
      autoWidth: true,
    },
  ]);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": 'attachment; filename="mau-tao-tai-khoan-minh-huy.xlsx"',
      "cache-control": "no-store",
    },
  });
}
