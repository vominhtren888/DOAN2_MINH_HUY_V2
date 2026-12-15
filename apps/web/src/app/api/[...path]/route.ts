import { chayRoute, LoiHttp } from "@/lib/data/routes";
import { supabaseServer } from "@/lib/supabase";
import { NextResponse, type NextRequest } from "next/server";

// Thay cho NestJS: trình duyệt vẫn gọi /api/<đường dẫn cũ> (call/send không đổi); /api/dat và /api/reports là Route Handler riêng.
async function xuLy(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const body = req.method === "GET" || req.method === "DELETE" ? undefined : await req.json().catch(() => ({}));
  try {
    const data = await chayRoute(await supabaseServer(), req.method, path.join("/"), req.nextUrl.searchParams, body);
    return data === undefined ? new NextResponse(null, { status: 204 }) : NextResponse.json(data);
  } catch (e) {
    const loi = e instanceof LoiHttp ? e : new LoiHttp(500, "Lỗi máy chủ");
    return NextResponse.json({ message: loi.message }, { status: loi.status });
  }
}
export { xuLy as GET, xuLy as POST, xuLy as PUT, xuLy as PATCH, xuLy as DELETE };
