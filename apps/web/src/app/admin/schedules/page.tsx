import dynamic from "next/dynamic";
import Link from "next/link";
import { taiDuLieuXepLichBanTuDong } from "@/lib/admin-scheduling-data";
import type { AdminAvailability } from "@/lib/groupa";
import type { BuoiLyThuyet, Schedule } from "@/lib/practice";
import type { RescheduleRequest } from "@/lib/reschedule-requests";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { ngayVietNam } from "@/lib/teaching-schedule-requests";
import type { ActiveTeacherOption } from "./trello-schedule-board";

const BangXepLichTrello = dynamic(
  () => import("./trello-schedule-board").then((m) => m.BangXepLichTrello),
  {
    loading: () => (
      <div className="h-[560px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
    ),
  },
);

type TeacherApiRow = {
  id: number;
  user: { name: string; email?: string; isActive: boolean };
};

export default async function TrangXepLichGiangDay({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; teacherId?: string }>;
}) {
  taiTruoc(
    "admin/teachers",
    "admin/theory-schedules",
    "admin/practice/schedules",
    "admin/teacher-availabilities",
    "admin/reschedule-requests?status=APPROVED",
  );
  const [, sp] = await Promise.all([yeuCauDangNhap("ADMIN"), searchParams]);

  const [teachersRaw, theorySchedules, practiceSchedules, availabilities, approvedReschedules, smartData] =
    await Promise.all([
      layDuLieuXacThuc<TeacherApiRow[]>("admin/teachers"),
      layDuLieuXacThuc<BuoiLyThuyet[]>("admin/theory-schedules"),
      layDuLieuXacThuc<Schedule[]>("admin/practice/schedules"),
      layDuLieuXacThuc<AdminAvailability[]>("admin/teacher-availabilities"),
      layDuLieuXacThuc<RescheduleRequest[]>("admin/reschedule-requests?status=APPROVED").catch(
        () => [] as RescheduleRequest[],
      ),
      taiDuLieuXepLichBanTuDong(),
    ]);

  const activeTeachers: ActiveTeacherOption[] = teachersRaw
    .filter((t) => t.user.isActive)
    .map((t) => ({
      id: t.id,
      name: t.user.name,
      email: t.user.email ?? "",
    }));

  const initialWeek =
    sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : ngayVietNam(new Date());
  const initialTeacherId =
    sp.teacherId && /^\d+$/.test(sp.teacherId) && activeTeachers.some((t) => t.id === Number(sp.teacherId))
      ? Number(sp.teacherId)
      : activeTeachers[0]?.id ?? null;

  const slimPracticeSchedules: Schedule[] = practiceSchedules.map((s) => ({
    ...s,
    confirmedAt: null,
    enrollment: {
      id: s.enrollment.id,
      class: s.enrollment.class
        ? { id: s.enrollment.class.id, code: s.enrollment.class.code, name: "", status: "" }
        : null,
      student: { user: { name: s.enrollment.student.user.name } },
    },
    teacher: { id: s.teacher.id, user: { name: "" } },
    session: s.session
      ? ({ id: s.session.id } as Schedule["session"])
      : null,
  }));

  const slimTheorySchedules: BuoiLyThuyet[] = theorySchedules.map((b) => ({
    ...b,
    teacher: { id: b.teacher.id, user: { name: "" } },
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Xếp lịch dạy và học (Bảng kéo thả)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Xếp thời khóa biểu chung cho cả <strong>Giáo viên</strong> và <strong>Học viên</strong> bằng cách kéo thẻ{" "}
            <strong>Lý thuyết</strong>, <strong>Sa hình</strong> hoặc <strong>Chạy DAT</strong> vào ô{" "}
            <strong>(Ngày, Ca)</strong> rồi bấm <strong>Xác nhận lưu thời khóa biểu</strong> để gửi thông báo và tải lịch lên phía Giáo viên &amp; Học viên.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link
            href="/admin/schedule-requests"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Duyệt đăng ký lịch dạy GV
          </Link>
          <Link
            href="/admin/extra-practice-requests"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
          >
            Duyệt tập thêm sa hình HV
          </Link>
        </div>
      </div>

      <BangXepLichTrello
        teachers={activeTeachers}
        activeCourses={smartData.activeCourses}
        inactiveCourseCount={smartData.inactiveCourseCount}
        students={smartData.students}
        theorySchedules={slimTheorySchedules}
        practiceSchedules={slimPracticeSchedules}
        availabilities={availabilities}
        approvedReschedules={approvedReschedules}
        initialWeek={initialWeek}
        initialTeacherId={initialTeacherId}
      />
    </div>
  );
}
