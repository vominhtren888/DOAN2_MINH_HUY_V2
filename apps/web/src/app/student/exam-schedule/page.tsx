import Link from "next/link";
import { BangDieuKien } from "@/components/portal/eligibility";
import { gearbox } from "@/lib/api";
import { type DangKyThi, type DieuKienDuThi } from "@/lib/groupa";
import { layDuLieuXacThuc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { ngayVietNam } from "@/lib/teaching-schedule-requests";
import { ThoiKhoaBieuLichThi } from "./student-exam-timetable";

type StudentEligibilityRow = {
  enrollmentId: number;
  status: string;
  licenseClassCode: string;
  transmission: "MANUAL" | "AUTO";
  eligibility: DieuKienDuThi;
};

export default async function TrangLichThi({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  await yeuCauDangNhap("STUDENT");
  const [sp, allRows, eligList, sb] = await Promise.all([
    searchParams,
    layDuLieuXacThuc<DangKyThi[]>("student/exam-registrations"),
    layDuLieuXacThuc<StudentEligibilityRow[]>("student/eligibility").catch(() => [] as StudentEligibilityRow[]),
    supabaseServer(),
  ]);

  // Học viên chỉ xem các lịch thi chính thức đã được Admin duyệt
  const rows = allRows.filter((r) => r.status === "APPROVED");
  const focusDateYmd = sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : null;
  const initialTodayYmd = ngayVietNam(new Date());

  // Đọc thông tin khóa mới ghép thi lại / lý do dời khóa (nếu có) và hạng bằng cấp từ ghi_danh
  const enrollmentIds = [...new Set([...rows.map((r) => r.enrollmentId), ...eligList.map((e) => e.enrollmentId)])];
  const eligByEnroll = new Map(eligList.map((e) => [e.enrollmentId, e]));
  const enrollmentMeta: Record<
    number,
    {
      status: string;
      retakeClassCode: string | null;
      retakeReason: "FAILED" | "INELIGIBLE" | null;
      licenseClassCode?: string | null;
      transmission?: "MANUAL" | "AUTO" | null;
    }
  > = {};
  if (enrollmentIds.length > 0) {
    const { data: enrRows } = await sb
      .from("ghi_danh")
      .select("id, status, retakeClassId, retakeReason, ho_so_dang_ky(khoa_hoc(licenseClassCode, transmission))" as never)
      .in("id", enrollmentIds);
    type CourseRankJoin = { licenseClassCode?: string | null; transmission?: string | null };
    const typedEnr = (enrRows ?? []) as unknown as {
      id: number;
      status: string;
      retakeClassId?: number | null;
      retakeReason?: string | null;
      ho_so_dang_ky?:
        | { khoa_hoc?: CourseRankJoin | CourseRankJoin[] | null }
        | { khoa_hoc?: CourseRankJoin | CourseRankJoin[] | null }[]
        | null;
    }[];
    const retakeClassIds = [...new Set(typedEnr.map((e) => e.retakeClassId).filter((v): v is number => Boolean(v)))];
    const classCodeById = new Map<number, string>();
    if (retakeClassIds.length > 0) {
      const { data: clsRows } = await sb.from("lop_hoc").select("id, code").in("id", retakeClassIds);
      for (const c of (clsRows ?? []) as { id: number; code: string }[]) {
        classCodeById.set(Number(c.id), String(c.code));
      }
    }
    for (const e of typedEnr) {
      const hs = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
      const kh = hs ? (Array.isArray(hs.khoa_hoc) ? hs.khoa_hoc[0] : hs.khoa_hoc) : null;
      const fallbackElig = eligByEnroll.get(Number(e.id));
      const txRaw = kh?.transmission ?? fallbackElig?.transmission ?? null;
      enrollmentMeta[Number(e.id)] = {
        status: String(e.status ?? ""),
        retakeClassCode: e.retakeClassId ? (classCodeById.get(Number(e.retakeClassId)) ?? null) : null,
        retakeReason:
          e.retakeReason === "INELIGIBLE" || e.retakeReason === "FAILED" ? e.retakeReason : null,
        licenseClassCode: kh?.licenseClassCode ?? fallbackElig?.licenseClassCode ?? null,
        transmission: txRaw === "AUTO" ? "AUTO" : txRaw === "MANUAL" ? "MANUAL" : null,
      };
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Lịch thi và điều kiện dự thi</h1>
          <p className="mt-1 text-sm text-slate-600">
            Theo dõi lịch <strong>Thi tốt nghiệp</strong>, lịch <strong>Thi sát hạch (+14 ngày sau Tốt nghiệp)</strong>. Đúng ngày thi, bấm <strong>Tôi đã thi xong</strong> để báo tín hiệu cho Admin xác nhận kết quả. Đậu Tốt nghiệp sẽ được xếp lịch Thi sát hạch tiếp theo; đậu cả 2 kỳ sẽ <strong>được cấp bằng</strong>; trượt kỳ nào sẽ chuyển vào danh sách thi lại cùng khóa sau (<strong>không cần học lại</strong>).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/student/schedule"
            className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Xem Thời khóa biểu học
          </Link>
          <Link
            href="/student/progress"
            className="inline-flex min-h-10 items-center rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
          >
            Xem tiến độ &amp; DAT
          </Link>
        </div>
      </div>

      {/* Thời khóa biểu Lịch thi 7 ngày x 2 kỳ thi (Thi tốt nghiệp & Thi sát hạch) */}
      <ThoiKhoaBieuLichThi
        exams={rows}
        initialTodayYmd={initialTodayYmd}
        focusDateYmd={focusDateYmd}
        enrollmentMeta={enrollmentMeta}
      />

      {/* Bảng kiểm tra điều kiện dự thi trực tiếp */}
      <section className="space-y-4" aria-labelledby="kiem-tra-dk">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="kiem-tra-dk" className="text-lg font-bold text-slate-900">
            Kiểm tra điều kiện dự thi hiện tại
          </h2>
          <Link href="/student/progress" className="text-sm font-semibold text-sign underline">
            Xem biểu đồ tiến độ bản thân →
          </Link>
        </div>
        {eligList.length ? (
          eligList.map((item) => (
            <div key={item.enrollmentId} className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-base font-bold text-slate-900">
                Hạng {item.licenseClassCode}, {gearbox[item.transmission].toLowerCase()}
              </h3>
              <BangDieuKien e={item.eligibility} />
            </div>
          ))
        ) : null}
      </section>
    </div>
  );
}
