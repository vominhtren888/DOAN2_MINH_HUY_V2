import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      message:
        "Học viên không tự xác nhận kết quả thi. Kết quả thi do Quản trị viên xác nhận và gửi thông báo về trang Lịch thi của học viên.",
    },
    { status: 403 },
  );
}
