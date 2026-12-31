import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";
import { parseCsv, parseXlsx } from "@/app/api/dat/_spreadsheet";
import {
  provisionCourseStudentAccounts,
  type ProvisionAccountsResult,
} from "@/lib/provision-course-accounts";

const MAX_BYTES = 5 * 1024 * 1024;

const normalize = (v: string) =>
  v
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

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

  const classIdRaw = String(form.get("classId") ?? "").trim();
  const numericClassId = /^\d+$/.test(classIdRaw) ? Number(classIdRaw) : null;
  const finalizeFlag = String(form.get("finalizeCourse") ?? "").trim().toLowerCase();
  const shouldFinalize = finalizeFlag === "true" || finalizeFlag === "1";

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

  if (grid.length === 0) {
    return NextResponse.json({ message: "File không có dòng dữ liệu nào." }, { status: 400 });
  }

  const firstRowNorm = grid[0].map((c) => normalize(String(c ?? "")));
  const firstRowJoined = firstRowNorm.join(" ");
  const hasHeader =
    firstRowJoined.includes("ma gd") ||
    firstRowJoined.includes("hoc vien") ||
    firstRowJoined.includes("email") ||
    firstRowJoined.includes("giao vien");
  const startIdx = hasHeader ? 1 : 0;

  if (grid.length <= startIdx) {
    return NextResponse.json({ message: "File không có dòng dữ liệu nào." }, { status: 400 });
  }

  // Tự nhận diện chỉ số cột theo tiêu đề (giữ mặc định 0, 1, 2, 4, 5 khi không có tiêu đề)
  const findCol = (pred: (h: string) => boolean, fallback: number) => {
    if (!hasHeader) return fallback;
    const idx = firstRowNorm.findIndex(pred);
    return idx >= 0 ? idx : fallback;
  };
  const colEnrollmentId = findCol((h) => h.includes("ma gd") || h === "id" || h.includes("ghi danh"), 0);
  const colStudentName = findCol(
    (h) => h.includes("hoc vien") && !h.includes("email") && !h.includes("ma"),
    1,
  );
  const colStudentEmail = findCol(
    (h) => h.includes("email") && (h.includes("hoc vien") || h.includes("hv") || !h.includes("giao vien")),
    2,
  );
  const colTeacher = findCol(
    (h) => h.includes("giao vien") || h.includes("gv") || h.includes("phu trach"),
    4,
  );
  const colReason = findCol((h) => h.includes("ly do") || h.includes("ghi chu") || h.includes("note"), 5);

  const [teachersRes, enrollmentsRes, assignsRes] = await Promise.all([
    auth.adminDb
      .from("ho_so_giao_vien")
      .select("id, note, nguoi_dung!inner(id, name, email, isActive)")
      .order("id", { ascending: true }),
    auth.adminDb
      .from("ghi_danh")
      .select(
        "id, classId, status, ho_so_hoc_vien(nguoi_dung(name, email)), ho_so_dang_ky(fullName, khoa_hoc(licenseClassCode, transmission)), lop_hoc!enrollments_classId_fkey(code, teacherId, licenseClassCode, transmission)",
      )
      .neq("status", "DROPPED"),
    auth.adminDb
      .from("phan_cong_giao_vien")
      .select("id, enrollmentId, teacherId")
      .is("endedAt", null),
  ]);

  type TeacherInfo = { id: number; userId: number; name: string; email: string; note: string | null };
  type RawTeacherRow = {
    id: number;
    note: string | null;
    nguoi_dung:
      | { id: number; name: string; email: string; isActive: boolean }
      | { id: number; name: string; email: string; isActive: boolean }[]
      | null;
  };
  const activeTeachers: TeacherInfo[] = ((teachersRes.data ?? []) as unknown as RawTeacherRow[])
    .map((t) => {
      const u = Array.isArray(t.nguoi_dung) ? t.nguoi_dung[0] : t.nguoi_dung;
      return {
        id: Number(t.id),
        userId: Number(u?.id ?? 0),
        name: String(u?.name ?? `GV #${t.id}`),
        email: String(u?.email ?? ""),
        note: t.note ?? null,
        isActive: Boolean(u?.isActive),
      };
    })
    .filter((t) => t.isActive && t.userId > 0);

  const teacherById = new Map<number, TeacherInfo>();
  const teacherByEmail = new Map<string, TeacherInfo>();
  const teacherByName = new Map<string, TeacherInfo[]>();

  for (const t of activeTeachers) {
    teacherById.set(t.id, t);
    if (t.email) teacherByEmail.set(normalize(t.email), t);
    const nName = normalize(t.name);
    if (nName) {
      const list = teacherByName.get(nName) ?? [];
      list.push(t);
      teacherByName.set(nName, list);
    }
  }

  type EnrollmentInfo = {
    id: number;
    classId: number | null;
    classCode: string | null;
    classTeacherId: number | null;
    studentName: string;
    studentEmail: string;
    licenseClassCode: string;
    transmission: string;
  };
  const enrollmentById = new Map<number, EnrollmentInfo>();
  const enrollmentsByEmail = new Map<string, EnrollmentInfo[]>();
  const enrollmentsByName = new Map<string, EnrollmentInfo[]>();

  type RawEnrollRow = {
    id: number;
    classId: number | null;
    ho_so_hoc_vien:
      | { nguoi_dung: { name: string; email: string } | { name: string; email: string }[] | null }
      | { nguoi_dung: { name: string; email: string } | { name: string; email: string }[] | null }[]
      | null;
    ho_so_dang_ky:
      | {
          fullName: string;
          khoa_hoc:
            | { licenseClassCode: string; transmission: string }
            | { licenseClassCode: string; transmission: string }[]
            | null;
        }
      | {
          fullName: string;
          khoa_hoc:
            | { licenseClassCode: string; transmission: string }
            | { licenseClassCode: string; transmission: string }[]
            | null;
        }[]
      | null;
    lop_hoc:
      | { code: string; teacherId: number | null; licenseClassCode: string; transmission: string }
      | { code: string; teacherId: number | null; licenseClassCode: string; transmission: string }[]
      | null;
  };

  for (const e of (enrollmentsRes.data ?? []) as unknown as RawEnrollRow[]) {
    const sp = Array.isArray(e.ho_so_hoc_vien) ? e.ho_so_hoc_vien[0] : e.ho_so_hoc_vien;
    const u = sp ? (Array.isArray(sp.nguoi_dung) ? sp.nguoi_dung[0] : sp.nguoi_dung) : null;
    const reg = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
    const kh = reg ? (Array.isArray(reg.khoa_hoc) ? reg.khoa_hoc[0] : reg.khoa_hoc) : null;
    const cls = Array.isArray(e.lop_hoc) ? e.lop_hoc[0] : e.lop_hoc;
    const info: EnrollmentInfo = {
      id: Number(e.id),
      classId: e.classId === null || e.classId === undefined ? null : Number(e.classId),
      classCode: cls?.code ?? null,
      classTeacherId: cls?.teacherId ? Number(cls.teacherId) : null,
      studentName: String(u?.name ?? reg?.fullName ?? `HV #${e.id}`),
      studentEmail: String(u?.email ?? ""),
      licenseClassCode: String(cls?.licenseClassCode ?? kh?.licenseClassCode ?? "B"),
      transmission: String(cls?.transmission ?? kh?.transmission ?? "MANUAL"),
    };
    enrollmentById.set(info.id, info);
    if (info.studentEmail) {
      const key = normalize(info.studentEmail);
      const list = enrollmentsByEmail.get(key) ?? [];
      list.push(info);
      enrollmentsByEmail.set(key, list);
    }
    const nameKey = normalize(info.studentName);
    if (nameKey) {
      const list = enrollmentsByName.get(nameKey) ?? [];
      list.push(info);
      enrollmentsByName.set(nameKey, list);
    }
  }

  const currentAssignByEnrollment = new Map<number, { id: number; teacherId: number }>();
  for (const a of (assignsRes.data ?? []) as unknown as { id: number; enrollmentId: number; teacherId: number }[]) {
    currentAssignByEnrollment.set(Number(a.enrollmentId), {
      id: Number(a.id),
      teacherId: Number(a.teacherId),
    });
  }

  const assigned: { row: number; enrollmentId: number; studentName: string; teacherName: string }[] = [];
  const skipped: { row: number; student: string; reason: string }[] = [];
  const errors: { row: number; student: string; reason: string }[] = [];
  const seenEnrollmentIds = new Set<number>();
  const notifyByTeacherUser = new Map<number, { teacherName: string; students: string[] }>();
  const now = new Date().toISOString();

  const resolveTeacher = (raw: string): { teacher: TeacherInfo | null; ambiguous?: boolean } => {
    const n = normalize(raw);
    if (!n) return { teacher: null };
    const byEmail = teacherByEmail.get(n);
    if (byEmail) return { teacher: byEmail };

    const emailMatch = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) {
      const extracted = teacherByEmail.get(normalize(emailMatch[0]));
      if (extracted) return { teacher: extracted };
    }

    const cleanedName = n.replace(/^(giao vien|gv)\s*[:\-]?\s*/, "").trim();
    const byName = teacherByName.get(n) ?? teacherByName.get(cleanedName);
    if (byName && byName.length === 1) return { teacher: byName[0] };
    if (byName && byName.length > 1) return { teacher: null, ambiguous: true };

    const idCleaned = n.replace(/^(#|gv\s*#?)/, "").trim();
    if (/^\d+$/.test(idCleaned)) {
      const byId = teacherById.get(Number(idCleaned));
      if (byId) return { teacher: byId };
    }
    return { teacher: null };
  };

  for (let i = startIdx; i < grid.length; i++) {
    const cells = grid[i];
    const rowNum = i + 1;
    const enrollmentIdRaw = String(cells[colEnrollmentId] ?? "").trim();
    const studentNameRaw = String(cells[colStudentName] ?? "").trim();
    const studentEmailRaw = String(cells[colStudentEmail] ?? "").trim();
    const teacherRef = String(cells[colTeacher] ?? "").trim();
    const reason = String(cells[colReason] ?? "").trim().slice(0, 500);

    if (!enrollmentIdRaw && !studentNameRaw && !studentEmailRaw && !teacherRef && !reason) {
      continue;
    }

    const studentLabel = studentNameRaw || studentEmailRaw || enrollmentIdRaw || `Dòng ${rowNum}`;

    if (!teacherRef) {
      skipped.push({ row: rowNum, student: studentLabel, reason: "Chưa điền giáo viên." });
      continue;
    }

    // Resolve enrollment by Mã GD first, fallback by email, then unique student name
    let enrollment: EnrollmentInfo | undefined;
    const cleanedEnrollmentId = enrollmentIdRaw.replace(/^#/, "").trim();
    if (/^\d+$/.test(cleanedEnrollmentId)) {
      enrollment = enrollmentById.get(Number(cleanedEnrollmentId));
    }
    if (!enrollment && studentEmailRaw) {
      const matches = enrollmentsByEmail.get(normalize(studentEmailRaw)) ?? [];
      if (numericClassId !== null) {
        enrollment = matches.find((m) => m.classId === numericClassId) ?? matches[0];
      } else {
        enrollment = matches[0];
      }
    }
    if (!enrollment && studentNameRaw) {
      const matches = enrollmentsByName.get(normalize(studentNameRaw)) ?? [];
      const inClass = numericClassId !== null ? matches.filter((m) => m.classId === numericClassId) : matches;
      if (inClass.length === 1) enrollment = inClass[0];
      else if (matches.length === 1) enrollment = matches[0];
    }

    if (!enrollment) {
      errors.push({
        row: rowNum,
        student: studentLabel,
        reason: "Không tìm thấy học viên (Mã GD / Email không khớp hoặc học viên đã nghỉ học).",
      });
      continue;
    }

    if (numericClassId !== null && enrollment.classId !== numericClassId) {
      errors.push({
        row: rowNum,
        student: enrollment.studentName,
        reason: "Học viên không thuộc khóa đang chọn.",
      });
      continue;
    }

    if (seenEnrollmentIds.has(enrollment.id)) {
      skipped.push({
        row: rowNum,
        student: enrollment.studentName,
        reason: "Trùng học viên trong cùng file Excel.",
      });
      continue;
    }
    seenEnrollmentIds.add(enrollment.id);

    const { teacher, ambiguous } = resolveTeacher(teacherRef);
    if (!teacher) {
      errors.push({
        row: rowNum,
        student: enrollment.studentName,
        reason: ambiguous
          ? `Có nhiều giáo viên trùng tên "${teacherRef}". Vui lòng điền Email giáo viên.`
          : `Không tìm thấy giáo viên đang hoạt động: "${teacherRef}".`,
      });
      continue;
    }

    // Bắt buộc: 1 khóa chỉ có 1 giáo viên phụ trách duy nhất
    if (enrollment.classId !== null) {
      if (enrollment.classTeacherId !== null && enrollment.classTeacherId !== teacher.id) {
        const leadName = teacherById.get(enrollment.classTeacherId)?.name ?? `#${enrollment.classTeacherId}`;
        errors.push({
          row: rowNum,
          student: enrollment.studentName,
          reason: `Khóa ${enrollment.classCode ?? enrollment.classId} chỉ có 1 giáo viên phụ trách duy nhất là ${leadName}. Muốn đổi giáo viên, vui lòng cập nhật tại Quản lý khóa học.`,
        });
        continue;
      }
      if (enrollment.classTeacherId === null) {
        await auth.adminDb
          .from("lop_hoc")
          .update({ teacherId: teacher.id, updatedAt: now })
          .eq("id", enrollment.classId);
        enrollment.classTeacherId = teacher.id;
      }
    }

    const current = currentAssignByEnrollment.get(enrollment.id);
    if (current && current.teacherId === teacher.id) {
      skipped.push({
        row: rowNum,
        student: enrollment.studentName,
        reason: `Đã phân công đúng giáo viên ${teacher.name}.`,
      });
      continue;
    }

    if (current) {
      const { error: closeErr } = await auth.adminDb
        .from("phan_cong_giao_vien")
        .update({ endedAt: now, updatedAt: now })
        .eq("id", current.id);
      if (closeErr) {
        errors.push({
          row: rowNum,
          student: enrollment.studentName,
          reason: `Không đóng được phân công cũ: ${closeErr.message}`,
        });
        continue;
      }
    }

    const { error: insertErr } = await auth.adminDb.from("phan_cong_giao_vien").insert({
      enrollmentId: enrollment.id,
      teacherId: teacher.id,
      assignedById: auth.actor.id,
      startedAt: now,
      endedAt: null,
      reason: reason || "Phân công từ file Excel",
      updatedAt: now,
    });

    if (insertErr) {
      errors.push({
        row: rowNum,
        student: enrollment.studentName,
        reason: `Không lưu được phân công: ${insertErr.message}`,
      });
      continue;
    }

    currentAssignByEnrollment.set(enrollment.id, { id: -1, teacherId: teacher.id });
    assigned.push({
      row: rowNum,
      enrollmentId: enrollment.id,
      studentName: enrollment.studentName,
      teacherName: teacher.name,
    });

    const entry = notifyByTeacherUser.get(teacher.userId) ?? {
      teacherName: teacher.name,
      students: [],
    };
    entry.students.push(enrollment.studentName);
    notifyByTeacherUser.set(teacher.userId, entry);
  }

  // Send 1 consolidated notification per teacher
  for (const [teacherUserId, info] of notifyByTeacherUser.entries()) {
    const count = info.students.length;
    const preview = info.students.slice(0, 5).join(", ");
    const suffix = count > 5 ? ` và ${count - 5} học viên khác` : "";
    await auth.adminDb.rpc("gui_thong_bao_he_thong", {
      p_actor_id: auth.actor.id,
      p_user_id: teacherUserId,
      p_title: "Phân công học viên mới",
      p_body: `Bạn vừa được phân công phụ trách ${count} học viên: ${preview}${suffix}.`,
    });
  }

  let finalized = false;
  let finalizedCourseCode: string | null = null;
  let provisionedAccounts: ProvisionAccountsResult | null = null;
  if (shouldFinalize && numericClassId !== null && errors.length === 0) {
    const { data: updatedCls, error: finErr } = await auth.adminDb
      .from("lop_hoc")
      .update({ status: "IN_PROGRESS", updatedAt: now })
      .eq("id", numericClassId)
      .in("status", ["UPCOMING", "OPEN", "IN_PROGRESS"])
      .select("code")
      .maybeSingle();
    if (!finErr && updatedCls) {
      finalized = true;
      finalizedCourseCode = String(updatedCls.code);
      provisionedAccounts = await provisionCourseStudentAccounts(
        auth.adminDb,
        numericClassId,
        auth.actor.id,
      );
    }
  }

  await auth.adminDb.from("nhat_ky_thao_tac").insert({
    actorId: auth.actor.id,
    action: finalized ? "BULK_IMPORT_ASSIGNMENTS_AND_FINALIZE_COURSE" : "BULK_IMPORT_ASSIGNMENTS",
    entity: "phan_cong_giao_vien",
    entityId: file.name.slice(0, 120),
    ip: auth.actor.ip,
    after: {
      classId: numericClassId,
      assigned: assigned.length,
      skipped: skipped.length,
      errors: errors.length,
      finalized,
      finalizedCourseCode,
      accountsCreated: provisionedAccounts?.created.length ?? 0,
      accountsActivated: provisionedAccounts?.activated.length ?? 0,
    },
  });

  return NextResponse.json({
    total: assigned.length + skipped.length + errors.length,
    assigned,
    skipped,
    errors,
    finalized,
    courseCode: finalizedCourseCode,
    provisionedAccounts,
  });
}
