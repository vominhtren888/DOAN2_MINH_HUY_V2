import type { Transmission } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase";

export type ActiveCourseOption = {
  id: number;
  code: string;
  name: string;
  licenseClassCode: string;
  transmission: Transmission;
  status: string;
  startDate: string;
  endDate: string | null;
};

export type SmartStudentOption = {
  enrollmentId: number;
  name: string;
  classId: number;
  classCode: string;
  licenseClassCode: string;
  transmission: Transmission;
  assignedTeacherId: number | null;
  assignedTeacherName: string | null;
  saHinhHours: number;
  saHinhMinHours: number;
  datKm: number;
  datMinKm: number;
  datNightHours: number;
  datMinNightHours: number;
};

export async function taiDuLieuXepLichBanTuDong(): Promise<{
  activeCourses: ActiveCourseOption[];
  inactiveCourseCount: number;
  students: SmartStudentOption[];
}> {
  const sb = await supabaseServer();
  const [coursesRes, enrollRes, assignsRes, paidRes] = await Promise.all([
    sb
      .from("lop_hoc")
      .select("id, code, name, licenseClassCode, transmission, status, startDate, endDate")
      .order("startDate", { ascending: false }),
    sb
      .from("ghi_danh")
      .select(
        "id, classId, status, registrationId, ho_so_hoc_vien(nguoi_dung(name)), ho_so_dang_ky(fullName, feeSchedule, khoa_hoc(licenseClassCode, transmission))",
      )
      .eq("status", "STUDYING")
      .not("classId", "is", null)
      .order("id", { ascending: true }),
    sb
      .from("phan_cong_giao_vien")
      .select("enrollmentId, teacherId, ho_so_giao_vien(nguoi_dung(name))")
      .is("endedAt", null),
    sb.from("giao_dich_thanh_toan").select("registrationId, amount").eq("status", "PAID"),
  ]);

  type RawCourse = {
    id: number;
    code: string;
    name: string;
    licenseClassCode: string;
    transmission: string | null;
    status: string;
    startDate: string | null;
    endDate: string | null;
  };
  const allCourses = (coursesRes.data ?? []) as unknown as RawCourse[];
  const activeCourses: ActiveCourseOption[] = allCourses
    .filter((c) => c.status === "OPEN" || c.status === "IN_PROGRESS")
    .map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      licenseClassCode: c.licenseClassCode,
      transmission: (c.transmission === "AUTO" ? "AUTO" : "MANUAL") as Transmission,
      status: c.status,
      startDate: String(c.startDate ?? "").slice(0, 10),
      endDate: c.endDate ? String(c.endDate).slice(0, 10) : null,
    }));
  const inactiveCourseCount = allCourses.length - activeCourses.length;
  const activeCourseById = new Map(activeCourses.map((c) => [c.id, c]));

  type RawPaid = { registrationId: number; amount: number | null };
  const paidByReg = new Map<number, number>();
  for (const p of (paidRes.data ?? []) as unknown as RawPaid[]) {
    paidByReg.set(p.registrationId, (paidByReg.get(p.registrationId) ?? 0) + Number(p.amount ?? 0));
  }

  type RawAssign = {
    enrollmentId: number;
    teacherId: number;
    ho_so_giao_vien:
      | { nguoi_dung: { name: string | null } | { name: string | null }[] | null }
      | { nguoi_dung: { name: string | null } | { name: string | null }[] | null }[]
      | null;
  };
  const assignByEnroll = new Map<number, { id: number; name: string }>();
  for (const a of (assignsRes.data ?? []) as unknown as RawAssign[]) {
    const gv = Array.isArray(a.ho_so_giao_vien) ? a.ho_so_giao_vien[0] : a.ho_so_giao_vien;
    const u = gv ? (Array.isArray(gv.nguoi_dung) ? gv.nguoi_dung[0] : gv.nguoi_dung) : null;
    if (u?.name) assignByEnroll.set(a.enrollmentId, { id: a.teacherId, name: u.name });
  }

  type RawCourseJoin = { licenseClassCode?: string | null; transmission?: string | null };
  type RawRegJoin = {
    feeSchedule?: number[] | null;
    fullName?: string | null;
    phone?: string | null;
    code?: string | null;
    khoa_hoc?: RawCourseJoin | RawCourseJoin[] | null;
  };
  type RawEnroll = {
    id: number;
    classId: number | null;
    registrationId: number;
    ho_so_dang_ky: RawRegJoin | RawRegJoin[] | null;
    ho_so_hoc_vien?: { nguoi_dung?: { name?: string | null } | { name?: string | null }[] | null } | { nguoi_dung?: { name?: string | null } | { name?: string | null }[] | null }[] | null;
  };
  // Chỉ lấy học viên thuộc Khóa đang hoạt động VÀ đã kích hoạt học phí (BR-27)
  const eligibleRaw = ((enrollRes.data ?? []) as unknown as RawEnroll[]).filter(
    (e): e is RawEnroll & { classId: number } => {
      if (e.classId == null || !activeCourseById.has(e.classId)) return false;
      const reg = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
      const fee1 = Number(Array.isArray(reg?.feeSchedule) ? reg.feeSchedule[0] ?? 2000 : 2000);
      const paid = paidByReg.get(e.registrationId) ?? 0;
      return paid >= fee1;
    },
  );

  const eligibleIds = eligibleRaw.map((e) => Number(e.id));
  if (eligibleIds.length === 0) {
    return { activeCourses, inactiveCourseCount, students: [] };
  }

  // Thay 84x N+1 RPC kiem_tra_dieu_kien_enrollment bằng 4 truy vấn gom nhóm song song (1 vòng mạng)
  const [reqRes, datRes, practiceRes, extraRes] = await Promise.all([
    sb.from("dinh_muc_dat").select("licenseClassCode, transmission, minKm, requiresNight"),
    sb
      .from("phien_chay_dat")
      .select("enrollmentId, distanceMeters, nightSeconds")
      .eq("verification", "VERIFIED")
      .in("enrollmentId", eligibleIds),
    sb
      .from("buoi_thuc_hanh")
      .select("scheduleId, startedAt, endedAt, content, lich_thuc_hanh!inner(enrollmentId, content)")
      .eq("attendance", "PRESENT")
      .in("lich_thuc_hanh.enrollmentId" as never, eligibleIds),
    sb
      .from("dang_ky_tap_them")
      .select("enrollmentId, hours, scheduleId")
      .eq("status", "APPROVED")
      .in("enrollmentId", eligibleIds),
  ]);

  const reqByKey = new Map<string, { minKm: number; requiresNight: boolean }>();
  for (const q of reqRes.data ?? []) {
    reqByKey.set(`${q.licenseClassCode}:${q.transmission}`, {
      minKm: Number(q.minKm ?? 810),
      requiresNight: Boolean(q.requiresNight),
    });
  }

  const datMetersByEnroll = new Map<number, number>();
  const datNightSecByEnroll = new Map<number, number>();
  for (const d of datRes.data ?? []) {
    const eid = Number(d.enrollmentId);
    datMetersByEnroll.set(eid, (datMetersByEnroll.get(eid) ?? 0) + Number(d.distanceMeters ?? 0));
    datNightSecByEnroll.set(eid, (datNightSecByEnroll.get(eid) ?? 0) + Number(d.nightSeconds ?? 0));
  }

  type PracticeRow = {
    scheduleId: number | null;
    startedAt: string;
    endedAt: string;
    content: string | null;
    lich_thuc_hanh: { enrollmentId: number; content: string | null } | { enrollmentId: number; content: string | null }[] | null;
  };
  const saHinhHoursByEnroll = new Map<number, number>();
  const presentScheduleIds = new Set<number>();
  const SA_HINH_RE = /sa\s*h[ìi]nh/i;
  for (const ps of (practiceRes.data ?? []) as unknown as PracticeRow[]) {
    const sch = Array.isArray(ps.lich_thuc_hanh) ? ps.lich_thuc_hanh[0] : ps.lich_thuc_hanh;
    if (!sch) continue;
    if (ps.scheduleId != null) presentScheduleIds.add(Number(ps.scheduleId));
    const startMs = new Date(ps.startedAt).getTime();
    const endMs = new Date(ps.endedAt).getTime();
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      const contentA = String(ps.content ?? "");
      const contentB = String(sch.content ?? "");
      if (SA_HINH_RE.test(contentA) || SA_HINH_RE.test(contentB)) {
        const eid = Number(sch.enrollmentId);
        saHinhHoursByEnroll.set(eid, (saHinhHoursByEnroll.get(eid) ?? 0) + (endMs - startMs) / 3_600_000);
      }
    }
  }

  for (const b of extraRes.data ?? []) {
    if (b.scheduleId != null && presentScheduleIds.has(Number(b.scheduleId))) continue;
    const eid = Number(b.enrollmentId);
    saHinhHoursByEnroll.set(eid, (saHinhHoursByEnroll.get(eid) ?? 0) + Number(b.hours ?? 0));
  }

  const students: SmartStudentOption[] = eligibleRaw.map((e) => {
    const cls = activeCourseById.get(e.classId)!;
    const sp = Array.isArray(e.ho_so_hoc_vien) ? e.ho_so_hoc_vien[0] : e.ho_so_hoc_vien;
    const u = sp ? (Array.isArray(sp.nguoi_dung) ? sp.nguoi_dung[0] : sp.nguoi_dung) : null;
    const reg = Array.isArray(e.ho_so_dang_ky) ? e.ho_so_dang_ky[0] : e.ho_so_dang_ky;
    const kh = reg ? (Array.isArray(reg.khoa_hoc) ? reg.khoa_hoc[0] : reg.khoa_hoc) : null;
    const assign = assignByEnroll.get(e.id);
    const clsCode = String(kh?.licenseClassCode ?? cls.licenseClassCode);
    const tx = (kh?.transmission === "AUTO" ? "AUTO" : "MANUAL") as Transmission;
    const defaultMinKm = clsCode === "C1" ? 825 : 810;
    const req = reqByKey.get(`${clsCode}:${tx}`);
    const eid = Number(e.id);
    const datKm = Math.round(((datMetersByEnroll.get(eid) ?? 0) / 1000) * 10) / 10;
    const datNightHours = Math.round(((datNightSecByEnroll.get(eid) ?? 0) / 3600) * 10) / 10;
    const saHinhHours = Math.round((saHinhHoursByEnroll.get(eid) ?? 0) * 10) / 10;

    return {
      enrollmentId: e.id,
      name: u?.name ?? reg?.fullName ?? `HV #${e.id}`,
      classId: cls.id,
      classCode: cls.code,
      licenseClassCode: clsCode,
      transmission: tx,
      assignedTeacherId: assign?.id ?? null,
      assignedTeacherName: assign?.name ?? null,
      saHinhHours,
      saHinhMinHours: 2,
      datKm,
      datMinKm: req?.minKm ?? defaultMinKm,
      datNightHours,
      datMinNightHours: req ? (req.requiresNight ? 2 : 0) : 2,
    };
  });

  return { activeCourses, inactiveCourseCount, students };
}
