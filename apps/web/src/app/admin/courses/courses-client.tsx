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

  const { matchingTeachers, mismatchedTeachers } = useMemo(() => {
    const [lic, tx] = fCombo.split("-") as ["B" | "C1", "AUTO" | "MANUAL"];
    const active = teachers.filter((t) => t.isActive);
    return {
      matchingTeachers: active.filter((t) => t.licenseClassCode === lic && t.transmission === tx),
      mismatchedTeachers: active.filter((t) => t.licenseClassCode !== lic || t.transmission !== tx),
    };
  }, [teachers, fCombo]);

  const selectedTeacherObj = useMemo(
    () => teachers.find((t) => String(t.id) === fTeacherId) ?? null,
    [teachers, fTeacherId],
  );
  const selectedTeacherMismatch = useMemo(() => {
    if (!selectedTeacherObj) return false;
    const [lic, tx] = fCombo.split("-") as ["B" | "C1", "AUTO" | "MANUAL"];
    return selectedTeacherObj.licenseClassCode !== lic || selectedTeacherObj.transmission !== tx;
  }, [selectedTeacherObj, fCombo]);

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
        label: `Đợt ${m}/${y}`,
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
        label: `Đợt ${m}/${y}`,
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
    const firstBAuto = teachers.find(
      (t) => t.isActive && t.licenseClassCode === "B" && t.transmission === "AUTO",
    );
    setFTeacherId(firstBAuto ? String(firstBAuto.id) : "");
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
            : `Đã tạo mới khóa ${data.code}.${retakeSuffix}${errSuffix ? ` Lưu ý: ${errSuffix}` : ""}`,
        });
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
          <h1 className="text-2xl font-extrabold">Quản lý khóa học</h1>
          <p className="mt-1 text-sm text-slate-600">
            Tìm kiếm, thêm, sửa, xóa và theo dõi danh sách khóa học hiện tại.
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
                  const [lic, tx] = next.split("-") as ["B" | "C1", "AUTO" | "MANUAL"];
                  const firstMatch = teachers.find(
                    (t) => t.isActive && t.licenseClassCode === lic && t.transmission === tx,
                  );
                  setFTeacherId(firstMatch ? String(firstMatch.id) : "");
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="B-AUTO">Hạng B — Số tự động</option>
                <option value="B-MANUAL">Hạng B — Số sàn</option>
                <option value="C1-MANUAL">Hạng C1 — Số sàn</option>
              </select>
            </label>

            <label className="block text-sm font-semibold sm:col-span-2">
              Giáo viên phụ trách (đúng hạng &amp; hộp số) *
              <select
                required={!editingId}
                value={fTeacherId}
                onChange={(e) => setFTeacherId(e.target.value)}
                className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm font-normal ${
                  selectedTeacherMismatch ? "border-rose-500 ring-1 ring-rose-300" : "border-slate-300"
                }`}
              >
                <option value="">-- Chọn giáo viên phụ trách --</option>
                {matchingTeachers.length > 0 ? (
                  <optgroup label="Đúng hạng & hộp số (hợp lệ)">
                    {matchingTeachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.note || "Đúng chuyên môn"})
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {mismatchedTeachers.length > 0 ? (
                  <optgroup label="Khác hạng / hộp số (không hợp lệ — sẽ bị chặn)">
                    {mismatchedTeachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        [Sai chuyên môn] {t.name} ({t.note || "Chưa rõ hạng"})
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
              {selectedTeacherMismatch && selectedTeacherObj ? (
                <span className="mt-1 block text-xs font-semibold text-rose-700">
                  Giáo viên {selectedTeacherObj.name} ({selectedTeacherObj.note || "chưa rõ hạng"}) không khớp với hạng khóa học đang chọn. Hệ thống sẽ từ chối khi lưu.
                </span>
              ) : null}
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
                  Tự động gắn / tạo đợt tháng {fStart.slice(5, 7)}/{fStart.slice(0, 4)} (chuẩn ~30 HV/đợt)
                </option>
                {matchingIntakesForForm.map((i) => (
                  <option key={i.id} value={String(i.id)}>
                    Đợt {i.startDate.slice(5, 7)}/{i.startDate.slice(0, 4)} — Hạng {i.licenseClassCode} (KG {fmtDate(i.startDate)} · {i.capacity} HV)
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
            {intakeGroups.slice(0, 6).map((g) => {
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
                    <span className={over ? "text-amber-800" : "text-emerald-700"}>
                      {g.usedSlots}/{g.capacity} slot ({g.courses.length} khóa)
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
                        Đợt {c.startDate.slice(5, 7)}/{c.startDate.slice(0, 4)}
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
    </div>
  );
}
