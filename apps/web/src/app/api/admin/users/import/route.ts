import { NextResponse } from "next/server";
import { xacThucPhienServer, type AppRole } from "@/app/api/dat/_auth";
import { parseCsv, parseXlsx } from "@/app/api/dat/_spreadsheet";

const DEFAULT_PASSWORD = "12345678";
const MAX_BYTES = 5 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalize = (v: string) =>
  v
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();

function parseRole(raw: string): AppRole | null {
  const n = normalize(raw);
  if (!n) return "STUDENT";
  if (n === "student" || n.includes("hoc vien") || n === "hv") return "STUDENT";
  if (n === "teacher" || n.includes("giao vien") || n === "gv") return "TEACHER";
  if (n === "consultant" || n.includes("tu van") || n === "tv") return "CONSULTANT";
  if (n === "accountant" || n.includes("ke toan") || n === "kt") return "ACCOUNTANT";
  if (n === "admin" || n.includes("quan tri")) return "ADMIN";
  return null;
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
  if (!(file instanceof File)) {
    return NextResponse.json({ message: "Vui lòng chọn file .xlsx hoặc .csv." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ message: "Kích thước file phải lớn hơn 0 và tối đa 5 MB." }, { status: 400 });
  }

  const lowerName = file.name.toLowerCase();
  let grid: string[][];
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    if (lowerName.endsWith(".csv")) {
      grid = parseCsv(buf.toString("utf8"));
    } else if (lowerName.endsWith(".xlsx")) {
      grid = parseXlsx(buf);
    } else {
      return NextResponse.json({ message: "Chỉ hỗ trợ định dạng .xlsx hoặc .csv (UTF-8)." }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ message: "Không đọc được file Excel/CSV. Hãy kiểm tra lại định dạng." }, { status: 400 });
  }

  if (grid.length <= 1) {
    return NextResponse.json({ message: "File không có dòng dữ liệu nào." }, { status: 400 });
  }

  // Kiểm tra dòng đầu có phải tiêu đề hay không
  const firstRowJoined = normalize(grid[0].join(" "));
  const startIdx =
    firstRowJoined.includes("email") || firstRowJoined.includes("ho ten") || firstRowJoined.includes("name") ? 1 : 0;

  const { data: existingUsers } = await auth.adminDb.from("users").select("email");
  const existingEmails = new Set((existingUsers ?? []).map((u) => u.email.toLowerCase()));

  const created: { row: number; email: string; name: string; role: AppRole }[] = [];
  const skipped: { row: number; email: string; reason: string }[] = [];
  const errors: { row: number; email: string; reason: string }[] = [];
  const seenInFile = new Set<string>();
  const now = new Date().toISOString();

  for (let i = startIdx; i < grid.length; i++) {
    const cells = grid[i];
    const rowNum = i + 1;
    const name = String(cells[0] ?? "").trim();
    const email = String(cells[1] ?? "").trim().toLowerCase();
    const roleRaw = String(cells[2] ?? "").trim();
    const passRaw = String(cells[3] ?? "").trim();

    if (!name && !email && !roleRaw && !passRaw) continue;
    if (!name || name.length > 100) {
      errors.push({ row: rowNum, email, reason: "Họ tên không hợp lệ (1–100 ký tự)." });
      continue;
    }
    if (!EMAIL_RE.test(email)) {
      errors.push({ row: rowNum, email, reason: "Email không hợp lệ." });
      continue;
    }
    const role = parseRole(roleRaw);
    if (!role) {
      errors.push({ row: rowNum, email, reason: `Vai trò không hợp lệ: "${roleRaw}".` });
      continue;
    }
    const password = passRaw || DEFAULT_PASSWORD;
    if (password.length < 8) {
      errors.push({ row: rowNum, email, reason: "Mật khẩu phải từ 8 ký tự trở lên." });
      continue;
    }
    if (existingEmails.has(email) || seenInFile.has(email)) {
      skipped.push({ row: rowNum, email, reason: "Email đã tồn tại." });
      continue;
    }
    seenInFile.add(email);

    const { data: authData, error: authErr } = await auth.adminDb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, role },
    });
    if (authErr || !authData.user) {
      const msg = authErr?.message ?? "Không tạo được tài khoản Auth.";
      if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("registered")) {
        skipped.push({ row: rowNum, email, reason: "Email đã tồn tại trên Auth." });
      } else {
        errors.push({ row: rowNum, email, reason: msg });
      }
      continue;
    }

    const { data: insertedUser, error: userErr } = await auth.adminDb
      .from("users")
      .insert({
        authId: authData.user.id,
        email,
        name,
        role,
        isActive: true,
        updatedAt: now,
      })
      .select("id")
      .single();

    if (userErr || !insertedUser) {
      await auth.adminDb.auth.admin.deleteUser(authData.user.id);
      errors.push({ row: rowNum, email, reason: userErr?.message ?? "Không ghi được bảng users." });
      continue;
    }

    if (role === "STUDENT") {
      await auth.adminDb
        .from("student_profiles")
        .upsert({ userId: insertedUser.id, updatedAt: now }, { onConflict: "userId", ignoreDuplicates: true });
    } else if (role === "TEACHER") {
      await auth.adminDb
        .from("teacher_profiles")
        .upsert({ userId: insertedUser.id, updatedAt: now }, { onConflict: "userId", ignoreDuplicates: true });
    }

    existingEmails.add(email);
    created.push({ row: rowNum, email, name, role });
  }

  await auth.adminDb.from("audit_logs").insert({
    actorId: auth.actor.id,
    action: "BULK_IMPORT_USERS",
    entity: "users",
    entityId: file.name.slice(0, 120),
    ip: auth.actor.ip,
    after: { created: created.length, skipped: skipped.length, errors: errors.length },
  });

  return NextResponse.json({
    total: created.length + skipped.length + errors.length,
    defaultPassword: DEFAULT_PASSWORD,
    created,
    skipped,
    errors,
  });
}
