"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Route,
  SearchCheck,
  User,
  XCircle,
} from "lucide-react";
import { gearbox } from "@/lib/format";
import { formatDateTimeVn, slot } from "@/lib/practice";
import { call } from "@/lib/send";
import {
  chuanHoaMaPhong,
  laKhungGioChayDemIso,
  laLinkHttpsHopLe,
  layLinkPhongOnline,
  LY_DO_TU_CHOI_GOI_Y,
  PHONG_HOC_ONLINE,
  trichLinkHttpsTuGhiChu,
  type LoaiBuoiDay,
  type ScheduleRequestCheckResult,
  type TeachingScheduleRequest,
  tenLoaiBuoiDay,
  tenTrangThaiDangKyLich,
  type TrangThaiDangKyLich,
} from "@/lib/teaching-schedule-requests";

const STATUS_STYLE: Record<TrangThaiDangKyLich, string> = {
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-700 ring-red-200",
};

const TYPE_STYLE: Record<LoaiBuoiDay, string> = {
  THEORY: "bg-sky-50 text-sky-800 ring-sky-200",
  PRACTICE: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  SA_HINH: "bg-teal-50 text-teal-800 ring-teal-200",
  DAT: "bg-violet-50 text-violet-800 ring-violet-200",
};

function TheDonDangKy({
  req,
  onDone,
}: {
  req: TeachingScheduleRequest;
  onDone: (message: string) => void;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<ScheduleRequestCheckResult | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<string>(req.requestedRoom ?? "");
  const [onlineMeetingUrl, setOnlineMeetingUrl] = useState<string>(
    () =>
      trichLinkHttpsTuGhiChu(req.teacherNote) ??
      layLinkPhongOnline(PHONG_HOC_ONLINE) ??
      "https://meet.google.com/minhhuy-online",
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    req.requestedVehicle ? String(req.requestedVehicle.id) : "",
  );
  const [approveNote, setApproveNote] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [submitting, setSubmitting] = useState<"APPROVE" | "REJECT" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const syncExpired = () => {
      setIsExpired(req.status === "PENDING" && Date.parse(req.startsAt) < Date.now());
    };
    const t = window.setTimeout(syncExpired, 0);
    return () => window.clearTimeout(t);
  }, [req.status, req.startsAt]);

  async function handleCheck() {
    setChecking(true);
    setError(null);
    const res = await call<ScheduleRequestCheckResult>(`admin/schedule-requests/${req.id}/check`, undefined, "GET");
    setChecking(false);
    if (res.error !== null) {
      setError(res.error);
      return;
    }
    const data = res.data;
    setCheckResult(data);
    if (req.sessionType === "THEORY") {
      const matchedRoom = req.requestedRoom
        ? data.availableRooms.find((rm) => chuanHoaMaPhong(rm) === chuanHoaMaPhong(req.requestedRoom))
        : undefined;
      if (matchedRoom) {
        setSelectedRoom(matchedRoom);
      } else if (data.availableRooms.length > 0) {
        setSelectedRoom(data.availableRooms[0]);
      } else {
        // Hết cả 3 phòng học trực tiếp -> tự chọn phương án dự phòng mở lớp Học Online
        setSelectedRoom(PHONG_HOC_ONLINE);
      }
    } else {
      const availIds = data.availableVehicles.map((v) => String(v.id));
      if (req.requestedVehicle && availIds.includes(String(req.requestedVehicle.id))) {
        setSelectedVehicleId(String(req.requestedVehicle.id));
      } else {
        setSelectedVehicleId(availIds[0] ?? "");
      }
      if (data.availableVehicles.length === 0) {
        setRejectOpen(true);
        setRejectReason("Hết xe tập lái khung giờ này");
      }
    }
  }

  async function handleApprove() {
    setError(null);
    const payload: Record<string, unknown> = {
      action: "APPROVE",
      reviewNote: approveNote.trim() || null,
    };
    if (req.sessionType === "THEORY") {
      if (!selectedRoom) {
        setError("Vui lòng chọn phòng học trống (hoặc tạo phòng Học Online khi hết phòng) trước khi duyệt.");
        return;
      }
      payload.room = selectedRoom;
      if (selectedRoom === PHONG_HOC_ONLINE) {
        const trimmedUrl = onlineMeetingUrl.trim();
        if (!laLinkHttpsHopLe(trimmedUrl)) {
          setError("Link phòng Học Online không hợp lệ (cần bắt đầu bằng https:// và có tên miền hợp lệ).");
          return;
        }
        payload.meetingUrl = trimmedUrl;
      }
    } else {
      if (!selectedVehicleId) {
        setError("Vui lòng chọn xe tập lái rảnh trước khi duyệt.");
        return;
      }
      payload.vehicleId = Number(selectedVehicleId);
    }

    setSubmitting("APPROVE");
    const res = await call<TeachingScheduleRequest>(`admin/schedule-requests/${req.id}/review`, payload, "POST");
    setSubmitting(null);
    if (res.error !== null) {
      setError(res.error);
      // Tải lại điều kiện nếu vừa bị trùng phòng/xe ở backend
      void handleCheck();
      return;
    }
    onDone(
      `Đã duyệt đơn #${req.id} (${tenLoaiBuoiDay[req.sessionType]}) và tạo lịch chính thức + gửi thông báo cho giáo viên${
        req.sessionType === "THEORY" ? " và lớp học." : " và học viên."
      }`,
    );
    router.refresh();
  }

  async function handleReject() {
    setError(null);
    if (!rejectReason.trim()) {
      setError("Vui lòng chọn hoặc nhập lý do không duyệt.");
      return;
    }
    setSubmitting("REJECT");
    const res = await call<TeachingScheduleRequest>(
      `admin/schedule-requests/${req.id}/review`,
      { action: "REJECT", reviewNote: rejectReason.trim() },
      "POST",
    );
    setSubmitting(null);
    if (res.error !== null) {
      setError(res.error);
      return;
    }
    onDone(`Đã từ chối đơn #${req.id} và gửi thông báo kèm lý do cho giáo viên ${req.teacher.user.name}.`);
    router.refresh();
  }

  return (
    <article
      id={`don-${req.id}`}
      className={`scroll-mt-24 rounded-xl border p-4 shadow-2xs transition-colors target:ring-2 target:ring-[#0279b8] ${
        req.status === "PENDING"
          ? "border-amber-300/90 bg-amber-50/25"
          : req.status === "APPROVED"
            ? "border-emerald-200 bg-white"
            : "border-slate-200 bg-slate-50/40"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-slate-900">Đơn #{req.id}</span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${TYPE_STYLE[req.sessionType]}`}>
              {req.sessionType === "THEORY" ? (
                <BookOpen className="size-3" aria-hidden="true" />
              ) : req.sessionType === "DAT" ? (
                <Route className="size-3" aria-hidden="true" />
              ) : (
                <Car className="size-3" aria-hidden="true" />
              )}
              {tenLoaiBuoiDay[req.sessionType]}
            </span>
            {req.sessionType === "DAT" && (req.isNightSession || laKhungGioChayDemIso(req.startsAt, req.endsAt)) ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white shadow-2xs">
                🌙 Chạy đêm
              </span>
            ) : null}
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${STATUS_STYLE[req.status]}`}>
              {req.status === "PENDING" ? (
                <Clock className="size-3" aria-hidden="true" />
              ) : req.status === "APPROVED" ? (
                <CheckCircle2 className="size-3" aria-hidden="true" />
              ) : (
                <XCircle className="size-3" aria-hidden="true" />
              )}
              {tenTrangThaiDangKyLich[req.status]}
            </span>
            {isExpired ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700 ring-1 ring-red-200">
                <AlertTriangle className="size-3" aria-hidden="true" />
                Đã quá giờ dạy
              </span>
            ) : null}
          </div>

          <p className="text-sm font-bold text-navy">{slot(req.startsAt, req.endsAt)}</p>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
            <span className="inline-flex items-center gap-1">
              <User className="size-3.5 text-slate-400" aria-hidden="true" />
              GV: <strong>{req.teacher.user.name}</strong>
            </span>
            {req.sessionType === "THEORY" && req.class ? (
              <span>
                Lớp: <strong>{req.class.code}</strong> ({req.class.name})
              </span>
            ) : req.enrollment ? (
              <span>
                Học viên: <strong>{req.enrollment.student.user.name}</strong> (Hạng{" "}
                {req.enrollment.registration.course.licenseClassCode} ·{" "}
                {gearbox[req.enrollment.registration.course.transmission]})
              </span>
            ) : null}
            {req.requestedRoom ? <span>Phòng đề xuất: <strong>{req.requestedRoom}</strong></span> : null}
            {req.requestedVehicle ? <span>Xe đề xuất: <strong>{req.requestedVehicle.plate}</strong></span> : null}
            {req.enrollment?.datSummary ? (
              <span className="rounded-md bg-violet-50 px-2 py-0.5 font-bold text-violet-800 ring-1 ring-violet-200">
                Tiến độ DAT:{" "}
                {!req.enrollment.datSummary.nightOk
                  ? `Thiếu ${Math.max(0, Number((2 - req.enrollment.datSummary.nightHours).toFixed(1)))}h đêm`
                  : "Đủ 2h đêm"}{" "}
                | {req.enrollment.datSummary.km}/{req.enrollment.datSummary.minKm} km
              </span>
            ) : null}
            {req.enrollment?.saHinhSummary ? (
              <span className="rounded-md bg-teal-50 px-2 py-0.5 font-bold text-teal-800 ring-1 ring-teal-200">
                Sa hình: {req.enrollment.saHinhSummary.hours}/{req.enrollment.saHinhSummary.minHours}h bắt buộc
              </span>
            ) : null}
          </div>

          {req.teacherNote ? (
            <p className="text-xs text-slate-600">
              <span className="font-semibold">Ghi chú giáo viên:</span> {req.teacherNote}
            </p>
          ) : null}
        </div>

        {/* Nút thao tác nhanh cho đơn PENDING */}
        {req.status === "PENDING" ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checking}
              onClick={() => void handleCheck()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sign px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:opacity-95 disabled:opacity-60"
            >
              <SearchCheck className="size-4" aria-hidden="true" />
              {checking ? "Đang kiểm tra..." : checkResult ? "Kiểm tra lại điều kiện" : "Kiểm tra điều kiện"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRejectOpen((v) => !v);
                setError(null);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
            >
              <XCircle className="size-4" aria-hidden="true" />
              Không duyệt
            </button>
          </div>
        ) : (
          <div className="text-right text-xs">
            {req.status === "APPROVED" ? (
              <div className="space-y-0.5 text-emerald-800">
                <p className="font-bold">
                  {req.approvedRoom
                    ? `Phòng đã xếp: ${req.approvedRoom}`
                    : req.approvedVehicle
                      ? `Xe đã xếp: ${req.approvedVehicle.plate}`
                      : "Đã tạo lịch chính thức"}
                </p>
                {req.createdTheoryScheduleId ? <p className="text-slate-500">Mã lịch LT: #{req.createdTheoryScheduleId}</p> : null}
                {req.createdPracticeScheduleId ? <p className="text-slate-500">Mã lịch TH: #{req.createdPracticeScheduleId}</p> : null}
                {req.reviewedBy ? <p className="text-slate-500">Duyệt bởi: {req.reviewedBy.name}</p> : null}
                {req.reviewNote ? <p className="text-slate-600">Ghi chú: {req.reviewNote}</p> : null}
              </div>
            ) : (
              <div className="space-y-0.5 text-red-700">
                <p className="font-bold">Lý do: {req.reviewNote || "—"}</p>
                {req.reviewedBy ? <p className="text-slate-500">Xử lý bởi: {req.reviewedBy.name}</p> : null}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Kết quả Kiểm tra điều kiện & Form Duyệt */}
      {req.status === "PENDING" && checkResult ? (
        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
              Kết quả kiểm tra điều kiện thực tế
            </h4>
            {checkResult.canApprove ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                Đủ điều kiện duyệt
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700 ring-1 ring-red-200">
                <AlertCircle className="size-3.5" aria-hidden="true" />
                Chưa đủ điều kiện duyệt
              </span>
            )}
          </div>

          {/* Kiểm tra trùng Giáo viên & Lớp/Học viên */}
          <div className="grid gap-2 sm:grid-cols-2">
            <div
              className={`rounded-lg border p-2.5 text-xs ${
                checkResult.teacherConflicts.length
                  ? "border-red-200 bg-red-50/70 text-red-800"
                  : "border-emerald-200 bg-emerald-50/60 text-emerald-800"
              }`}
            >
              <p className="font-bold">Lịch giáo viên</p>
              {checkResult.teacherConflicts.length ? (
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {checkResult.teacherConflicts.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-0.5">Giáo viên trống lịch trong khung giờ này.</p>
              )}
            </div>

            <div
              className={`rounded-lg border p-2.5 text-xs ${
                checkResult.targetConflicts.length
                  ? "border-red-200 bg-red-50/70 text-red-800"
                  : "border-emerald-200 bg-emerald-50/60 text-emerald-800"
              }`}
            >
              <p className="font-bold">{req.sessionType === "THEORY" ? "Lịch lớp học" : "Lịch học viên"}</p>
              {checkResult.targetConflicts.length ? (
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {checkResult.targetConflicts.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-0.5">
                  {req.sessionType === "THEORY"
                    ? "Lớp và học viên trong lớp đều trống lịch."
                    : "Học viên đang học, đã kích hoạt và trống lịch."}
                </p>
              )}
            </div>
          </div>

          {checkResult.teacherWarnings.length ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>Lưu ý: Giáo viên từng khai báo bận/nghỉ phép trùng một phần khung giờ này.</span>
            </div>
          ) : null}

          {/* Chọn Phòng học thật (Lý thuyết) hoặc mở Học Online khi hết 3 phòng */}
          {req.sessionType === "THEORY" ? (
            <div>
              {checkResult.availableRooms.length === 0 ? (
                <div role="status" className="mb-3 rounded-lg border-2 border-sky-400 bg-sky-50 p-3 text-xs text-sky-950">
                  <p className="text-sm font-bold text-sky-900">
                    Hết cả 3 phòng (101, 102, 103) trong buổi này — Bắt buộc tạo phòng Học Online
                  </p>
                  <p className="mt-1 text-sky-800">
                    Cả 3 phòng đều đã có giáo viên đăng ký. Vui lòng tạo/xác nhận <strong>phòng Học Online (Google Meet)</strong> bên dưới để duyệt lịch cho lớp, hoặc bấm <strong>Không duyệt</strong>.
                  </p>
                </div>
              ) : null}
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Building2 className="size-3.5 text-sky-600" aria-hidden="true" />
                Chọn phòng học trực tiếp ({checkResult.availableRooms.length}/{checkResult.rooms.length} phòng trống):
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {checkResult.rooms.map((rm) => (
                  <label
                    key={rm.room}
                    className={`flex flex-col rounded-lg border-2 p-2.5 text-xs transition-colors ${
                      !rm.available
                        ? "cursor-not-allowed border-slate-200 bg-slate-100/80 text-slate-400"
                        : selectedRoom === rm.room
                          ? "cursor-pointer border-emerald-500 bg-emerald-50/70 text-emerald-950"
                          : "cursor-pointer border-slate-200 bg-white text-slate-800 hover:border-sky-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-bold">
                        <input
                          type="radio"
                          name={`room-${req.id}`}
                          value={rm.room}
                          disabled={!rm.available}
                          checked={selectedRoom === rm.room}
                          onChange={() => setSelectedRoom(rm.room)}
                        />
                        {rm.room}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          rm.available ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
                        }`}
                      >
                        {rm.available ? "Trống" : "Đã trùng"}
                      </span>
                    </div>
                    {rm.busyReason ?? rm.conflictReason ? (
                      <span className="mt-1 text-[11px] text-red-600">{rm.busyReason ?? rm.conflictReason}</span>
                    ) : null}
                  </label>
                ))}
              </div>
              {checkResult.availableRooms.length === 0 ? (
                <div
                  className={`mt-2.5 flex flex-col gap-2 rounded-lg border-2 p-3 text-xs transition-colors ${
                    selectedRoom === PHONG_HOC_ONLINE
                      ? "border-sky-600 bg-sky-50 text-sky-950"
                      : "border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold">
                      <input
                        type="radio"
                        name={`room-${req.id}`}
                        value={PHONG_HOC_ONLINE}
                        checked={selectedRoom === PHONG_HOC_ONLINE}
                        onChange={() => setSelectedRoom(PHONG_HOC_ONLINE)}
                      />
                      Tạo phòng Học Online (Bắt buộc khi hết 3 phòng)
                    </span>
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                      Online
                    </span>
                  </label>
                  <label className="block text-[11px] font-semibold text-sky-900">
                    Link phòng học Online (Google Meet / Zoom)
                    <input
                      type="url"
                      value={onlineMeetingUrl}
                      onChange={(e) => setOnlineMeetingUrl(e.target.value)}
                      placeholder="https://meet.google.com/..."
                      className="mt-1 block w-full rounded-md border border-sky-300 bg-white px-2.5 py-1.5 font-mono text-xs font-normal text-slate-900 focus:border-sky-600 focus:outline-none"
                    />
                  </label>
                  {selectedRoom === PHONG_HOC_ONLINE && !laLinkHttpsHopLe(onlineMeetingUrl) ? (
                    <p className="text-[11px] font-semibold text-red-700">
                      Link phòng Học Online phải bắt đầu bằng https:// và có tên miền hợp lệ.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            <div>
              {checkResult.availableVehicles.length === 0 ? (
                <div role="alert" className="mb-3 rounded-lg border-2 border-red-300 bg-red-50 p-3 text-xs font-bold text-red-800">
                  <p className="text-sm">
                    ⚠ Hết xe tập lái rảnh (hạng {checkResult.licenseClassCode ?? req.enrollment?.registration.course.licenseClassCode ?? ""}{" "}
                    {checkResult.transmission ? `· ${gearbox[checkResult.transmission]}` : ""}) trong khung giờ này
                  </p>
                  <p className="mt-1 font-normal">
                    Nút Duyệt đã bị khóa để tránh xếp trùng xe. Hãy xác nhận <strong>Không duyệt</strong> ở khung đỏ bên dưới (đã điền sẵn lý do).
                  </p>
                </div>
              ) : null}
              <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Car className="size-3.5 text-emerald-600" aria-hidden="true" />
                Chọn xe tập lái rảnh khớp hạng &amp; hộp số ({checkResult.availableVehicles.length}/{checkResult.vehicles.length} xe rảnh):
              </p>
              {checkResult.vehicles.length ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {checkResult.vehicles.map((v) => (
                    <label
                      key={v.id}
                      className={`flex flex-col rounded-lg border-2 p-2.5 text-xs transition-colors ${
                        !v.available
                          ? "cursor-not-allowed border-slate-200 bg-slate-100/80 text-slate-400"
                          : selectedVehicleId === String(v.id)
                            ? "cursor-pointer border-emerald-500 bg-emerald-50/70 text-emerald-950"
                            : "cursor-pointer border-slate-200 bg-white text-slate-800 hover:border-sky-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-bold">
                          <input
                            type="radio"
                            name={`vehicle-${req.id}`}
                            value={v.id}
                            disabled={!v.available}
                            checked={selectedVehicleId === String(v.id)}
                            onChange={() => setSelectedVehicleId(String(v.id))}
                          />
                          {v.plate}
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            v.available ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
                          }`}
                        >
                          {v.available ? "Rảnh" : "Đang bận"}
                        </span>
                      </div>
                      <span className="mt-0.5 text-[11px] opacity-80">
                        Hạng {v.licenseClassCode} · {gearbox[v.transmission]}
                      </span>
                      {v.busyReason ?? v.conflictReason ? (
                        <span className="mt-1 text-[11px] text-red-600">{v.busyReason ?? v.conflictReason}</span>
                      ) : null}
                    </label>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs font-semibold text-red-600">
                  Không có xe tập lái nào đang hoạt động khớp hạng và hộp số của học viên.
                </p>
              )}
            </div>
          )}

          {/* Ghi chú duyệt & nút Duyệt */}
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-end">
            <label className="block flex-1 text-xs font-semibold text-slate-700">
              Ghi chú duyệt (tùy chọn)
              <input
                type="text"
                maxLength={500}
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="Ví dụ: Đã bố trí phòng / xe đúng khung giờ..."
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-normal text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <button
              type="button"
              disabled={
                submitting !== null ||
                !checkResult.canApprove ||
                checkResult.teacherConflicts.length > 0 ||
                checkResult.targetConflicts.length > 0 ||
                (req.sessionType === "THEORY"
                  ? !selectedRoom ||
                    (checkResult.availableRooms.length === 0 && selectedRoom !== PHONG_HOC_ONLINE) ||
                    (selectedRoom === PHONG_HOC_ONLINE && !laLinkHttpsHopLe(onlineMeetingUrl))
                  : !selectedVehicleId)
              }
              onClick={() => void handleApprove()}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {submitting === "APPROVE" ? "Đang duyệt..." : "Duyệt & Tạo lịch chính thức"}
            </button>
          </div>
        </div>
      ) : null}

      {/* Khung Không duyệt kèm lý do gợi ý & tự nhập */}
      {req.status === "PENDING" && rejectOpen ? (
        <div className="mt-3 space-y-2.5 rounded-xl border border-red-200 bg-red-50/50 p-4">
          <p className="text-xs font-extrabold text-red-800">
            Lý do không duyệt (bắt buộc — sẽ gửi thông báo trực tiếp cho giáo viên)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {LY_DO_TU_CHOI_GOI_Y.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRejectReason(preset)}
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  rejectReason === preset
                    ? "border-red-500 bg-red-600 text-white"
                    : "border-red-200 bg-white text-red-700 hover:bg-red-100"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            maxLength={1000}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Chọn gợi ý phía trên hoặc nhập lý do cụ thể..."
            className="block w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-red-500 focus:outline-none"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectOpen(false)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={submitting !== null || !rejectReason.trim()}
              onClick={() => void handleReject()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <XCircle className="size-3.5" aria-hidden="true" />
              {submitting === "REJECT" ? "Đang xử lý..." : "Xác nhận không duyệt"}
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}
    </article>
  );
}

export function KhuVucDuyetDangKyLichDay({
  requests,
  compact = false,
  title = "Duyệt đăng ký lịch dạy từ Giáo viên",
}: {
  requests: TeachingScheduleRequest[];
  compact?: boolean;
  title?: string;
}) {
  const [filter, setFilter] = useState<"PENDING" | "ALL" | "APPROVED" | "REJECTED">(compact ? "PENDING" : "PENDING");
  const [feedback, setFeedback] = useState<string | null>(null);

  const pendingCount = useMemo(() => requests.filter((r) => r.status === "PENDING").length, [requests]);
  const visible = useMemo(() => {
    if (compact) return requests.filter((r) => r.status === "PENDING");
    if (filter === "ALL") return requests;
    return requests.filter((r) => r.status === filter);
  }, [requests, filter, compact]);

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${
                pendingCount > 0
                  ? "bg-amber-50 text-amber-800 ring-amber-300"
                  : "bg-slate-100 text-slate-600 ring-slate-200"
              }`}
            >
              {pendingCount} chờ duyệt
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Bấm <strong>Kiểm tra điều kiện</strong> để xem phòng trống / xe rảnh thực tế trong khung giờ đó trước khi Duyệt hoặc Không duyệt.
          </p>
        </div>

        {compact ? (
          <Link
            href="/admin/schedule-requests"
            className="text-xs font-bold text-sign underline hover:opacity-80"
          >
            Xem tất cả đơn đăng ký ({requests.length}) →
          </Link>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["PENDING", "Chờ duyệt"],
                ["APPROVED", "Đã duyệt"],
                ["REJECTED", "Không duyệt"],
                ["ALL", "Tất cả"],
              ] as const
            ).map(([k, label]) => {
              const count = k === "ALL" ? requests.length : requests.filter((r) => r.status === k).length;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    filter === k
                      ? "bg-navy text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  {label} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {feedback ? (
        <div role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {visible.length ? (
        <div className="mt-4 space-y-3">
          {visible.map((req) => (
            <TheDonDangKy key={req.id} req={req} onDone={(msg) => setFeedback(msg)} />
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500">
          {compact
            ? "Hiện không có đơn đăng ký lịch dạy nào đang chờ duyệt."
            : "Không có đơn đăng ký lịch dạy nào trong bộ lọc này."}
        </div>
      )}
    </section>
  );
}

const fmtDateTimeVn = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return formatDateTimeVn(iso);
};

export function LichSuDuyetDangKyLichDay({ requests }: { requests: TeachingScheduleRequest[] }) {
  const [statusFilter, setStatusFilter] = useState<"ALL" | "APPROVED" | "REJECTED">("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | LoaiBuoiDay>("ALL");
  const [search, setSearch] = useState("");

  const history = useMemo(() => {
    return requests
      .filter((r) => r.status === "APPROVED" || r.status === "REJECTED")
      .sort((a, b) => {
        const ta = new Date(a.reviewedAt ?? a.createdAt).getTime();
        const tb = new Date(b.reviewedAt ?? b.createdAt).getTime();
        return tb - ta;
      });
  }, [requests]);

  const approvedCount = useMemo(() => history.filter((r) => r.status === "APPROVED").length, [history]);
  const rejectedCount = useMemo(() => history.filter((r) => r.status === "REJECTED").length, [history]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && r.sessionType !== typeFilter) return false;
      if (!q) return true;
      const target =
        r.sessionType === "THEORY"
          ? `${r.class?.code ?? ""} ${r.class?.name ?? ""}`
          : `${r.enrollment?.student.user.name ?? ""} ${r.enrollment?.class?.code ?? ""}`;
      const resource = r.approvedRoom ?? r.approvedVehicle?.plate ?? "";
      return (
        String(r.id).includes(q) ||
        r.teacher.user.name.toLowerCase().includes(q) ||
        target.toLowerCase().includes(q) ||
        resource.toLowerCase().includes(q) ||
        (r.reviewNote ?? "").toLowerCase().includes(q) ||
        (r.reviewedBy?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [history, statusFilter, typeFilter, search]);

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Lịch sử duyệt đăng ký lịch dạy ({history.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Theo dõi toàn bộ các đơn đã duyệt hoặc không duyệt, kèm phòng/xe đã xếp, lý do từ chối, người duyệt và thời điểm xử lý.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm GV, học viên, lớp, biển số, lý do..."
            className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800"
          />
          <select
            aria-label="Lọc loại buổi"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "ALL" | LoaiBuoiDay)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Tất cả loại buổi</option>
            <option value="THEORY">Lý thuyết</option>
            <option value="PRACTICE">Thực hành</option>
            <option value="SA_HINH">Sa hình</option>
            <option value="DAT">Chạy DAT</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            ["ALL", `Tất cả đã xử lý (${history.length})`],
            ["APPROVED", `Đã duyệt (${approvedCount})`],
            ["REJECTED", `Không duyệt (${rejectedCount})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setStatusFilter(k)}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              statusFilter === k ? "bg-navy text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-600">
                <th className="p-2.5">Đơn / Loại buổi</th>
                <th className="p-2.5">Giáo viên &amp; Đối tượng</th>
                <th className="p-2.5">Khung giờ dạy</th>
                <th className="p-2.5">Trạng thái</th>
                <th className="p-2.5">Phòng / Xe đã xếp hoặc Lý do</th>
                <th className="p-2.5">Người duyệt &amp; Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 align-top hover:bg-slate-50/70">
                  <td className="p-2.5">
                    <div className="font-mono font-bold text-slate-800">Đơn #{r.id}</div>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${TYPE_STYLE[r.sessionType]}`}
                    >
                      {tenLoaiBuoiDay[r.sessionType]}
                    </span>
                  </td>
                  <td className="p-2.5">
                    <div className="font-bold text-slate-900">GV: {r.teacher.user.name}</div>
                    {r.sessionType === "THEORY" && r.class ? (
                      <div className="mt-0.5 text-slate-600">
                        Lớp: <strong>{r.class.code}</strong> ({r.class.name})
                      </div>
                    ) : r.enrollment ? (
                      <div className="mt-0.5 text-slate-600">
                        HV: <strong>{r.enrollment.student.user.name}</strong> · Hạng{" "}
                        {r.enrollment.registration.course.licenseClassCode} (
                        {gearbox[r.enrollment.registration.course.transmission]})
                      </div>
                    ) : null}
                    {r.teacherNote ? (
                      <div className="mt-0.5 italic text-slate-500">Ghi chú GV: {r.teacherNote}</div>
                    ) : null}
                  </td>
                  <td className="p-2.5 font-semibold text-slate-800">{slot(r.startsAt, r.endsAt)}</td>
                  <td className="p-2.5">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${STATUS_STYLE[r.status]}`}
                    >
                      {tenTrangThaiDangKyLich[r.status]}
                    </span>
                  </td>
                  <td className="p-2.5">
                    {r.status === "APPROVED" ? (
                      <div className="space-y-0.5">
                        {r.approvedRoom ? (
                          <div className="font-bold text-emerald-800">Phòng: {r.approvedRoom}</div>
                        ) : null}
                        {r.approvedVehicle ? (
                          <div className="font-bold text-emerald-800">
                            Xe: {r.approvedVehicle.plate} ({r.approvedVehicle.licenseClassCode} ·{" "}
                            {gearbox[r.approvedVehicle.transmission]})
                          </div>
                        ) : null}
                        {r.createdTheoryScheduleId ? (
                          <div className="text-slate-500">Đã tạo lịch LT #{r.createdTheoryScheduleId}</div>
                        ) : null}
                        {r.createdPracticeScheduleId ? (
                          <div className="text-slate-500">Đã tạo lịch TH #{r.createdPracticeScheduleId}</div>
                        ) : null}
                        {r.reviewNote ? <div className="text-slate-600">Ghi chú duyệt: {r.reviewNote}</div> : null}
                      </div>
                    ) : (
                      <div className="font-semibold text-red-700">
                        Lý do: {r.reviewNote || "Không có ghi chú"}
                      </div>
                    )}
                  </td>
                  <td className="p-2.5 text-slate-700">
                    <div className="font-bold">{r.reviewedBy?.name ?? "Quản trị viên"}</div>
                    <div className="mt-0.5 text-slate-500">{fmtDateTimeVn(r.reviewedAt)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500">
          Chưa có lịch sử duyệt nào khớp bộ lọc.
        </div>
      )}
    </section>
  );
}
