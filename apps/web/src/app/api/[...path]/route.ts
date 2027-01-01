import { POST as nhapDat } from "@/app/api/dat/import/route";
import { chayRoute, LoiHttp } from "@/lib/data/routes";
import { supabaseServer } from "@/lib/supabase";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

// Thay cho NestJS: trình duyệt vẫn gọi /api/<đường dẫn cũ> (call/send không đổi); /api/dat và /api/reports là Route Handler riêng.
async function xuLy(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  // Trang DAT gửi file tới đường dẫn cũ. Không dùng rewrite: rewrite không chuyển ?step tới handler, "Xem trước" sẽ thành nhập thật.
  const buoc = req.method === "POST" && /^admin\/dat\/imports\/(preview|commit)$/.exec(path.join("/"))?.[1];
  if (buoc) return nhapDat(new Request(new URL(`/api/dat/import?step=${buoc}`, req.url), { method: "POST", headers: req.headers, body: await req.arrayBuffer() }));
  if (req.method === "POST" && path.join("/") === "auth/logout") {
    // GoTrue lỗi hay phiên đã hỏng cũng phải xóa cookie phiên, nếu không người dùng kẹt ở trạng thái đăng nhập
    await chayRoute(await supabaseServer(), "POST", "auth/logout", req.nextUrl.searchParams, {}).catch(() => undefined);
    const res = new NextResponse(null, { status: 204 });
    for (const { name } of req.cookies.getAll()) if (/^sb-.+-auth-token/.test(name)) res.cookies.delete(name);
    return res;
  }
  const body = req.method === "GET" || req.method === "DELETE" ? undefined : await req.json().catch(() => ({}));
  try {
    const data = await chayRoute(await supabaseServer(), req.method, path.join("/"), req.nextUrl.searchParams, body);
    // Nhân viên vừa lưu (bài viết, học phí, lớp, đề thi...): bỏ cache dữ liệu công khai ngay.
    // Bỏ qua các API kiểm tra khả dụng và xếp lịch nội bộ để không hủy cache công khai vô ích.
    const routePath = path.join("/");
    const skipPublicRevalidate =
      /^admin\/(practice\/(check|schedules)|theory-schedules)(\/|$)/.test(routePath);
    if (req.method !== "GET" && /^(admin|admissions)$/.test(path[0]) && !skipPublicRevalidate) {
      revalidateTag("cong-khai", { expire: 0 });
    }
    return data === undefined ? new NextResponse(null, { status: 204 }) : NextResponse.json(data);
  } catch (e) {
    const loi = e instanceof LoiHttp ? e : new LoiHttp(500, "Lỗi máy chủ");
    // Giữ dạng lỗi của API cũ: trình duyệt hiện message cho người dùng, code để phân nhánh
    if (loi.message === "ACCOUNT_PENDING_ACTIVATION")
      return NextResponse.json({ code: loi.message, message: "Tài khoản đang chờ kích hoạt: vui lòng đóng toàn bộ học phí (2.000đ) để mở chức năng học tập" }, { status: loi.status });
    return NextResponse.json({ message: loi.message }, { status: loi.status });
  }
}
export { xuLy as GET, xuLy as POST, xuLy as PUT, xuLy as PATCH, xuLy as DELETE };
