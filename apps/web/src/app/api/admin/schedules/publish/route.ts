import { NextResponse } from "next/server";
import { xacThucPhienServer } from "@/app/api/dat/_auth";

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

const fmtDdMm = (ymd: string) => {
  const [, m, d] = ymd.split("-");
  return m && d ? `${d}/${m}` : ymd;
};

export async function POST(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN"]);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const teacherId = Number(body?.teacherId);
  const weekStart = String(body?.weekStart ?? "").trim();
  const weekEnd = String(body?.weekEnd ?? "").trim();

  if (!Number.isInteger(teacherId) || teacherId <= 0 || !YMD_RE.test(weekStart) || !YMD_RE.test(weekEnd)) {
    return NextResponse.json({ message: "Thiếu thông tin giáo viên hoặc tuần làm việc hợp lệ." }, { status: 400 });
  }

  const startIso = new Date(`${weekStart}T00:00:00+07:00`).toISOString();
  const endIso = new Date(`${weekEnd}T23:59:59+07:00`).toISOString();

  const [teacherRes, theoryRes, practiceRes] = await Promise.all([
    auth.adminDb
      .from("ho_so_giao_vien")
      .select("id, userId, nguoi_dung!inner(name)")
      .eq("id", teacherId)
      .maybeSingle(),
    auth.adminDb
      .from("lich_ly_thuyet")
      .select("id, classId")
      .eq("teacherId", teacherId)
      .neq("status", "CANCELLED")
      .gte("startsAt", startIso)
      .lte("startsAt", endIso),
    auth.adminDb
      .from("lich_thuc_hanh")
      .select("id, enrollmentId")
      .eq("teacherId", teacherId)
      .neq("status", "CANCELLED")
      .gte("startsAt", startIso)
      .lte("startsAt", endIso),
  ]);

  if (teacherRes.error || !teacherRes.data) {
    return NextResponse.json({ message: "Không tìm thấy giáo viên được chọn." }, { status: 404 });
  }

  const theoryRows = (theoryRes.data ?? []) as { id: number; classId: number }[];
  const practiceRows = (practiceRes.data ?? []) as { id: number; enrollmentId: number }[];
  const total = theoryRows.length + practiceRows.length;

  if (total === 0) {
    return NextResponse.json(
      { message: "Tuần này chưa có buổi dạy/học nào để xác nhận lưu thời khóa biểu." },
      { status: 400 },
    );
  }

  const classIds = [...new Set(theoryRows.map((r) => r.classId).filter(Boolean))];
  const enrollmentIds = [...new Set(practiceRows.map((r) => r.enrollmentId).filter(Boolean))];

  const [classEnrollRes, practiceEnrollRes] = await Promise.all([
    classIds.length > 0
      ? auth.adminDb
          .from("ghi_danh")
          .select("id, ho_so_hoc_vien(userId)")
          .in("classId", classIds)
          .eq("status", "STUDYING")
      : Promise.resolve({ data: [], error: null }),
    enrollmentIds.length > 0
      ? auth.adminDb
          .from("ghi_danh")
          .select("id, ho_so_hoc_vien(userId)")
          .in("id", enrollmentIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  type EnrollUserRow = {
    ho_so_hoc_vien: { userId: number | null } | { userId: number | null }[] | null;
  };
  const studentUserIds = new Set<number>();
  for (const row of [
    ...((classEnrollRes.data ?? []) as unknown as EnrollUserRow[]),
    ...((practiceEnrollRes.data ?? []) as unknown as EnrollUserRow[]),
  ]) {
    const sp = Array.isArray(row.ho_so_hoc_vien) ? row.ho_so_hoc_vien[0] : row.ho_so_hoc_vien;
    if (sp?.userId) studentUserIds.add(Number(sp.userId));
  }

  type TeacherWithUser = { userId: number; nguoi_dung?: { name: string | null } | { name: string | null }[] | null };
  const teacherData = teacherRes.data as unknown as TeacherWithUser;
  const teacherUser = Array.isArray(teacherData.nguoi_dung)
    ? teacherData.nguoi_dung[0]
    : teacherData.nguoi_dung;
  const teacherName = String(teacherUser?.name ?? `GV #${teacherId}`);
  const teacherUserId = Number(teacherRes.data.userId);
  const weekLabel = `${fmtDdMm(weekStart)} – ${fmtDdMm(weekEnd)}`;

  const studentIds = [...studentUserIds];
  const studentTitle = `Thời khóa biểu học tuần ${weekLabel} đã được cập nhật`.slice(0, 150);
  const studentBody =
    `Admin đã xác nhận lưu thời khóa biểu tuần ${weekLabel} (GV ${teacherName}). Lịch học mới đã được tải lên mục Lịch học của bạn.`.slice(
      0,
      5000,
    );

  // Gửi thông báo giáo viên, gửi hàng loạt cho học viên (1 thong_bao + 1 bulk insert), và ghi audit log song song
  const notifyStudents = async () => {
    if (studentIds.length === 0) return;
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const notifRes = await auth.adminDb
        .from("thong_bao")
        .insert({ title: studentTitle, body: studentBody, createdById: auth.actor.id })
        .select("id")
        .single();
      if (!notifRes.error && notifRes.data?.id) {
        const recRes = await auth.adminDb.from("nguoi_nhan_thong_bao").insert(
          studentIds.map((userId) => ({
            notificationId: notifRes.data.id,
            userId,
            emailStatus: "SKIPPED" as const,
          })),
        );
        if (!recRes.error) return;
      }
    }
    // Fallback nếu không có service role hoặc lỗi insert trực tiếp: chạy song song theo lô
    const BATCH = 10;
    for (let i = 0; i < studentIds.length; i += BATCH) {
      await Promise.all(
        studentIds.slice(i, i + BATCH).map((studentUserId) =>
          auth.adminDb.rpc("gui_thong_bao_he_thong", {
            p_actor_id: auth.actor.id,
            p_user_id: studentUserId,
            p_title: studentTitle,
            p_body: studentBody,
          }),
        ),
      );
    }
  };

  await Promise.all([
    teacherUserId > 0
      ? auth.adminDb.rpc("gui_thong_bao_he_thong", {
          p_actor_id: auth.actor.id,
          p_user_id: teacherUserId,
          p_title: `Thời khóa biểu tuần ${weekLabel} đã được xác nhận`,
          p_body: `Admin đã xác nhận lưu thời khóa biểu dạy và học tuần ${weekLabel} gồm ${total} buổi (${theoryRows.length} Lý thuyết, ${practiceRows.length} Thực hành/Sa hình/DAT). Lịch đã được tải lên mục Thời khóa biểu của bạn.`,
        })
      : Promise.resolve(),
    notifyStudents(),
    auth.adminDb.from("nhat_ky_thao_tac").insert({
      actorId: auth.actor.id,
      action: "PUBLISH_WEEKLY_SCHEDULE",
      entity: "WeeklySchedule",
      entityId: `${teacherId}:${weekStart}`,
      ip: auth.actor.ip,
      after: {
        teacherId,
        weekStart,
        weekEnd,
        total,
        theoryCount: theoryRows.length,
        practiceCount: practiceRows.length,
        notifiedStudents: studentIds.length,
      },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    weekLabel,
    total,
    theoryCount: theoryRows.length,
    practiceCount: practiceRows.length,
    notifiedStudents: studentIds.length,
  });
}
