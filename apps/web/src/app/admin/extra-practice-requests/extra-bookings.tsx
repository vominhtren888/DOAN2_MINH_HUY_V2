"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, Car, CheckCircle2, SearchCheck, UserCheck, XCircle } from "lucide-react";
import { gearbox } from "@/lib/format";
import { type DatLichQuanTri, type CanhBaoBan, tenLichRanh, tenDatLich, when } from "@/lib/groupa";
import { call } from "@/lib/send";
import {
  LY_DO_TU_CHOI_GOI_Y,
  type PracticeAvailabilityCheckResult,
} from "@/lib/teaching-schedule-requests";

export const DanhSachLichBan = ({ rows }: { rows: CanhBaoBan[] }) => (
  <ul className="mt-2 list-disc pl-5">
    {rows.map((b) => (
      <li key={b.id}>
        {tenLichRanh[b.type]}: {when(b.startsAt)} đến {when(b.endsAt)}
        {b.note ? ` (${b.note})` : ""}
      </li>
    ))}
  </ul>
);

// Duyệt đơn đăng ký thêm giờ sa hình (Học viên): kiểm tra điều kiện thời gian thực,
// cho chọn bất kỳ giáo viên rảnh đi theo chạy sa hình & lọc xe rảnh đúng hạng/hộp số
export function DuyetDatLich({ b }: { b: DatLichQuanTri }) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [checkData, setCheckData] = useState<PracticeAvailabilityCheckResult | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(b.teacher ? String(b.teacher.id) : "");
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(b.vehicle ? String(b.vehicle.id) : "");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warn, setWarn] = useState<CanhBaoBan[]>([]);

  async function handleCheck(keepError = false) {
    setChecking(true);
    if (!keepError) setError(null);
    const res = await call<PracticeAvailabilityCheckResult>(`admin/extra-bookings/${b.id}/check`, undefined, "GET");
    setChecking(false);
    if (res.error !== null) {
      setError(res.error);
      return;
    }
    setCheckData(res.data);
    setSelectedTeacherId((prev) =>
      prev && res.data.availableTeachers.some((t) => String(t.id) === prev)
        ? prev
        : res.data.availableTeachers[0]
          ? String(res.data.availableTeachers[0].id)
          : "",
    );
    setSelectedVehicleId((prev) =>
      prev && res.data.availableVehicles.some((v) => String(v.id) === prev)
        ? prev
        : res.data.availableVehicles[0]
          ? String(res.data.availableVehicles[0].id)
          : "",
    );
    if (res.data.availableVehicles.length === 0) {
      setRejectOpen(true);
      setRejectReason("Hết xe tập lái khung giờ này");
    } else if (res.data.availableTeachers.length === 0) {
      setRejectOpen(true);
      setRejectReason("Trùng lịch giáo viên");
    }
  }

  async function handleApprove() {
    if (!selectedTeacherId) {
      setError("Vui lòng chọn giáo viên rảnh đi theo chạy sa hình trước khi duyệt.");
      return;
    }
    if (!selectedVehicleId) {
      setError("Vui lòng kiểm tra điều kiện và chọn xe tập lái rảnh trước khi duyệt.");
      return;
    }
    setPending(true);
    setError(null);
    const res = await call<{ teacherBusyWarnings: CanhBaoBan[] }>(`admin/extra-bookings/${b.id}/review`, {
      status: "APPROVED",
      teacherId: Number(selectedTeacherId),
      vehicleId: Number(selectedVehicleId),
    });
    setPending(false);
    if (res.error !== null) {
      setError(res.error);
      void handleCheck(true);
      return;
    }
    if (res.data.teacherBusyWarnings?.length) {
      setWarn(res.data.teacherBusyWarnings);
    } else {
      router.refresh();
    }
  }

  async function handleReject() {
    if (!rejectReason.trim()) {
      setError("Vui lòng chọn hoặc nhập lý do không duyệt.");
      return;
    }
    setPending(true);
    setError(null);
    const res = await call<{ teacherBusyWarnings: CanhBaoBan[] }>(`admin/extra-bookings/${b.id}/review`, {
      status: "REJECTED",
      note: rejectReason.trim(),
    });
    setPending(false);
    if (res.error !== null) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  if (b.status !== "PENDING") {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 font-bold ${
            b.status === "APPROVED"
              ? "bg-emerald-100 text-emerald-800"
              : b.status === "AWAITING_PAYMENT"
                ? "bg-sky-100 text-sky-800"
                : b.status === "CANCELLED"
                  ? "bg-slate-200 text-slate-700"
                  : "bg-red-100 text-red-700"
          }`}
        >
          {tenDatLich[b.status]}
        </span>
        {b.vehicle ? <span className="font-semibold text-slate-700">Xe: {b.vehicle.plate}</span> : null}
        {b.status === "AWAITING_PAYMENT" && b.paymentOrderCode ? (
          <span className="rounded bg-sky-50 px-2 py-0.5 font-mono font-bold text-sky-900 ring-1 ring-sky-200">
            Mã PayOS: #{b.paymentOrderCode}
          </span>
        ) : null}
        {b.status === "AWAITING_PAYMENT" && b.paymentExpiresAt ? (
          <span className="font-semibold text-amber-800">
            Hạn PayOS 2.000đ: {when(b.paymentExpiresAt)}
          </span>
        ) : null}
        {b.reviewNote ? <span className="text-slate-600">({b.reviewNote})</span> : null}
      </div>
    );
  }

  const noTeacher = Boolean(checkData && checkData.availableTeachers.length === 0);
  const noVehicle = Boolean(checkData && checkData.availableVehicles.length === 0);
  const canApprove = Boolean(
    checkData &&
      checkData.blockReasons.length === 0 &&
      checkData.studentConflicts.length === 0 &&
      checkData.availableTeachers.length > 0 &&
      checkData.availableVehicles.length > 0 &&
      selectedTeacherId &&
      selectedVehicleId,
  );

  return (
    <div className="space-y-3">
      {!warn.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={checking || pending}
            onClick={() => void handleCheck()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-3.5 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
          >
            <SearchCheck className="size-4" />
            {checking ? "Đang kiểm tra..." : checkData ? "Kiểm tra lại điều kiện" : "Kiểm tra điều kiện"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setRejectOpen((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
          >
            <XCircle className="size-4" />
            Không duyệt
          </button>
        </div>
      ) : null}

      {checkData ? (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
          {checkData.blockReasons.length > 0 || checkData.studentConflicts.length > 0 ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-800">
              <div className="font-bold">Chưa đủ điều kiện duyệt:</div>
              <ul className="mt-1 list-disc pl-4">
                {checkData.blockReasons.map((r, i) => (
                  <li key={`br-${i}`}>{r}</li>
                ))}
                {checkData.studentConflicts.map((c, i) => (
                  <li key={`sc-${i}`}>{c}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {noTeacher ? (
            <div role="alert" className="rounded-lg border-2 border-red-300 bg-red-50 p-3 font-bold text-red-800">
              <div className="flex items-center gap-1.5 text-sm">
                <AlertTriangle className="size-4 shrink-0" />
                Không có giáo viên rảnh trong khung giờ này
              </div>
              <p className="mt-1 font-normal">
                Nút Duyệt đã bị khóa. Hãy xác nhận <strong>Không duyệt</strong> ở khung bên dưới.
              </p>
            </div>
          ) : null}

          <div>
            <p className="flex items-center gap-1.5 font-bold text-slate-800">
              <UserCheck className="size-3.5 text-sky-700" />
              Chọn giáo viên đi theo chạy sa hình (không bắt buộc GV phụ trách) —{" "}
              {checkData.availableTeachers.length}/{checkData.teachers.length} GV rảnh:
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {checkData.teachers.map((t) => (
                <label
                  key={t.id}
                  className={`flex flex-col rounded-lg border-2 p-2 transition ${
                    !t.available
                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                      : selectedTeacherId === String(t.id)
                        ? "cursor-pointer border-sky-500 bg-sky-50 text-sky-950"
                        : "cursor-pointer border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <span className="flex flex-wrap items-center gap-1.5 font-bold">
                    <input
                      type="radio"
                      name={`extra-teacher-${b.id}`}
                      disabled={!t.available}
                      checked={selectedTeacherId === String(t.id)}
                      onChange={() => setSelectedTeacherId(String(t.id))}
                    />
                    <span>{t.name}</span>
                    {t.isAssigned ? (
                      <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                        GV phụ trách
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`mt-0.5 text-[11px] ${
                      !t.available ? "text-red-600" : t.warningReason ? "text-amber-700" : "text-emerald-700"
                    }`}
                  >
                    {!t.available ? t.busyReason ?? "Đang bận" : t.warningReason ?? "Rảnh"}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {noVehicle ? (
            <div role="alert" className="rounded-lg border-2 border-red-300 bg-red-50 p-3 font-bold text-red-800">
              <div className="flex items-center gap-1.5 text-sm">
                <AlertTriangle className="size-4 shrink-0" />
                Hết xe tập lái rảnh (hạng {checkData.licenseClassCode} · {gearbox[checkData.transmission]}) trong khung giờ này
              </div>
              <p className="mt-1 font-normal">
                Nút Duyệt đã bị khóa. Hãy xác nhận <strong>Không duyệt</strong> ở khung bên dưới (đã điền sẵn lý do).
              </p>
            </div>
          ) : null}

          <div>
            <p className="flex items-center gap-1.5 font-bold text-slate-800">
              <Car className="size-3.5 text-emerald-700" />
              Chọn xe tập lái rảnh khớp hạng {checkData.licenseClassCode} ({gearbox[checkData.transmission]}) —{" "}
              {checkData.availableVehicles.length}/{checkData.vehicles.length} xe rảnh:
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {checkData.vehicles.map((v) => (
                <label
                  key={v.id}
                  className={`flex flex-col rounded-lg border-2 p-2 transition ${
                    !v.available
                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                      : selectedVehicleId === String(v.id)
                        ? "cursor-pointer border-emerald-500 bg-emerald-50 text-emerald-950"
                        : "cursor-pointer border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-bold">
                    <input
                      type="radio"
                      name={`extra-veh-${b.id}`}
                      disabled={!v.available}
                      checked={selectedVehicleId === String(v.id)}
                      onChange={() => setSelectedVehicleId(String(v.id))}
                    />
                    {v.plate}
                  </span>
                  <span className={`mt-0.5 text-[11px] ${v.available ? "text-emerald-700" : "text-red-600"}`}>
                    {v.available ? "Rảnh" : v.busyReason ?? "Đang bận"}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-2">
            <button
              type="button"
              disabled={pending || !canApprove}
              onClick={() => void handleApprove()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCircle2 className="size-4" />
              {pending ? "Đang duyệt..." : "Duyệt & Tạo lịch Sa hình"}
            </button>
          </div>
        </div>
      ) : null}

      {rejectOpen ? (
        <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-3.5 text-xs">
          <p className="font-extrabold text-red-800">Lý do không duyệt (bắt buộc — gửi thông báo cho học viên):</p>
          <div className="flex flex-wrap gap-1.5">
            {LY_DO_TU_CHOI_GOI_Y.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRejectReason(preset)}
                className={`cursor-pointer rounded-full border px-2.5 py-1 font-semibold ${
                  rejectReason === preset
                    ? "border-red-600 bg-red-600 text-white"
                    : "border-red-200 bg-white text-red-700 hover:bg-red-100"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Chọn gợi ý hoặc nhập lý do cụ thể..."
            className="w-full rounded-lg border border-red-200 bg-white p-2 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectOpen(false)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={pending || !rejectReason.trim()}
              onClick={() => void handleReject()}
              className="cursor-pointer rounded-lg bg-red-600 px-4 py-1.5 font-bold text-white hover:bg-red-700 disabled:opacity-50"
            >
              Xác nhận không duyệt
            </button>
          </div>
        </div>
      ) : null}

      {warn.length ? (
        <div role="alert" className="rounded-md border-2 border-marking bg-marking/20 p-2 text-xs">
          <p className="font-bold">Đã duyệt, lưu ý giáo viên có báo bận trùng giờ:</p>
          <DanhSachLichBan rows={warn} />
          <button
            type="button"
            className="mt-2 cursor-pointer font-semibold text-sign underline"
            onClick={() => {
              setWarn([]);
              router.refresh();
            }}
          >
            Đã xem
          </button>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
