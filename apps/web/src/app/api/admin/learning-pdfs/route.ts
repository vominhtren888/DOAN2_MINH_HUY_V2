import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

const BUCKET = "learning-pdfs";
const MAX_BYTES = 20 * 1024 * 1024;

function safeSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "tai-lieu";
}

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ message: "Không đọc được dữ liệu tải lên." }, { status: 400 });
  }

  const file = form.get("file");
  const rawTitle = String(form.get("title") ?? "").trim();
  const rawModuleId = Number(form.get("moduleId") ?? 0);

  if (!(file instanceof File)) {
    return NextResponse.json({ message: "Vui lòng chọn file PDF." }, { status: 400 });
  }
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) {
    return NextResponse.json({ message: "Chỉ chấp nhận file định dạng .pdf." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ message: "Kích thước file PDF phải lớn hơn 0 và tối đa 20 MB." }, { status: 400 });
  }

  const title = (rawTitle || file.name.replace(/\.pdf$/i, "")).slice(0, 200);
  const now = new Date().toISOString();

  // Bảo đảm bucket tồn tại
  const { data: buckets, error: listErr } = await auth.adminDb.storage.listBuckets();
  if (listErr) {
    return NextResponse.json({ message: `Lỗi kiểm tra kho lưu trữ: ${listErr.message}` }, { status: 500 });
  }
  if (!buckets?.some((b) => b.name === BUCKET)) {
    const { error: createErr } = await auth.adminDb.storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: MAX_BYTES,
      allowedMimeTypes: ["application/pdf"],
    });
    if (createErr && !createErr.message.toLowerCase().includes("already")) {
      return NextResponse.json({ message: `Không tạo được bucket lưu PDF: ${createErr.message}` }, { status: 500 });
    }
  }

  // Tìm chương
  let moduleId = rawModuleId > 0 ? rawModuleId : 0;
  if (!moduleId) {
    const { data: firstMod } = await auth.adminDb
      .from("learning_modules")
      .select("id")
      .eq("isPublished", true)
      .order("order")
      .limit(1)
      .maybeSingle();
    if (firstMod) moduleId = firstMod.id;
  }
  if (!moduleId) {
    const { data: anyMod } = await auth.adminDb.from("learning_modules").select("id").order("id").limit(1).maybeSingle();
    if (anyMod) moduleId = anyMod.id;
  }
  if (!moduleId) {
    return NextResponse.json({ message: "Chưa có chương học liệu nào để gắn PDF." }, { status: 400 });
  }

  // Upload file
  const objectPath = `${Date.now()}-${safeSlug(file.name)}.pdf`;
  const buf = Buffer.from(await file.arrayBuffer());
  const { error: uploadErr } = await auth.adminDb.storage.from(BUCKET).upload(objectPath, buf, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (uploadErr) {
    return NextResponse.json({ message: `Lỗi tải PDF lên Storage: ${uploadErr.message}` }, { status: 500 });
  }

  const { data: urlData } = auth.adminDb.storage.from(BUCKET).getPublicUrl(objectPath);
  const publicUrl = urlData.publicUrl;

  // Tìm hoặc tạo bài học chứa PDF trong chương
  let { data: lesson } = await auth.adminDb
    .from("lessons")
    .select("id")
    .eq("moduleId", moduleId)
    .eq("isPublished", true)
    .order("order")
    .limit(1)
    .maybeSingle();

  if (!lesson) {
    const { data: createdLesson, error: lessonErr } = await auth.adminDb
      .from("lessons")
      .insert({
        moduleId,
        title: "Tài liệu PDF",
        content: null,
        order: 0,
        isPublished: true,
        updatedAt: now,
      })
      .select("id")
      .single();
    if (lessonErr || !createdLesson) {
      await auth.adminDb.storage.from(BUCKET).remove([objectPath]);
      return NextResponse.json({ message: lessonErr?.message ?? "Không tạo được bài học chứa PDF." }, { status: 500 });
    }
    lesson = createdLesson;
  }

  const { data: maxRes } = await auth.adminDb
    .from("learning_resources")
    .select("order")
    .eq("lessonId", lesson.id)
    .order("order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: inserted, error: insertErr } = await auth.adminDb
    .from("learning_resources")
    .insert({
      lessonId: lesson.id,
      title,
      type: "PDF",
      url: publicUrl,
      order: (maxRes?.order ?? 0) + 1,
      updatedAt: now,
    })
    .select("id,title,url")
    .single();

  if (insertErr || !inserted) {
    await auth.adminDb.storage.from(BUCKET).remove([objectPath]);
    return NextResponse.json({ message: insertErr?.message ?? "Không lưu được bản ghi tài liệu." }, { status: 500 });
  }

  return NextResponse.json(inserted);
}

export async function DELETE(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;

  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ message: "Mã tài liệu không hợp lệ." }, { status: 400 });
  }

  const { data: existing } = await auth.adminDb
    .from("learning_resources")
    .select("id,url")
    .eq("id", id)
    .maybeSingle();
  if (!existing) {
    return NextResponse.json({ message: "Không tìm thấy tài liệu." }, { status: 404 });
  }

  const { error: delErr } = await auth.adminDb.from("learning_resources").delete().eq("id", id);
  if (delErr) {
    return NextResponse.json({ message: delErr.message }, { status: 500 });
  }

  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = existing.url.indexOf(marker);
  if (idx !== -1) {
    const objectPath = decodeURIComponent(existing.url.slice(idx + marker.length).split("?")[0] ?? "");
    if (objectPath) await auth.adminDb.storage.from(BUCKET).remove([objectPath]);
  }

  return NextResponse.json({ ok: true });
}
