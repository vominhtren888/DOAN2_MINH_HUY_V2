"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export type CourseStatus = "UPCOMING" | "OPEN" | "IN_PROGRESS" | "COMPLETED";

export type CourseIntakeOption = {
  id: number;
  licenseClassCode: "B" | "C1";
  startDate: string;
  capacity: number;
  status: string;
};

export type CourseItem = {
  id: number;
  code: string;
  name: string;
  licenseClassCode: "B" | "C1";
  transmission: "AUTO" | "MANUAL";
  maxSlots: number;
  intakeId?: number | null;
  regOpenDate: string;
  regCloseDate: string;
  startDate: string;
  endDate: string;
  status: CourseStatus;
  teacherId?: number | null;
  teacherName?: string | null;
};

export type CourseStudentItem = {
  enrollmentId: number;
  registrationId: number;
  registrationCode: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  licenseClassCode: string;
  transmission: string;
  classId: number | null;
  status: "STUDYING" | "SUSPENDED" | "EXAMINING" | "COMPLETED" | "LICENSED" | "DROPPED";
  paidAmount: number;
  teacherId: number | null;
  teacherName: string | null;
  eligibility: {
    allMet: boolean;
    theoryDone: number;
    theoryTotal: number;
    theoryOk: boolean;
    datKm: number;
    datMinKm: number;
    datKmOk: boolean;
    nightHours: number;
    nightOk: boolean;
    saHinhHours: number;
    saHinhOk: boolean;
    tuitionOk: boolean;
  };
};

export type CourseTheorySession = {
  id: number;
  classId: number;
  teacherId: number;
  teacherName: string;
  startsAt: string;
  endsAt: string;
  room: string | null;
  meetingUrl: string | null;
  content: string | null;
  status: string;
};

export type CourseTeacherOption = {
  id: number;
  name: string;
  email: string;
  isActive: boolean;
  note?: string | null;
  licenseClassCode?: "B" | "C1" | null;
  transmission?: "AUTO" | "MANUAL" | null;
};

export type RetakeCandidateItem = {
  enrollmentId: number;
  studentName: string;
  studentEmail: string;
  originalClassId: number | null;
  originalClassCode: string;
  licenseClassCode: "B" | "C1";
  transmission: "AUTO" | "MANUAL";
  retakeKind: "GRADUATION" | "LICENSING";
  retakeReason?: "FAILED" | "INELIGIBLE";
  retakePartsLabel: string | null;
  retakeClassId: number | null;
  retakeClassCode: string | null;
};

const STATUS_META: Record<CourseStatus, { label: string; badge: string }> = {
  UPCOMING: { label: "Sắp mở", badge: "bg-slate-200 text-slate-700" },
  OPEN: { label: "Đang tuyển sinh", badge: "bg-emerald-100 text-emerald-800" },
  IN_PROGRESS: { label: "Đã chốt sổ / Đang đào tạo", badge: "bg-sky-100 text-sky-800" },
  COMPLETED: { label: "Đã kết thúc", badge: "bg-purple-100 text-purple-800" },
};

const CLASS_COMBO_LABEL = (cls: string, tx: string) => {
  if (cls === "C1") return "Hạng C1 (Số sàn)";
  return tx === "AUTO" ? "Hạng B (Tự động)" : "Hạng B (Số sàn)";
};

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

const addMonthsIso = (iso: string, months: number) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  return dt.toISOString().slice(0, 10);
};

const defaultMonthDates = (year: number, month: number) => {
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  const regOpenDate = `${ym}-01`;
  const regCloseDate = `${ym}-15`;
  const startDate = `${ym}-16`;
  const endDate = addMonthsIso(startDate, 3);
  return { regOpenDate, regCloseDate, startDate, endDate };
};

export function QuanLyKhoaHocClient({
  courses,
  intakes = [],
  students,
  teachers = [],
  retakeCandidates = [],
}: {
  courses: CourseItem[];
  intakes?: CourseIntakeOption[];
  students: CourseStudentItem[];
  teachers?: CourseTeacherOption[];
  theorySessions?: CourseTheorySession[];
  retakeCandidates?: RetakeCandidateItem[];
}) {
  const router = useRouter();

  const [bannerMsg, setBannerMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Form Tạo / Sửa khóa học
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const initDates = defaultMonthDates(2027, 1);
  const [fCode, setFCode] = useState("");
  const [fName, setFName] = useState("");
  const [fCombo, setFCombo] = useState<"B-AUTO" | "B-MANUAL" | "C1-MANUAL">("B-AUTO");
  const [fTeacherId, setFTeacherId] = useState("");
  const [fIntakeId, setFIntakeId] = useState<string>("AUTO");
  const [fMaxSlots, setFMaxSlots] = useState(9);
  const [fRegOpen, setFRegOpen] = useState(initDates.regOpenDate);
  const [fRegClose, setFRegClose] = useState(initDates.regCloseDate);
  const [fStart, setFStart] = useState(initDates.startDate);
  const [fEnd, setFEnd] = useState(initDates.endDate);
  const [fStatus, setFStatus] = useState<CourseStatus>("OPEN");
  const [formPending, setFormPending] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [selectedRetakeIds, setSelectedRetakeIds] = useState<number[]>([]);

  // Modal thêm học viên thi lại vào khóa đã tồn tại
  const [retakeTargetCourse, setRetakeTargetCourse] = useState<CourseItem | null>(null);
  const [modalRetakeIds, setModalRetakeIds] = useState<number[]>([]);
  const [retakeModalPending, setRetakeModalPending] = useState(false);

  // Modal Chốt khóa & Phân công giáo viên bằng Excel (gộp quy trình 01→15 tuyển sinh, 16 chốt khóa)
  const [assignCourse, setAssignCourse] = useState<CourseItem | null>(null);
  const [assignFile, setAssignFile] = useState<File | null>(null);
  const [assignFinalize, setAssignFinalize] = useState(true);
  const [assignBusy, setAssignBusy] = useState(false);
  const [assignErr, setAssignErr] = useState("");
  const [assignRes, setAssignRes] = useState<{
    assigned: number;
    skipped: { row: number; student: string; reason: string }[];
    errors: { row: number; student: string; reason: string }[];
    finalized: boolean;
    message?: string;
    provisionedAccounts?: {
      created: { enrollmentId: number; name: string; email: string }[];
      activated: { enrollmentId: number; name: string; email: string }[];
      alreadyActive: number;
      errors: { enrollmentId: number; name: string; email: string; reason: string }[];
      defaultPassword: string;
    } | null;
  } | null>(null);

  // Tìm kiếm danh sách khóa học
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [actionPending, setActionPending] = useState(false);

  const retakeCountByClass = useMemo(() => {
    const map = new Map<number, RetakeCandidateItem[]>();
    for (const rc of retakeCandidates) {
      if (!rc.retakeClassId) continue;
      const list = map.get(rc.retakeClassId) ?? [];
      list.push(rc);
      map.set(rc.retakeClassId, list);
    }
    return map;
  }, [retakeCandidates]);

  const matchingRetakeForCreate = useMemo(() => {
    const [lic, tx] = fCombo.split("-") as ["B" | "C1", "AUTO" | "MANUAL"];
    return retakeCandidates.filter(
      (rc) => rc.licenseClassCode === lic && rc.transmission === tx && !rc.retakeClassId,
    );
  }, [retakeCandidates, fCombo]);

  const activeTeachers = useMemo(() => teachers.filter((t) => t.isActive), [teachers]);

  const matchingRetakeForModal = useMemo(() => {
    if (!retakeTargetCourse) return [];
    return retakeCandidates.filter(
      (rc) =>
        rc.licenseClassCode === retakeTargetCourse.licenseClassCode &&
        rc.transmission === retakeTargetCourse.transmission &&
        rc.originalClassId !== retakeTargetCourse.id &&
        rc.retakeClassId !== retakeTargetCourse.id,
    );
  }, [retakeCandidates, retakeTargetCourse]);

  const toggleId = (list: number[], id: number) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const studentsByClass = useMemo(() => {
    const map = new Map<number, CourseStudentItem[]>();
    for (const s of students) {
      if (s.classId == null) continue;
      const list = map.get(s.classId) ?? [];
      list.push(s);
      map.set(s.classId, list);
    }
    return map;
  }, [students]);

  const intakeGroups = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; capacity: number; usedSlots: number; courses: CourseItem[] }
    >();
    for (const i of intakes) {
      const ym = i.startDate.slice(0, 7);
      const [y, m] = ym.split("-");
      const cur = map.get(ym) ?? {
        key: ym,
        label: `Đợt tuyển sinh tháng ${Number(m)} năm ${y}`,
        capacity: 0,
        usedSlots: 0,
        courses: [],
      };
      cur.capacity += i.capacity;
      map.set(ym, cur);
    }
    for (const c of courses) {
      const ym = c.startDate.slice(0, 7);
      const [y, m] = ym.split("-");
      const cur = map.get(ym) ?? {
        key: ym,
        label: `Đợt tuyển sinh tháng ${Number(m)} năm ${y}`,
        capacity: 30,
        usedSlots: 0,
        courses: [],
      };
      cur.usedSlots += c.maxSlots;
      cur.courses.push(c);
      map.set(ym, cur);
    }
    for (const g of map.values()) {
      if (g.capacity < 30) g.capacity = 30;
    }
    return [...map.values()].sort((a, b) => b.key.localeCompare(a.key));
  }, [intakes, courses]);

  const matchingIntakesForForm = useMemo(() => {
    const [lic] = fCombo.split("-") as ["B" | "C1", "AUTO" | "MANUAL"];
    return intakes.filter((i) => i.licenseClassCode === lic);
  }, [intakes, fCombo]);

  const selectedMonthStats = useMemo(() => {
    const ym = fStart.slice(0, 7);
    const group = intakeGroups.find((g) => g.key === ym);
    const existingUsed = (group?.courses ?? [])
      .filter((c) => c.id !== editingId)
      .reduce((s, c) => s + c.maxSlots, 0);
    const cap = Math.max(30, group?.capacity ?? 30);
    return { ym, used: existingUsed, cap, remaining: Math.max(0, cap - existingUsed) };
  }, [intakeGroups, fStart, editingId]);

  const visibleCourses = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((c) => {
      const combo = CLASS_COMBO_LABEL(c.licenseClassCode, c.transmission).toLowerCase();
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        combo.includes(q)
      );
    });
  }, [courses, deferredSearch]);

  const openCreateForm = () => {
    setEditingId(null);
    const now = new Date();
    const yr = now.getFullYear();
    const mo = now.getMonth() + 1;
    const d = defaultMonthDates(yr, mo);
    setFCode(`K${String(yr).slice(-2)}${String(mo).padStart(2, "0")}-B-AUTO`);
    setFName(`Khóa ${String(mo).padStart(2, "0")}/${yr} - Hạng B Tự động`);
    setFCombo("B-AUTO");
    const firstActive = teachers.find((t) => t.isActive);
    setFTeacherId(firstActive ? String(firstActive.id) : "");
    setFIntakeId("AUTO");
    setFMaxSlots(9);
    setFRegOpen(d.regOpenDate);
    setFRegClose(d.regCloseDate);
    setFStart(d.startDate);
    setFEnd(d.endDate);
    setFStatus("OPEN");
    setSelectedRetakeIds([]);
    setFormErr("");
    setShowForm(true);
  };

  const openEditForm = (c: CourseItem) => {
    setEditingId(c.id);
    setFCode(c.code);
    setFName(c.name);
    setFCombo(c.licenseClassCode === "C1" ? "C1-MANUAL" : c.transmission === "AUTO" ? "B-AUTO" : "B-MANUAL");
    setFTeacherId(c.teacherId ? String(c.teacherId) : "");
    setFIntakeId(c.intakeId ? String(c.intakeId) : "AUTO");
    setFMaxSlots(c.maxSlots);
    setFRegOpen(c.regOpenDate.slice(0, 10));
    setFRegClose(c.regCloseDate.slice(0, 10));
    setFStart(c.startDate.slice(0, 10));
    setFEnd(c.endDate.slice(0, 10));
    setFStatus(c.status);
    setFormErr("");
    setShowForm(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormPending(true);
    setFormErr("");
    const [licenseClassCode, transmission] = fCombo.split("-") as ["B" | "C1", "AUTO" | "MANUAL"];
    try {
      const res = await fetch("/api/admin/courses", {
        method: editingId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          code: fCode.trim().toUpperCase(),
          name: fName.trim(),
          licenseClassCode,
          transmission,
          ...(fTeacherId ? { teacherId: Number(fTeacherId) } : {}),
          ...(editingId
            ? fIntakeId !== "AUTO"
              ? { intakeId: Number(fIntakeId) }
              : {}
            : { intakeId: fIntakeId }),
          maxSlots: Number(fMaxSlots),
          regOpenDate: fRegOpen,
          regCloseDate: fRegClose,
          startDate: fStart,
          endDate: fEnd,
          status: fStatus,
          ...(!editingId && selectedRetakeIds.length > 0 ? { retakeEnrollmentIds: selectedRetakeIds } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormErr(data.message ?? "Không lưu được khóa học.");
      } else {
        setShowForm(false);
        const rr = data.retakeResult as
          | { assignedCount?: number; scheduledCount?: number; skipped?: { reason?: string }[]; error?: string }
          | null
          | undefined;
        const skippedReasons = Array.isArray(rr?.skipped)
          ? rr.skipped.map((s) => s.reason).filter(Boolean)
          : [];
        const retakeSuffix =
          rr && (rr.assignedCount ?? 0) > 0
            ? ` Đã thêm ${rr.assignedCount} học viên thi lại (chỉ thi chung, không học lại).`
            : "";
        const errSuffix = [
          ...(rr?.error ? [rr.error] : []),
          ...skippedReasons,
        ].join("; ");
        setBannerMsg({
          type: errSuffix && (!rr || (rr.assignedCount ?? 0) === 0) ? "err" : "ok",
          text: editingId
            ? `Đã cập nhật khóa ${data.code}.`
            : `Đã tạo mới khóa ${data.code} (01→15 tuyển sinh, 16 chốt khóa & phân công GV bằng Excel).${retakeSuffix}${errSuffix ? ` Lưu ý: ${errSuffix}` : ""}`,
        });
        if (!editingId && data?.id) {
          setAssignCourse({
            id: Number(data.id),
            code: String(data.code),
            name: String(data.name),
            licenseClassCode: data.licenseClassCode === "C1" ? "C1" : "B",
            transmission: data.transmission === "AUTO" ? "AUTO" : "MANUAL",
            maxSlots: Number(data.maxSlots ?? fMaxSlots),
            intakeId: data.intakeId ? Number(data.intakeId) : null,
            regOpenDate: String(data.regOpenDate ?? fRegOpen).slice(0, 10),
            regCloseDate: String(data.regCloseDate ?? fRegClose).slice(0, 10),
            startDate: String(data.startDate ?? fStart).slice(0, 10),
            endDate: String(data.endDate ?? fEnd).slice(0, 10),
            status: (data.status ?? fStatus) as CourseStatus,
            teacherId: data.teacherId ? Number(data.teacherId) : null,
            teacherName: teachers.find((t) => t.id === Number(data.teacherId))?.name ?? null,
          });
          setAssignFile(null);
          setAssignFinalize(true);
          setAssignErr("");
          setAssignRes(null);
        }
        setSelectedRetakeIds([]);
        router.refresh();
      }
    } catch {
      setFormErr("Không kết nối được máy chủ.");
    } finally {
      setFormPending(false);
    }
  };

  const handleDeleteCourse = async (course: CourseItem) => {
    if (!window.confirm(`Xóa khóa ${course.code}? Chỉ xóa được khi khóa chưa có học viên.`)) return;
    setActionPending(true);
    setBannerMsg(null);
    try {
      const res = await fetch(`/api/admin/courses?id=${course.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setBannerMsg({ type: "err", text: data.message ?? "Không thể xóa khóa học." });
      } else {
        setBannerMsg({ type: "ok", text: `Đã xóa khóa ${course.code}.` });
        router.refresh();
      }
    } finally {
      setActionPending(false);
    }
  };

  const handleAssignRetakeToCourse = async () => {
    if (!retakeTargetCourse || modalRetakeIds.length === 0) return;
    setRetakeModalPending(true);
    setBannerMsg(null);
    try {
      const res = await fetch("/api/admin/courses/add-retake-students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          classId: retakeTargetCourse.id,
          enrollmentIds: modalRetakeIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerMsg({ type: "err", text: data.message ?? "Không thêm được học viên thi lại." });
      } else {
        const skippedReasons = Array.isArray(data?.skipped)
          ? (data.skipped as { reason?: string }[]).map((s) => s.reason).filter(Boolean)
          : [];
        const errSuffix = skippedReasons.length > 0 ? ` · Bị từ chối: ${skippedReasons.join("; ")}` : "";
        setBannerMsg({
          type: (data.assignedCount ?? 0) === 0 && skippedReasons.length > 0 ? "err" : "ok",
          text: `Đã thêm ${data.assignedCount ?? 0} học viên thi lại vào khóa ${retakeTargetCourse.code} (chỉ thi chung, không học lại)${
            (data.scheduledCount ?? 0) > 0 ? ` — tự xếp ${data.scheduledCount} lượt vào kỳ thi đã mở.` : " — sẽ tự xếp khi tạo kỳ thi cho khóa."
          }${errSuffix}`,
        });
        setRetakeTargetCourse(null);
        setModalRetakeIds([]);
        router.refresh();
      }
    } catch {
      setBannerMsg({ type: "err", text: "Không kết nối được máy chủ." });
    } finally {
      setRetakeModalPending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Khóa học &amp; Phân công giáo viên</h1>
          <p className="mt-1 text-sm text-slate-600">
            01→15 tuyển sinh · Ngày 16 chốt khóa &amp; phân công học viên cho giáo viên phụ trách bằng file Excel.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="cursor-pointer rounded-lg bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-800"
        >
          + Tạo khóa học mới
        </button>
      </div>

      {bannerMsg ? (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            bannerMsg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {bannerMsg.text}
        </div>
      ) : null}

      {/* Form Tạo / Cập nhật khóa học */}
      {showForm ? (
        <form onSubmit={handleSaveCourse} className="rounded-xl border border-sky-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              {editingId ? "Cập nhật thông tin khóa học" : "Tạo khóa học mới (khớp mã trường)"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-sm font-semibold text-slate-500 hover:text-slate-800"
            >
              ✕ Đóng
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-sm font-semibold">
              Mã khóa (khớp trường) *
              <input
                required
                value={fCode}
                onChange={(e) => setFCode(e.target.value.toUpperCase())}
                placeholder="VD: K237-B-AUTO"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
              />
            </label>
            <label className="block text-sm font-semibold sm:col-span-2">
              Tên khóa học *
              <input
                required
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                placeholder="VD: Khóa 01/2027 - Hạng B Tự động"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-semibold">
              Hạng bằng &amp; Hộp số *
              <select
                value={fCombo}
                onChange={(e) => {
                  const next = e.target.value as "B-AUTO" | "B-MANUAL" | "C1-MANUAL";
                  setFCombo(next);
                  setSelectedRetakeIds([]);
                  setFIntakeId("AUTO");
                  if (!fTeacherId) {
                    const firstActive = teachers.find((t) => t.isActive);
                    setFTeacherId(firstActive ? String(firstActive.id) : "");
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="B-AUTO">Hạng B — Số tự động</option>
                <option value="B-MANUAL">Hạng B — Số sàn</option>
                <option value="C1-MANUAL">Hạng C1 — Số sàn</option>
              </select>
            </label>

            <label className="block text-sm font-semibold sm:col-span-2">
              Giáo viên phụ trách (dạy được B số sàn, B tự động &amp; C1) *
              <select
                required={!editingId}
                value={fTeacherId}
                onChange={(e) => setFTeacherId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              >
                <option value="">-- Chọn giáo viên phụ trách --</option>
                {activeTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold">
              Mốc 1: Mở đăng ký *
              <input
                type="date"
                required
                value={fRegOpen}
                onChange={(e) => {
                  const v = e.target.value;
                  setFRegOpen(v);
                  if (v.length === 10) {
                    const ym = v.slice(0, 7);
                    setFRegClose(`${ym}-15`);
                    setFStart(`${ym}-16`);
                    setFEnd(addMonthsIso(`${ym}-16`, 3));
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-semibold">
              Mốc 2: Chốt hồ sơ (ngày 15) *
              <input
                type="date"
                required
                value={fRegClose}
                onChange={(e) => setFRegClose(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-semibold">
              Mốc 3: Khai giảng *
              <input
                type="date"
                required
                value={fStart}
                onChange={(e) => {
                  const v = e.target.value;
                  setFStart(v);
                  if (v.length === 10) setFEnd(addMonthsIso(v, 3));
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-semibold">
              Mốc 4: Kết thúc (+3 tháng) *
              <input
                type="date"
                required
                value={fEnd}
                onChange={(e) => setFEnd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-sm font-semibold">
              Chỉ tiêu khóa (dưới 10 HV) *
              <input
                type="number"
                required
                min={1}
                max={editingId ? 500 : 10}
                value={fMaxSlots}
                onChange={(e) => setFMaxSlots(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <span className="mt-1 block text-[11px] font-normal text-slate-500">
                Chuẩn: ≤ 10 HV/khóa · Đợt {selectedMonthStats.ym.slice(5, 7)}/{selectedMonthStats.ym.slice(0, 4)} còn{" "}
                <strong>{selectedMonthStats.remaining}/{selectedMonthStats.cap}</strong> slot.
              </span>
            </label>
            <label className="block text-sm font-semibold sm:col-span-2">
              Đợt tuyển sinh (~30 HV/đợt) *
              <select
                value={fIntakeId}
                onChange={(e) => setFIntakeId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              >
                <option value="AUTO">
                  Tự động gắn / tạo Đợt tuyển sinh tháng {Number(fStart.slice(5, 7))} năm {fStart.slice(0, 4)}
                </option>
                {matchingIntakesForForm.map((i) => (
                  <option key={i.id} value={String(i.id)}>
                    Đợt tuyển sinh tháng {Number(i.startDate.slice(5, 7))} năm {i.startDate.slice(0, 4)} — Hạng {i.licenseClassCode} (KG {fmtDate(i.startDate)} · {i.capacity} HV)
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Trạng thái khóa *
              <select
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value as CourseStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="UPCOMING">Sắp mở</option>
                <option value="OPEN">Đang tuyển sinh</option>
                <option value="IN_PROGRESS">Đã chốt sổ / Đang đào tạo</option>
                <option value="COMPLETED">Đã kết thúc</option>
              </select>
            </label>
          </div>

          {!editingId && matchingRetakeForCreate.length > 0 ? (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/70 p-4">
              <p className="text-xs font-extrabold text-amber-950">
                Thêm học viên trượt chờ thi lại vào khóa mới này ({matchingRetakeForCreate.length} học viên đúng hạng &amp; hộp số)
              </p>
              <p className="mt-0.5 text-xs text-amber-900">
                Các học viên được chọn sẽ <strong>chỉ thi chung với khóa này (không cần học lại)</strong>. Khi tạo kỳ thi cho khóa, hệ thống sẽ tự xếp họ vào danh sách dự thi &amp; gửi thông báo.
              </p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {matchingRetakeForCreate.map((rc) => {
                  const checked = selectedRetakeIds.includes(rc.enrollmentId);
                  return (
                    <label
                      key={rc.enrollmentId}
                      className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                        checked ? "border-amber-600 bg-white font-bold text-amber-950" : "border-amber-200 bg-white/70 text-slate-800"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setSelectedRetakeIds((prev) => toggleId(prev, rc.enrollmentId))}
                        className="mt-0.5"
                      />
                      <span>
                        {rc.studentName} ({rc.originalClassCode || `Hạng ${rc.licenseClassCode}`}) —{" "}
                        {rc.retakeReason === "INELIGIBLE"
                          ? "Dời thi (chưa đủ 4 ĐK — cần hoàn thành 100%)"
                          : rc.retakeKind === "GRADUATION"
                            ? `Thi lại Tốt nghiệp${rc.retakePartsLabel ? ` (${rc.retakePartsLabel})` : ""}`
                            : "Thi lại Sát hạch"}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          {formErr ? <p className="mt-3 text-sm font-semibold text-rose-700">{formErr}</p> : null}

          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={formPending}
              className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-800 disabled:opacity-50"
            >
              {formPending ? "Đang lưu..." : editingId ? "Lưu thay đổi" : "Tạo khóa học"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
          </div>
        </form>
      ) : null}

      {/* Tổng quan Đợt tuyển sinh (~30 HV / đợt -> nhiều khóa <= 10 HV / khóa) */}
      {intakeGroups.length > 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-700">
                Tổng quan Đợt tuyển sinh (~30 HV/đợt · ≤10 HV/khóa)
              </h2>
              <p className="text-xs text-slate-500">
                Mỗi đợt tuyển sinh gồm nhiều khóa học; mỗi khóa tương ứng 1 hạng bằng lái và 1 giáo viên phụ trách.
              </p>
            </div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {intakeGroups.slice(0, 8).map((g) => {
              const over = g.usedSlots > g.capacity;
              const pct = Math.min(100, Math.round((g.usedSlots / Math.max(1, g.capacity)) * 100));
              return (
                <div
                  key={g.key}
                  className={`rounded-lg border p-3 text-xs ${
                    over ? "border-amber-300 bg-amber-50/60" : "border-slate-200 bg-slate-50/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="text-slate-900">{g.label}</span>
                    <span className="shrink-0 text-emerald-700">
                      {g.courses.length} khóa · {g.usedSlots} slot
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div className={`h-full ${over ? "bg-amber-500" : "bg-sky-600"}`} style={{ width: `${pct}%` }} />
                  </div>
                  {g.courses.length > 0 ? (
                    <ul className="mt-2 space-y-0.5 text-[11px] text-slate-600">
                      {g.courses.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-sky-800">{c.code}</span>
                          <span className="shrink-0">
                            {c.maxSlots} slot{c.teacherName ? ` · ${c.teacherName}` : " · Chưa gán GV"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-[11px] italic text-slate-400">Chưa có khóa học nào trong đợt</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Danh sách khóa hiện tại & Tìm kiếm */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Danh sách khóa hiện tại ({visibleCourses.length})
            </h2>
            <p className="text-xs text-slate-500">
              Quản lý mã khóa, mốc thời gian, chỉ tiêu tuyển sinh và trạng thái từng khóa học.
            </p>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã khóa, tên khóa, hạng bằng..."
            aria-label="Tìm kiếm khóa học"
            className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <th className="p-2.5">Mã &amp; Tên khóa</th>
                <th className="p-2.5">Hạng bằng</th>
                <th className="p-2.5">GV phụ trách</th>
                <th className="p-2.5">Đợt ĐK (01→15)</th>
                <th className="p-2.5">Đào tạo (3 tháng)</th>
                <th className="p-2.5">Chỉ tiêu</th>
                <th className="p-2.5">Trạng thái tiến độ</th>
                <th className="p-2.5">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {visibleCourses.map((c) => {
                const list = studentsByClass.get(c.id) ?? [];
                const cnt = list.filter((s) => s.status !== "DROPPED").length;
                const retakeHere = retakeCountByClass.get(c.id) ?? [];
                const waitingMatchCount = retakeCandidates.filter(
                  (rc) =>
                    rc.licenseClassCode === c.licenseClassCode &&
                    rc.transmission === c.transmission &&
                    rc.originalClassId !== c.id &&
                    rc.retakeClassId !== c.id,
                ).length;
                const full = cnt >= c.maxSlots;
                const pct = Math.min(100, Math.round((cnt / Math.max(1, c.maxSlots)) * 100));
                return (
                  <tr key={c.id} className="border-b border-slate-100 align-middle transition hover:bg-slate-50">
                    <td className="p-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-sky-800">{c.code}</span>
                        {retakeHere.length > 0 ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            +{retakeHere.length} thi lại ghép
                          </span>
                        ) : null}
                      </div>
                      <div className="text-xs text-slate-600">{c.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Đợt tuyển sinh tháng {Number(c.startDate.slice(5, 7))} năm {c.startDate.slice(0, 4)}
                        {c.maxSlots > 10 ? " · Khóa cũ (>10 slot)" : ""}
                      </div>
                    </td>
                    <td className="p-2.5 text-xs font-semibold text-slate-700">
                      {CLASS_COMBO_LABEL(c.licenseClassCode, c.transmission)}
                    </td>
                    <td className="p-2.5 text-xs text-slate-700">
                      {c.teacherName ? (
                        <span className="font-semibold text-slate-800">{c.teacherName}</span>
                      ) : (
                        <span className="text-slate-400">Chưa gán</span>
                      )}
                    </td>
                    <td className="p-2.5 text-xs text-slate-700">
                      {fmtDate(c.regOpenDate)} → {fmtDate(c.regCloseDate)}
                    </td>
                    <td className="p-2.5 text-xs text-slate-700">
                      {fmtDate(c.startDate)} → {fmtDate(c.endDate)}
                    </td>
                    <td className="p-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span className={full ? "text-rose-700" : "text-slate-900"}>
                          {cnt} / {c.maxSlots}
                        </span>
                        {full ? (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">Đủ slot</span>
                        ) : null}
                      </div>
                      <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full ${full ? "bg-rose-500" : "bg-emerald-500"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="p-2.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_META[c.status].badge}`}
                      >
                        {STATUS_META[c.status].label}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(c)}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Sửa
                        </button>
                        {c.status !== "COMPLETED" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAssignCourse(c);
                              setAssignFile(null);
                              setAssignFinalize(c.status === "OPEN" || c.status === "UPCOMING");
                              setAssignErr("");
                              setAssignRes(null);
                            }}
                            className="cursor-pointer rounded border border-sky-400 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800 hover:bg-sky-100"
                          >
                            {c.status === "OPEN" || c.status === "UPCOMING"
                              ? "Chốt & PC Excel"
                              : "Phân công Excel"}
                            {(() => {
                              const un = list.filter((s) => s.status !== "DROPPED" && !s.teacherId).length;
                              return un > 0 ? ` (${un} chưa PC)` : "";
                            })()}
                          </button>
                        ) : null}
                        {waitingMatchCount > 0 && c.status !== "COMPLETED" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRetakeTargetCourse(c);
                              setModalRetakeIds([]);
                            }}
                            className="rounded border border-amber-400 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
                          >
                            + HV thi lại ({waitingMatchCount})
                          </button>
                        ) : null}
                        {cnt === 0 && retakeHere.length === 0 ? (
                          <button
                            type="button"
                            disabled={actionPending}
                            onClick={() => handleDeleteCourse(c)}
                            className="rounded border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Xóa
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visibleCourses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-500">
                    Không tìm thấy khóa học nào phù hợp.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {/* Panel ghép thêm học viên thi lại vào khóa đã tạo */}
      {retakeTargetCourse ? (
        <section className="rounded-xl border-2 border-amber-500 bg-amber-50/70 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-amber-200 pb-2">
            <h2 className="text-base font-extrabold text-amber-950">
              Thêm học viên thi lại vào khóa {retakeTargetCourse.code} — {CLASS_COMBO_LABEL(retakeTargetCourse.licenseClassCode, retakeTargetCourse.transmission)}
            </h2>
            <button
              type="button"
              onClick={() => {
                setRetakeTargetCourse(null);
                setModalRetakeIds([]);
              }}
              className="text-xs font-bold text-slate-600 hover:text-slate-900"
            >
              ✕ Đóng
            </button>
          </div>
          <p className="mt-2 text-xs text-amber-900">
            Học viên được thêm sẽ <strong>chỉ thi chung kỳ thi với khóa {retakeTargetCourse.code} (không cần học lại)</strong>. Nếu khóa này đã mở kỳ thi phù hợp, hệ thống tự xếp ngay vào danh sách dự thi; nếu chưa, sẽ tự xếp khi Admin tạo kỳ thi cho khóa.
          </p>
          {matchingRetakeForModal.length > 0 ? (
            <>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {matchingRetakeForModal.map((rc) => {
                  const checked = modalRetakeIds.includes(rc.enrollmentId);
                  return (
                    <label
                      key={rc.enrollmentId}
                      className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                        checked ? "border-amber-600 bg-white font-bold text-amber-950" : "border-amber-200 bg-white/80 text-slate-800"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setModalRetakeIds((prev) => toggleId(prev, rc.enrollmentId))}
                        className="mt-0.5"
                      />
                      <span>
                        {rc.studentName} ({rc.originalClassCode || `Hạng ${rc.licenseClassCode}`}) —{" "}
                        {rc.retakeReason === "INELIGIBLE"
                          ? "Dời thi (chưa đủ 4 ĐK — cần hoàn thành 100%)"
                          : rc.retakeKind === "GRADUATION"
                            ? `Thi lại Tốt nghiệp${rc.retakePartsLabel ? ` (${rc.retakePartsLabel})` : ""}`
                            : "Thi lại Sát hạch"}
                        {rc.retakeClassCode ? ` · Đang ghép khóa ${rc.retakeClassCode}` : " · Chưa ghép khóa"}
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={retakeModalPending || modalRetakeIds.length === 0}
                  onClick={handleAssignRetakeToCourse}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {retakeModalPending ? "Đang thêm..." : `Xác nhận ghép ${modalRetakeIds.length} học viên`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRetakeTargetCourse(null);
                    setModalRetakeIds([]);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Hủy
                </button>
              </div>
            </>
          ) : (
            <p className="mt-3 text-xs text-slate-600">Không có học viên chờ thi lại phù hợp hạng &amp; hộp số này.</p>
          )}
        </section>
      ) : null}

      {/* Modal gộp: Chốt khóa (ngày 16) & Phân công học viên cho giáo viên bằng Excel */}
      {assignCourse ? (() => {
        const courseEnrs = (studentsByClass.get(assignCourse.id) ?? []).filter((s) => s.status !== "DROPPED");
        const unassignedCnt = courseEnrs.filter((s) => !s.teacherId).length;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Chốt khóa và phân công giáo viên ${assignCourse.code}`}
            onClick={() => setAssignCourse(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Chốt khóa &amp; Phân công GV — <span className="font-mono text-sky-800">{assignCourse.code}</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {assignCourse.name} · Đợt tuyển sinh tháng {Number(assignCourse.startDate.slice(5, 7))} năm{" "}
                    {assignCourse.startDate.slice(0, 4)} · {CLASS_COMBO_LABEL(assignCourse.licenseClassCode, assignCourse.transmission)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAssignCourse(null)}
                  className="cursor-pointer rounded-lg px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>

              <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-slate-800">
                <p>
                  <strong>Quy trình chuẩn:</strong> Tuyển sinh{" "}
                  <strong>{fmtDate(assignCourse.regOpenDate)} → {fmtDate(assignCourse.regCloseDate)}</strong> → Ngày{" "}
                  <strong>{fmtDate(assignCourse.startDate)}</strong> chốt khóa, phân công học viên cho giáo viên phụ trách{" "}
                  <strong>{assignCourse.teacherName || "chưa gán"}</strong> bằng file Excel và chuyển sang{" "}
                  <strong>Đang đào tạo</strong>.
                </p>
                <p className="mt-1">
                  Hiện có <strong>{courseEnrs.length}/{assignCourse.maxSlots} HV</strong> ({unassignedCnt} học viên chưa phân công).
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <a
                  href={`/api/admin/assignments/template?classId=${assignCourse.id}`}
                  download
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-600 bg-white px-3.5 py-2 text-xs font-bold text-sky-700 hover:bg-sky-50"
                >
                  Bước 1: Tải file mẫu Excel (điền sẵn HV &amp; GV)
                </a>
                {assignCourse.teacherId ? (
                  <button
                    type="button"
                    disabled={assignBusy}
                    onClick={async () => {
                      setAssignBusy(true);
                      setAssignErr("");
                      setAssignRes(null);
                      try {
                        const res = await fetch("/api/admin/assignments/assign-course-teacher", {
                          method: "POST",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ classId: assignCourse.id, finalizeCourse: assignFinalize }),
                        });
                        const data = await res.json().catch(() => null);
                        if (!res.ok) {
                          setAssignErr(data?.message ?? "Không thể gán nhanh & chốt khóa.");
                        } else {
                          setAssignRes({
                            assigned: Number(data?.assignedCount ?? 0),
                            skipped: [],
                            errors: [],
                            finalized: Boolean(data?.finalized),
                            message: data?.message,
                            provisionedAccounts: data?.provisionedAccounts ?? null,
                          });
                          router.refresh();
                        }
                      } catch {
                        setAssignErr("Lỗi kết nối máy chủ.");
                      } finally {
                        setAssignBusy(false);
                      }
                    }}
                    className="cursor-pointer rounded-lg border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    {assignBusy
                      ? "Đang xử lý..."
                      : `Hoặc gán nhanh cho ${assignCourse.teacherName ?? "GV khóa"}${assignFinalize ? " & Chốt khóa" : ""}`}
                  </button>
                ) : null}
              </div>

              <form
                className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!assignFile) {
                    setAssignErr("Vui lòng chọn file Excel (.xlsx hoặc .csv) trước khi nhập.");
                    return;
                  }
                  setAssignBusy(true);
                  setAssignErr("");
                  setAssignRes(null);
                  try {
                    const fd = new FormData();
                    fd.append("file", assignFile);
                    fd.append("classId", String(assignCourse.id));
                    fd.append("finalizeCourse", assignFinalize ? "true" : "false");
                    const res = await fetch("/api/admin/assignments/import", { method: "POST", body: fd });
                    const data = await res.json().catch(() => null);
                    if (!res.ok) {
                      setAssignErr(data?.message ?? "Nhập file Excel thất bại.");
                    } else {
                      setAssignRes({
                        assigned: Array.isArray(data?.assigned) ? data.assigned.length : 0,
                        skipped: Array.isArray(data?.skipped) ? data.skipped : [],
                        errors: Array.isArray(data?.errors) ? data.errors : [],
                        finalized: Boolean(data?.finalized),
                        provisionedAccounts: data?.provisionedAccounts ?? null,
                      });
                      setAssignFile(null);
                      router.refresh();
                    }
                  } catch {
                    setAssignErr("Lỗi kết nối máy chủ.");
                  } finally {
                    setAssignBusy(false);
                  }
                }}
              >
                <label className="block text-xs font-bold text-slate-800">
                  Bước 2: Tải lên file Excel phân công giáo viên (.xlsx / .csv)
                  <input
                    type="file"
                    accept=".xlsx,.csv"
                    onChange={(e) => {
                      setAssignFile(e.target.files?.[0] ?? null);
                      setAssignErr("");
                    }}
                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-normal"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={assignFinalize}
                    onChange={(e) => setAssignFinalize(e.target.checked)}
                    className="size-4"
                  />
                  Chốt khóa ngay (chuyển sang Đang đào tạo) &amp; tự động tạo tài khoản hàng loạt cho học viên (MK mặc định: <code>MinhHuy@2026</code>)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={assignBusy || !assignFile}
                    className="cursor-pointer rounded-lg bg-[#0279b8] px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    {assignBusy
                      ? "Đang nhập..."
                      : assignFinalize
                        ? "Nhập Excel & Chốt khóa"
                        : "Nhập Excel phân công"}
                  </button>
                  <a
                    href={`/admin/assignments?classId=${assignCourse.id}`}
                    className="text-xs font-semibold text-sky-700 underline"
                  >
                    Mở trang chi tiết phân công →
                  </a>
                </div>
              </form>

              {assignErr ? (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {assignErr}
                </div>
              ) : null}

              {assignRes ? (
                <div className="mt-3 space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                  <p className="font-bold">
                    {assignRes.message ||
                      `Đã phân công ${assignRes.assigned} học viên${
                        assignRes.skipped.length ? ` · Bỏ qua ${assignRes.skipped.length}` : ""
                      }${assignRes.errors.length ? ` · Lỗi ${assignRes.errors.length}` : ""}`}
                    {assignRes.finalized ? ` · Đã chốt khóa ${assignCourse.code} sang Đang đào tạo!` : ""}
                  </p>
                  {assignRes.provisionedAccounts ? (
                    <div className="mt-1 rounded border border-emerald-200 bg-white/80 px-2.5 py-2 text-[11px] text-slate-700">
                      <p className="font-bold text-emerald-800">
                        Tài khoản học viên: Tạo mới {assignRes.provisionedAccounts.created.length} · Kích hoạt lại{" "}
                        {assignRes.provisionedAccounts.activated.length} · Đã có sẵn{" "}
                        {assignRes.provisionedAccounts.alreadyActive} (MK mặc định:{" "}
                        <code>{assignRes.provisionedAccounts.defaultPassword}</code>)
                      </p>
                      {assignRes.provisionedAccounts.created.length > 0 ? (
                        <ul className="mt-1 list-disc pl-4">
                          {assignRes.provisionedAccounts.created.slice(0, 10).map((acc) => (
                            <li key={acc.enrollmentId}>
                              {acc.name} — <strong>{acc.email}</strong>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {assignRes.provisionedAccounts.errors.length > 0 ? (
                        <ul className="mt-1 list-disc pl-4 text-rose-700">
                          {assignRes.provisionedAccounts.errors.slice(0, 6).map((er) => (
                            <li key={er.enrollmentId}>
                              {er.name} ({er.email || "không email"}): {er.reason}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                  {assignRes.errors.length > 0 ? (
                    <ul className="list-disc pl-5 text-rose-700">
                      {assignRes.errors.slice(0, 8).map((er, i) => (
                        <li key={i}>
                          Dòng {er.row} ({er.student}): {er.reason}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        );
      })() : null}
    </div>
  );
}
