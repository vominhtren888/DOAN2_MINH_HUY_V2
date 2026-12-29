"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarCheck2, CheckCircle2, ClipboardCheck, Lock, Plus, ShieldCheck } from "lucide-react";
import { ChonHocVien } from "@/components/portal/dat-search";
import { input } from "@/components/portal/form";

const select = `${input} min-h-11 font-normal`;
const primaryBtn =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#0279b8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60";

const formatDec = (n: number) => Number(n.toFixed(1)).toLocaleString("vi-VN");

function todayVnYmd(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export type TeacherDatOption = {
  id: number;
  label: string;
  studentName: string;
  studentCode: string;
  licenseClassCode: string;
  transmission: "AUTO" | "MANUAL";
  packageLabel: string;
  km: number;
  minKm: number | null;
  totalMinutes: number;
  minHours: number | null;
  nightTotalMinutes: number;
  minNightHours: number;
  requiresNight: boolean;
  done: boolean;
  sessionCount: number;
};

export function FormTeacherNhapDat({ enrollments }: { enrollments: TeacherDatOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const first = enrollments[0];

  const [selectedId, setSelectedId] = useState<string>(() => (first ? String(first.id) : ""));
  const [totalKm, setTotalKm] = useState<string>(() => (first ? String(first.km) : ""));
  const [totalHours, setTotalHours] = useState<string>(() =>
    first ? String(Math.floor(first.totalMinutes / 60)) : "0",
  );
  const [totalMinutes, setTotalMinutes] = useState<string>(() =>
    first ? String(first.totalMinutes % 60) : "0",
  );
  const [nightHours, setNightHours] = useState<string>(() =>
    first ? String(Math.floor(first.nightTotalMinutes / 60)) : "0",
  );
  const [nightMinutes, setNightMinutes] = useState<string>(() =>
    first ? String(first.nightTotalMinutes % 60) : "0",
  );
  const [autoCarHours, setAutoCarHours] = useState<string>("");
  const [cutoffDate, setCutoffDate] = useState<string>(() => todayVnYmd());
  const [schoolApproved, setSchoolApproved] = useState(false);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState("");

  const selected = enrollments.find((e) => String(e.id) === selectedId) ?? first;

  function syncFromStudent(nextId: string) {
    setSelectedId(nextId);
    const st = enrollments.find((e) => String(e.id) === nextId);
    if (!st) return;
    setTotalKm(String(st.km));
    setTotalHours(String(Math.floor(st.totalMinutes / 60)));
    setTotalMinutes(String(st.totalMinutes % 60));
    setNightHours(String(Math.floor(st.nightTotalMinutes / 60)));
    setNightMinutes(String(st.nightTotalMinutes % 60));
    setAutoCarHours("");
    setSchoolApproved(false);
    setError(null);
  }

  // Tính toán trực tiếp (live) trạng thái DAT dựa trên số vừa gõ
  const kmNum = totalKm === "" ? 0 : Number(totalKm);
  const hrsPart = totalHours === "" ? 0 : Number(totalHours);
  const minsPart = totalMinutes === "" ? 0 : Number(totalMinutes);
  const totalHoursDecimal =
    Number.isFinite(hrsPart) && Number.isFinite(minsPart) ? hrsPart + minsPart / 60 : 0;
  const nightHrsPart = nightHours === "" ? 0 : Number(nightHours);
  const nightMinsPart = nightMinutes === "" ? 0 : Number(nightMinutes);
  const nightNum =
    Number.isFinite(nightHrsPart) && Number.isFinite(nightMinsPart) ? nightHrsPart + nightMinsPart / 60 : 0;

  const needsAutoCarHours = Boolean(
    selected &&
      (selected.licenseClassCode === "C1" ||
        (selected.licenseClassCode === "B" && selected.transmission === "MANUAL")),
  );

  const kmOk = selected?.minKm != null ? Number.isFinite(kmNum) && kmNum >= selected.minKm : true;
  const hoursOk =
    selected?.minHours != null ? Number.isFinite(totalHoursDecimal) && totalHoursDecimal >= selected.minHours : true;
  const nightOk = selected?.requiresNight
    ? Number.isFinite(nightNum) && nightNum >= (selected.minNightHours || 2)
    : true;
  const autoCompleted = Boolean(selected && kmOk && hoursOk && nightOk);

  const missingParts: string[] = [];
  if (selected && !kmOk && selected.minKm != null) {
    missingParts.push(`thiếu ${formatDec(Math.max(0, selected.minKm - (Number.isFinite(kmNum) ? kmNum : 0)))} km`);
  }
  if (selected && !hoursOk && selected.minHours != null) {
    missingParts.push(
      `thiếu ${formatDec(Math.max(0, selected.minHours - (Number.isFinite(totalHoursDecimal) ? totalHoursDecimal : 0)))} giờ`,
    );
  }
  if (selected && !nightOk) {
    const reqNight = selected.minNightHours || 2;
    missingParts.push(`thiếu ${formatDec(Math.max(0, reqNight - (Number.isFinite(nightNum) ? nightNum : 0)))} giờ đêm`);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setError(null);
    setSaved("");

    if (!Number.isFinite(kmNum) || kmNum < 0) {
      setError("Tổng quãng đường (km) phải là số hợp lệ (>= 0).");
      return;
    }
    if (!Number.isFinite(hrsPart) || hrsPart < 0 || !Number.isFinite(minsPart) || minsPart < 0 || minsPart >= 60) {
      setError("Tổng thời gian không hợp lệ (số giờ >= 0, số phút từ 0 đến 59).");
      return;
    }
    if (
      !Number.isFinite(nightHrsPart) ||
      nightHrsPart < 0 ||
      !Number.isFinite(nightMinsPart) ||
      nightMinsPart < 0 ||
      nightMinsPart >= 60
    ) {
      setError("Thời gian chạy ban đêm không hợp lệ (số giờ >= 0, số phút từ 0 đến 59).");
      return;
    }
    if (nightNum > totalHoursDecimal + 0.001) {
      setError("Thời gian chạy ban đêm nằm trong tổng thời gian chạy nên không được lớn hơn tổng thời gian.");
      return;
    }
    const autoNum = needsAutoCarHours && autoCarHours !== "" ? Number(autoCarHours) : null;
    if (autoNum !== null && (!Number.isFinite(autoNum) || autoNum < 0 || autoNum > totalHoursDecimal + 0.001)) {
      setError("Số giờ chạy xe tự động không hợp lệ hoặc lớn hơn tổng thời gian đã chạy.");
      return;
    }

    setPending(true);
    try {
      const res = await fetch("/api/dat/cumulative", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enrollmentId: selected.id,
          totalKm: kmNum,
          totalHours: Math.floor(hrsPart),
          totalMinutes: Math.floor(minsPart),
          nightHours: Math.floor(nightHrsPart),
          nightMinutes: Math.floor(nightMinsPart),
          ...(autoNum !== null ? { autoCarHours: autoNum } : {}),
          cutoffDate,
          schoolApproved,
          note: note.trim(),
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setError(j.message ?? "Không lưu được số liệu DAT.");
        return;
      }
      setOpen(false);
      setNote("");
      setSaved(j.message ?? `Đã cập nhật số liệu DAT lũy kế cho ${selected.studentName}.`);
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-3">
        {enrollments.length ? (
          <button
            type="button"
            className={primaryBtn}
            aria-expanded={open}
            onClick={() => {
              if (!open && selected) syncFromStudent(String(selected.id));
              setOpen((v) => !v);
              setError(null);
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            {open ? "Đóng form nhập DAT" : "Nhập / Cập nhật số liệu DAT"}
          </button>
        ) : null}
      </div>

      <p role="status" className="mt-3 font-semibold text-go empty:hidden">
        {saved}
      </p>

      {open && selected ? (
        <section
          aria-label="Nhập số liệu DAT lũy kế"
          className="mt-4 max-w-3xl rounded-xl border-2 border-[#0279b8]/30 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-lg font-extrabold text-navy">Cập nhật số liệu DAT lũy kế</h2>
            <p className="mt-1 text-xs text-slate-600">
              Nhập tổng số liệu lũy kế theo báo cáo DAT của trường; hệ thống tự động đối chiếu định mức và cập nhật thẳng vào tiến độ học viên.
            </p>
          </div>

          <form method="post" className="mt-4 space-y-5" onSubmit={(e) => void handleSubmit(e)}>
            {/* Chọn học viên cần cập nhật */}
            <ChonHocVien
              name="enrollmentId"
              label="Chọn học viên cần cập nhật"
              options={enrollments}
              selectClassName={select}
              onValueChange={syncFromStudent}
            />

            {/* CỤM 1: THÔNG TIN ĐỊNH DANH (READ-ONLY) */}
            <fieldset className="rounded-xl border border-slate-200 bg-slate-50/90 p-4">
              <legend className="flex items-center gap-1.5 px-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                <Lock className="size-3.5 text-slate-400" aria-hidden="true" />
                Cụm 1: Thông tin định danh (Chỉ hiển thị)
              </legend>
              <dl className="mt-2 space-y-2 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <dt className="font-semibold text-slate-600">Học viên:</dt>
                  <dd className="font-bold text-slate-900">
                    {selected.studentName}{" "}
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      (Mã HV: {selected.studentCode})
                    </span>
                  </dd>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <dt className="font-semibold text-slate-600">Hạng đăng ký:</dt>
                  <dd className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-navy">{selected.packageLabel}</span>
                    {selected.minKm != null && selected.minHours != null ? (
                      <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-[#0b3c59]">
                        Yêu cầu {formatDec(selected.minKm)} km | {formatDec(selected.minHours)} giờ
                        {selected.requiresNight ? ` | ${formatDec(selected.minNightHours || 2)} giờ đêm` : ""}
                      </span>
                    ) : null}
                  </dd>
                </div>
              </dl>
            </fieldset>

            {/* CỤM 2: CÁC Ô NHẬP SỐ LIỆU LŨY KẾ */}
            <fieldset className="rounded-xl border border-slate-200 bg-white p-4">
              <legend className="flex items-center gap-1.5 px-1.5 text-xs font-extrabold uppercase tracking-wide text-[#0279b8]">
                <ClipboardCheck className="size-3.5" aria-hidden="true" />
                Cụm 2: Số liệu lũy kế (Input chính)
              </legend>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {/* 1. Tổng quãng đường đã chạy (km) */}
                <label className="block text-sm font-semibold text-slate-800">
                  1. Tổng quãng đường đã chạy (km)
                  <input
                    type="number"
                    required
                    min={0}
                    max={10000}
                    step="0.1"
                    placeholder="VD: 815.4"
                    value={totalKm}
                    onChange={(e) => setTotalKm(e.target.value)}
                    className={`${input} mt-1 min-h-11 font-normal tabular-nums`}
                  />
                </label>

                {/* 2. Tổng thời gian đã chạy (Giờ + Phút) */}
                <div>
                  <span className="block text-sm font-semibold text-slate-800">
                    2. Tổng thời gian đã chạy (Giờ &amp; Phút)
                  </span>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <div className="relative">
                      <input
                        type="number"
                        required
                        min={0}
                        max={500}
                        step={1}
                        aria-label="Số giờ đã chạy"
                        placeholder="VD: 20"
                        value={totalHours}
                        onChange={(e) => setTotalHours(e.target.value)}
                        className={`${input} mt-0 min-h-11 pr-11 font-normal tabular-nums`}
                      />
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-slate-500">
                        giờ
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        required
                        min={0}
                        max={59}
                        step={1}
                        aria-label="Số phút đã chạy"
                        placeholder="VD: 15"
                        value={totalMinutes}
                        onChange={(e) => setTotalMinutes(e.target.value)}
                        className={`${input} mt-0 min-h-11 pr-12 font-normal tabular-nums`}
                      />
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-slate-500">
                        phút
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Quy đổi tự động: <strong>{Number(totalHoursDecimal.toFixed(2)).toLocaleString("vi-VN")} giờ</strong> (nhập thẳng dạng 20h15p khỏi bấm máy tính).
                  </p>
                </div>

                {/* 3. Thời gian chạy ban đêm (Giờ & Phút) */}
                <div>
                  <span className="block text-sm font-semibold text-slate-800">
                    3. Thời gian chạy ban đêm (Giờ &amp; Phút)
                  </span>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <div className="relative">
                      <input
                        type="number"
                        required
                        min={0}
                        max={500}
                        step={1}
                        aria-label="Số giờ chạy ban đêm"
                        placeholder="VD: 2"
                        value={nightHours}
                        onChange={(e) => setNightHours(e.target.value)}
                        className={`${input} mt-0 min-h-11 pr-11 font-normal tabular-nums`}
                      />
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-slate-500">
                        giờ
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        required
                        min={0}
                        max={59}
                        step={1}
                        aria-label="Số phút chạy ban đêm"
                        placeholder="VD: 30"
                        value={nightMinutes}
                        onChange={(e) => setNightMinutes(e.target.value)}
                        className={`${input} mt-0 min-h-11 pr-12 font-normal tabular-nums`}
                      />
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-semibold text-slate-500">
                        phút
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Quy đổi: <strong>{Number(nightNum.toFixed(2)).toLocaleString("vi-VN")} giờ</strong> · Tính nằm trong tổng thời gian chạy (không cộng dồn thêm vào mục 2).
                  </p>
                </div>

                {/* 4. Số giờ chạy xe tự động (chỉ hiện với Hạng B số sàn hoặc C1) */}
                {needsAutoCarHours ? (
                  <label className="block text-sm font-semibold text-slate-800">
                    4. Số giờ chạy xe tự động (giờ)
                    <input
                      type="number"
                      min={0}
                      max={500}
                      step="0.1"
                      placeholder="VD: 2.0 (tùy chọn)"
                      value={autoCarHours}
                      onChange={(e) => setAutoCarHours(e.target.value)}
                      className={`${input} mt-1 min-h-11 font-normal tabular-nums`}
                    />
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      Áp dụng cho học viên {selected.packageLabel} (1–2 giờ làm quen xe số tự động).
                    </span>
                  </label>
                ) : null}
              </div>
            </fieldset>

            {/* CỤM 3: ĐỐI SOÁT & XÁC NHẬN */}
            <fieldset className="rounded-xl border border-slate-200 bg-white p-4">
              <legend className="flex items-center gap-1.5 px-1.5 text-xs font-extrabold uppercase tracking-wide text-emerald-700">
                <CalendarCheck2 className="size-3.5" aria-hidden="true" />
                Cụm 3: Đối soát &amp; Xác nhận
              </legend>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {/* Ngày chốt số liệu */}
                <label className="block text-sm font-semibold text-slate-800">
                  Ngày chốt số liệu
                  <input
                    type="date"
                    required
                    value={cutoffDate}
                    onChange={(e) => setCutoffDate(e.target.value)}
                    className={`${input} mt-1 min-h-11 font-normal`}
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Mặc định hôm nay — ghi nhận số liệu cập nhật từ báo cáo ngày nào của trường.
                  </span>
                </label>

                {/* Trạng thái DAT tự động tính + Checkbox duyệt */}
                <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <div>
                    <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">
                      Trạng thái DAT (tự động tính)
                    </span>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {autoCompleted || schoolApproved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Đã hoàn thành
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
                          Chưa đạt
                        </span>
                      )}
                      {schoolApproved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-[#0b3c59]">
                          <ShieldCheck className="size-3" aria-hidden="true" />
                          Trường đã duyệt
                        </span>
                      ) : null}
                    </div>
                    {!autoCompleted && missingParts.length > 0 ? (
                      <p className="mt-1.5 text-xs text-amber-900">Còn {missingParts.join(", ")}.</p>
                    ) : null}
                  </div>

                  <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-slate-200 pt-2.5 text-xs font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={schoolApproved}
                      onChange={(e) => setSchoolApproved(e.target.checked)}
                      className="size-4 rounded accent-[#0279b8]"
                    />
                    Xác nhận trường đã duyệt DAT
                  </label>
                </div>
              </div>

              {/* Ghi chú / Link minh chứng */}
              <label className="mt-4 block text-sm font-semibold text-slate-800">
                Ghi chú / Link minh chứng (tùy chọn)
                <textarea
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder='VD: "Đã đối soát file trường gửi đợt 2" hoặc dán link ảnh chụp màn hình DAT...'
                  className={`${input} mt-1 min-h-20 py-2 font-normal`}
                />
              </label>
            </fieldset>

            <p role="alert" className="text-sm font-semibold text-stop empty:hidden">
              {error}
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="submit" disabled={pending} className={primaryBtn}>
                {pending ? "Đang lưu số liệu..." : "Lưu số liệu DAT lũy kế"}
              </button>
              <button
                type="button"
                className="min-h-11 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto"
                onClick={() => {
                  setOpen(false);
                  setError(null);
                }}
              >
                Hủy
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
