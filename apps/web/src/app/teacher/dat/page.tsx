import { Info } from "lucide-react";
import { tenGoi } from "@/components/portal/dat";
import { XuatExcelDat, type DatCohortOption } from "@/components/portal/dat-export-picker";
import { TienDoDatCoTimKiem, type DatCohortInfo, type DatHistoryItem } from "@/components/portal/dat-search";
import { gearbox } from "@/lib/api";
import type { DatEnrollment, DatEnrollmentDetail } from "@/lib/dat";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import { FormTeacherNhapDat } from "./form-nhap-dat";

function extractCohort(cls: { code: string; name: string } | null | undefined): DatCohortInfo {
  const code = (cls?.code ?? "").trim();
  const name = (cls?.name ?? "").trim();
  const mCode = code.match(/^(K-\d+)/i);
  if (mCode) {
    const num = Number(mCode[1].replace(/\D+/g, "")) || 0;
    return { key: `khoa-${num}`, label: `Khóa ${mCode[1].toUpperCase()}`, orderNum: num };
  }
  if (name) {
    const mName = name.match(/^(Khóa\s+K?-?\d+)/i);
    if (mName) {
      const num = Number(mName[1].replace(/\D+/g, "")) || 0;
      return { key: `khoa-${num}`, label: mName[1], orderNum: num };
    }
    return { key: `class-${code || name}`, label: name, orderNum: 0 };
  }
  return { key: "chua-xep-khoa", label: "Chưa xếp khóa", orderNum: -1 };
}

export default async function TrangDatGiaoVien() {
  taiTruoc("dat/progress");
  const [, sb] = await Promise.all([yeuCauDangNhap("TEACHER"), supabaseServer()]);
  const [rows, enrsRes] = await Promise.all([
    layDuLieuXacThuc<DatEnrollment[]>("dat/progress"),
    sb.from("ghi_danh").select("id, classes:lop_hoc!enrollments_classId_fkey(code, name)"),
  ]);
  const activeIds = new Set(rows.map((r) => r.id));
  const rowById = new Map(rows.map((r) => [r.id, r]));

  const cohortByEnroll: Record<number, DatCohortInfo> = {};
  const cohortMap = new Map<string, DatCohortOption & { orderNum: number }>();
  for (const e of enrsRes.data ?? []) {
    if (!activeIds.has(e.id)) continue;
    const cls = Array.isArray(e.classes) ? e.classes[0] : e.classes;
    const c = extractCohort(cls);
    cohortByEnroll[e.id] = c;
    const cur = cohortMap.get(c.key) ?? { key: c.key, label: c.label, count: 0, orderNum: c.orderNum };
    cur.count += 1;
    cohortMap.set(c.key, cur);
  }
  for (const r of rows) {
    if (!cohortByEnroll[r.id]) {
      cohortByEnroll[r.id] = extractCohort(null);
    }
  }
  const cohorts: DatCohortOption[] = [...cohortMap.values()]
    .sort((a, b) => (b.orderNum !== a.orderNum ? b.orderNum - a.orderNum : b.label.localeCompare(a.label, "vi")))
    .map(({ key, label, count }) => ({ key, label, count }));

  const enrollmentIds = rows.map((r) => r.id);
  const sessionsByEnroll = new Map<number, DatEnrollmentDetail["datSessions"]>();
  const lastEnteredAtByEnroll: Record<number, string> = {};
  const recentHistory: DatHistoryItem[] = [];

  if (enrollmentIds.length > 0) {
    const { data: sessionRows } = await sb
      .from("phien_chay_dat")
      .select(
        "id, enrollmentId, source, verification, teacherId, startedAt, endedAt, createdAt, updatedAt, distanceMeters, durationSeconds, nightSeconds, xe_tap_lai(plate)",
      )
      .in("enrollmentId", enrollmentIds)
      .order("createdAt", { ascending: false });
    type RawDatSession = {
      id: number;
      enrollmentId: number;
      source: DatEnrollmentDetail["datSessions"][number]["source"];
      verification: DatEnrollmentDetail["datSessions"][number]["verification"];
      teacherId: number | null;
      startedAt: string;
      endedAt: string;
      createdAt: string;
      updatedAt: string;
      distanceMeters: number;
      durationSeconds: number;
      nightSeconds: number | null;
      xe_tap_lai: { plate: string } | { plate: string }[] | null;
    };
    const rawList = (sessionRows ?? []) as unknown as RawDatSession[];
    for (const s of rawList) {
      const eid = Number(s.enrollmentId);
      const veh = Array.isArray(s.xe_tap_lai) ? s.xe_tap_lai[0] : s.xe_tap_lai;
      const enteredAt = s.updatedAt || s.createdAt || s.startedAt;
      if (!lastEnteredAtByEnroll[eid] || enteredAt > lastEnteredAtByEnroll[eid]) {
        lastEnteredAtByEnroll[eid] = enteredAt;
      }
      if (recentHistory.length < 20) {
        const owner = rowById.get(eid);
        recentHistory.push({
          id: Number(s.id),
          enrollmentId: eid,
          studentName: owner?.student.user.name ?? `HV #${eid}`,
          cohortLabel: cohortByEnroll[eid]?.label ?? "Chưa xếp khóa",
          packageLabel: owner ? tenGoi(owner) : "",
          km: Math.round((Number(s.distanceMeters ?? 0) / 1000) * 10) / 10,
          durationMinutes: Math.round(Number(s.durationSeconds ?? 0) / 60),
          nightMinutes: s.nightSeconds != null ? Math.round(Number(s.nightSeconds) / 60) : 0,
          source: s.source,
          verification: s.verification,
          enteredAt,
          startedAt: s.startedAt,
          vehiclePlate: veh?.plate ? String(veh.plate) : null,
        });
      }
      const item: DatEnrollmentDetail["datSessions"][number] = {
        id: Number(s.id),
        source: s.source,
        verification: s.verification,
        teacherId: s.teacherId ?? null,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        distanceMeters: Number(s.distanceMeters ?? 0),
        durationSeconds: Number(s.durationSeconds ?? 0),
        nightSeconds: s.nightSeconds ?? null,
        vehicle: veh?.plate ? { plate: String(veh.plate) } : null,
      };
      const list = sessionsByEnroll.get(eid);
      if (list) list.push(item);
      else sessionsByEnroll.set(eid, [item]);
    }
    // Sắp xếp danh sách phiên trong từng học viên theo startedAt giảm dần
    for (const list of sessionsByEnroll.values()) {
      list.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    }
  }

  // Học viên nào vừa được nhập/cập nhật DAT nổi lên đầu bảng; cùng mốc thì theo khóa mới nhất giảm dần rồi tên
  const sortedRows = [...rows].sort((a, b) => {
    const ta = lastEnteredAtByEnroll[a.id] ?? "";
    const tb = lastEnteredAtByEnroll[b.id] ?? "";
    if (ta !== tb) return tb.localeCompare(ta);
    const ca = cohortByEnroll[a.id]?.orderNum ?? -1;
    const cb = cohortByEnroll[b.id]?.orderNum ?? -1;
    if (ca !== cb) return cb - ca;
    return a.student.user.name.localeCompare(b.student.user.name, "vi");
  });

  const details: DatEnrollmentDetail[] = sortedRows.map((e) => ({
    ...e,
    datSessions: sessionsByEnroll.get(e.id) ?? [],
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tiến độ DAT học viên</h1>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-500">
            <Info className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              Chỉ hiển thị học viên bạn đang phụ trách và đã kích hoạt học phí. Mọi số liệu DAT nhập thêm sẽ tự động
              <strong> cộng dồn</strong> vào tiến độ hiện có của học viên (không ghi đè số cũ).
            </span>
          </p>
        </div>
        <XuatExcelDat cohorts={cohorts} />
      </div>

      <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Nhập dữ liệu DAT</h2>
        <FormTeacherNhapDat
          enrollments={sortedRows.map((e) => {
            const verifiedDurSec = (["syncedVerified", "manualVerified"] as const).reduce(
              (acc, k) => acc + (e.dat.totals[k]?.durationSeconds ?? 0),
              0,
            );
            const verifiedNightSec = (["syncedVerified", "manualVerified"] as const).reduce(
              (acc, k) => acc + (e.dat.totals[k]?.nightSeconds ?? 0),
              0,
            );
            const course = e.registration.course;
            const tx = course.transmission as "AUTO" | "MANUAL";
            const packageLabel = `Hạng ${course.licenseClassCode} - ${gearbox[tx]}`;
            return {
              id: e.id,
              label: `${e.student.user.name} — ${tenGoi(e)} (HV${String(e.id).padStart(4, "0")})`,
              studentName: e.student.user.name,
              studentCode: `HV${String(e.id).padStart(4, "0")}`,
              licenseClassCode: course.licenseClassCode,
              transmission: tx,
              packageLabel,
              km: Number(e.dat.counted.km.toFixed(1)),
              minKm: e.dat.requirement?.minKm ?? null,
              totalMinutes: Math.round(verifiedDurSec / 60),
              minHours: e.dat.requirement?.minHours ?? null,
              nightTotalMinutes: Math.round(verifiedNightSec / 60),
              minNightHours: e.dat.counted.minNightHours ?? (e.dat.requirement?.requiresNight ? 2 : 0),
              requiresNight: e.dat.requirement?.requiresNight ?? false,
              done: e.dat.counted.done,
              sessionCount: sessionsByEnroll.get(e.id)?.length ?? 0,
            };
          })}
        />
      </div>

      <TienDoDatCoTimKiem
        rows={sortedRows}
        details={details}
        studentHrefPrefix="/teacher/students"
        recentHistory={recentHistory}
        cohortByEnroll={cohortByEnroll}
        lastEnteredAtByEnroll={lastEnteredAtByEnroll}
      />
    </div>
  );
}
