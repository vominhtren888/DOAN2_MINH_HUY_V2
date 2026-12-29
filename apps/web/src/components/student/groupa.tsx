"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { button, input } from "@/components/portal/form";
import { type Booking, tenDatLich, when } from "@/lib/groupa";
import { call, send } from "@/lib/send";

type Course = { id: number; label: string; rate?: number | null };

const KHUNG_GIO_3_BUOI = [
  { key: "MORNING", label: "Buổi Sáng", range: "08:00 – 11:00", start: "08:00", maxHours: 3 },
  { key: "AFTERNOON", label: "Buổi Chiều", range: "13:30 – 16:30", start: "13:30", maxHours: 3 },
  { key: "EVENING", label: "Buổi Tối", range: "18:00 – 22:00", start: "18:00", maxHours: 4 },
] as const;

type SessionKey = (typeof KHUNG_GIO_3_BUOI)[number]["key"];

function vnDateStr(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function FormDatLichThem({ courses, rate }: { courses: Course[]; rate: number | null }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(courses[0]?.id ?? 0);
  const [date, setDate] = useState(() => vnDateStr(1));
  const [sessionKey, setSessionKey] = useState<SessionKey>("MORNING");
  const [hours, setHours] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const [pending, setPending] = useState(false);
  if (!courses.length) return <p className="mt-2">Chỉ đăng ký tập thêm khi đang học.</p>;
  const activeRate = courses.find((c) => c.id === selectedId)?.rate ?? rate;
  const activeSlot = KHUNG_GIO_3_BUOI.find((s) => s.key === sessionKey) ?? KHUNG_GIO_3_BUOI[0];
  const safeHours = Math.min(activeSlot.maxHours, Math.max(1, hours));
  const minDate = vnDateStr(0);
  return (
    <form
      method="post"
      className="mt-3 max-w-xl space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
        if (!date) return setError("Vui lòng chọn ngày tập mong muốn.");
        const startsAtIso = new Date(`${date}T${activeSlot.start}:00+07:00`).toISOString();
        setPending(true);
        setError(null);
        setDone("");
        const err = await send("student/extra-bookings", {
          enrollmentId: Number(data.enrollmentId),
          startsAt: startsAtIso,
          hours: safeHours,
          ...(data.note ? { note: data.note } : {}),
        });
        setPending(false);
        if (err) return setError(err);
        form.reset();
        setDate(vnDateStr(1));
        setSessionKey("MORNING");
        setHours(1);
        setDone(
          `Đã gửi đăng ký ${activeSlot.label} (${activeSlot.range}, ${safeHours} giờ, ngày ${date.split("-").reverse().join("/")}). Khi Admin duyệt và chọn xe, bạn sẽ có 15 phút để thanh toán PayOS (2.000đ demo) ngay bên dưới để hệ thống tự đưa lịch lên Thời khóa biểu.`,
        );
        router.refresh();
      }}
    >
      {courses.length > 1 ? (
        <label className="block font-semibold">
          Khóa học
          <select name="enrollmentId" value={selectedId} onChange={(e) => setSelectedId(Number(e.target.value))} className={`${input} font-normal`}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
      ) : (
        <input type="hidden" name="enrollmentId" value={courses[0].id} />
      )}
      <label className="block font-semibold">
        Ngày tập mong muốn
        <input
          name="date"
          type="date"
          required
          min={minDate}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={`${input} font-normal`}
        />
      </label>
      <fieldset className="space-y-2">
        <legend className="font-semibold text-slate-900">
          Buổi tập (bắt buộc theo 3 khung giờ dạy của trung tâm)
        </legend>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {KHUNG_GIO_3_BUOI.map((slot) => {
            const selected = slot.key === sessionKey;
            return (
              <button
                key={slot.key}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setSessionKey(slot.key);
                  setHours((prev) => Math.min(slot.maxHours, Math.max(1, prev)));
                }}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  selected
                    ? "border-sky-600 bg-sky-50 text-sky-950 ring-2 ring-sky-200"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="text-sm font-bold">{slot.label}</div>
                <div className="mt-0.5 text-xs font-semibold text-sky-700">{slot.range}</div>
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="block font-semibold">
        Số giờ tập (1 đến {activeSlot.maxHours} giờ)
        <input
          name="hours"
          type="number"
          min={1}
          max={activeSlot.maxHours}
          value={safeHours}
          onChange={(e) => setHours(Math.min(activeSlot.maxHours, Math.max(1, Number(e.target.value) || 1)))}
          className={`${input} font-normal`}
        />
      </label>
      <label className="block font-semibold">
        Ghi chú (nếu có)
        <input name="note" maxLength={500} className={`${input} font-normal`} />
      </label>
      {activeRate ? (
        <p className="text-sm font-semibold text-slate-700">
          Đã chọn: <span className="text-slate-900">{activeSlot.label} ({activeSlot.range} · {safeHours} giờ)</span> — Thành tiền niêm yết:{" "}
          <span className="text-slate-900">{(activeRate * safeHours).toLocaleString("vi-VN")}đ</span> ({activeRate.toLocaleString("vi-VN")}đ/giờ).{" "}
          <span className="text-sky-700">Phí thanh toán online PayOS: 2.000đ (mức demo).</span>
        </p>
      ) : null}
      <p role="alert" className="text-stop empty:hidden">{error}</p>
      <p role="status" className="text-go empty:hidden">{done}</p>
      <button type="submit" disabled={pending} className={`${button} w-full py-3`}>Gửi đăng ký</button>
    </form>
  );
}

function DemNguoc15Phut({ expiresAt }: { expiresAt: string }) {
  const router = useRouter();
  const [remainSec, setRemainSec] = useState<number>(() =>
    Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)),
  );

  useEffect(() => {
    const calc = () => Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
    const id = window.setInterval(() => {
      const next = calc();
      setRemainSec(next);
      if (next <= 0) {
        window.clearInterval(id);
        router.refresh();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, router]);

  if (remainSec <= 0) {
    return (
      <span className="inline-block rounded bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700">
        Hết hạn 15 phút — đang hủy đơn...
      </span>
    );
  }
  const mm = String(Math.floor(remainSec / 60)).padStart(2, "0");
  const ss = String(remainSec % 60).padStart(2, "0");
  return (
    <span suppressHydrationWarning className="inline-block rounded bg-amber-100 px-2 py-0.5 font-mono text-xs font-extrabold text-amber-900">
      Còn {mm}:{ss} để thanh toán
    </span>
  );
}

function NutThanhToanTapThem({
  bookingId,
  expiresAt,
  initialOrderCode,
  initialCheckoutUrl,
}: {
  bookingId: number;
  expiresAt?: string | null;
  initialOrderCode?: number | null;
  initialCheckoutUrl?: string | null;
}) {
  const router = useRouter();
  const [orderCode, setOrderCode] = useState<number | null>(initialOrderCode ?? null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(initialCheckoutUrl ?? null);
  const [pending, setPending] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [expired, setExpired] = useState(() => (expiresAt ? new Date(expiresAt).getTime() <= Date.now() : false));
  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function syncNow(code: number, silent = false) {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    if (!silent && mountedRef.current) {
      setSyncing(true);
      setErr(null);
      setSyncMsg("Đang kiểm tra giao dịch PayOS...");
    }
    const res = await call<{ status: string }>(`payments/payos/sync/${code}`, {});
    inFlightRef.current = false;
    if (!mountedRef.current) return false;
    if (!silent) setSyncing(false);
    if (res.error !== null) {
      if (!silent) setErr(res.error);
      return false;
    }
    if (res.data.status === "PAID") {
      setSyncMsg("Thanh toán PayOS thành công! Đang cập nhật Thời khóa biểu cho Học viên & Giáo viên...");
      router.refresh();
      return true;
    }
    if (!silent) {
      setSyncMsg("Chưa ghi nhận tiền về. Nếu bạn vừa chuyển khoản, đợi 3–5 giây hệ thống sẽ tự cập nhật.");
    }
    return false;
  }

  // Tự động kiểm tra trạng thái PayOS mỗi 4 giây khi đã có mã đơn để tự cập nhật TKB ngay sau khi chuyển khoản
  useEffect(() => {
    if (!orderCode || expired) return;
    let stopped = false;
    const id = window.setInterval(async () => {
      if (stopped || !mountedRef.current) return;
      if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
        setExpired(true);
        stopped = true;
        window.clearInterval(id);
        return;
      }
      const paid = await syncNow(orderCode, true);
      if (paid) {
        stopped = true;
        window.clearInterval(id);
      }
    }, 4000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, [orderCode, expired, expiresAt]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handlePay() {
    if (checkoutUrl) {
      window.open(checkoutUrl, "_blank", "noopener,noreferrer");
      return;
    }
    setPending(true);
    setErr(null);
    const res = await call<{ orderCode?: number; checkoutUrl?: string }>(`student/extra-bookings/${bookingId}/payos`, {});
    setPending(false);
    if (res.error !== null) {
      setErr(res.error);
      return;
    }
    if (res.data?.orderCode) setOrderCode(res.data.orderCode);
    if (res.data?.checkoutUrl) {
      setCheckoutUrl(res.data.checkoutUrl);
      window.open(res.data.checkoutUrl, "_blank", "noopener,noreferrer");
    } else {
      setErr("Không nhận được đường dẫn thanh toán PayOS.");
    }
  }

  return (
    <div className="mt-2 space-y-2">
      {orderCode ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded bg-sky-100 px-2 py-0.5 font-mono font-bold text-sky-900">
            Mã thanh toán PayOS: #{orderCode}
          </span>
          <span className="text-[11px] font-medium text-emerald-700">● Đang tự động chờ tiền về...</span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending || expired}
          onClick={() => void handlePay()}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0279b8] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending
            ? "Đang tạo mã VietQR PayOS..."
            : checkoutUrl
              ? "Mở mã QR PayOS (2.000đ)"
              : "Lấy mã QR PayOS (2.000đ)"}
        </button>
        {orderCode ? (
          <button
            type="button"
            disabled={syncing || expired}
            onClick={() => void syncNow(orderCode, false)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {syncing ? "Đang đối soát..." : "Đã chuyển khoản — Cập nhật TKB"}
          </button>
        ) : null}
      </div>
      {syncMsg ? <p className="text-xs font-semibold text-emerald-700">{syncMsg}</p> : null}
      {err ? <p className="text-xs font-semibold text-rose-700">{err}</p> : null}
    </div>
  );
}

export function DoiSoatTapThem({ orderCode, cancelled }: { orderCode?: string; cancelled?: boolean }) {
  const router = useRouter();
  const code = Number(orderCode);
  const validCode = Number.isSafeInteger(code) && code > 0;
  const [state, setState] = useState<"idle" | "checking" | "paid" | "cancelled" | "pending" | "error">(() => {
    if (!validCode) return "idle";
    return cancelled ? "cancelled" : "checking";
  });
  const [msg, setMsg] = useState(() => {
    if (!validCode) return "";
    if (cancelled) {
      return "Bạn chưa hoàn tất thanh toán PayOS. Đơn tập thêm vẫn giữ trong thời gian đếm ngược 15 phút — bạn có thể bấm Thanh toán PayOS lại bên dưới.";
    }
    return "Đang xác nhận giao dịch PayOS và cập nhật Thời khóa biểu...";
  });

  useEffect(() => {
    if (!validCode || cancelled) return;

    let alive = true;

    (async () => {
      const res = await call<{ status: string }>(`payments/payos/sync/${code}`, {});
      if (!alive) return;
      if (res.error !== null) {
        setState("error");
        setMsg(res.error);
        return;
      }
      if (res.data.status === "PAID") {
        setState("paid");
        setMsg("Thanh toán PayOS 2.000đ thành công! Lịch tập thêm sa hình đã được đưa lên Thời khóa biểu.");
        router.refresh();
      } else {
        setState("pending");
        setMsg("PayOS đang xử lý giao dịch. Nếu đã chuyển khoản, vui lòng đợi vài giây rồi tải lại trang.");
      }
    })();

    return () => {
      alive = false;
    };
  }, [code, validCode, cancelled, router]);

  if (!orderCode || state === "idle") return null;

  const boxClass =
    state === "paid"
      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
      : state === "error"
        ? "border-rose-300 bg-rose-50 text-rose-800"
        : "border-amber-300 bg-amber-50 text-amber-900";

  return (
    <div role="status" className={`rounded-xl border p-4 text-sm font-semibold ${boxClass}`}>
      <p>{msg}</p>
      {state === "paid" ? (
        <p className="mt-2">
          <Link href="/student/schedule" className="font-bold text-emerald-800 underline">
            Mở Thời khóa biểu ngay →
          </Link>
        </p>
      ) : null}
    </div>
  );
}

export function DanhSachDatLich({ rows }: { rows: Booking[] }) {
  if (!rows.length) return <p className="mt-3 text-sm text-slate-500">Chưa có đơn đăng ký chạy thêm giờ sa hình nào.</p>;
  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <tr>
            <th scope="col" className="px-4 py-2.5">Thời gian đăng ký</th>
            <th scope="col" className="px-4 py-2.5">Số giờ</th>
            <th scope="col" className="px-4 py-2.5">Phí PayOS</th>
            <th scope="col" className="px-4 py-2.5">Trạng thái</th>
            <th scope="col" className="px-4 py-2.5">Thanh toán / Phản hồi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((b) => (
            <tr key={b.id} className="align-top hover:bg-slate-50/70">
              <td className="px-4 py-3 font-medium text-slate-900">{when(b.startsAt)}</td>
              <td className="px-4 py-3">{b.hours} giờ</td>
              <td className="px-4 py-3">
                <div className="font-bold text-sky-700">2.000đ</div>
                <div className="text-[11px] text-slate-500">Demo (niêm yết {b.amount.toLocaleString("vi-VN")}đ)</div>
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    b.status === "APPROVED"
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : b.status === "AWAITING_PAYMENT"
                        ? "bg-sky-50 text-sky-800 ring-1 ring-sky-300"
                        : b.status === "REJECTED"
                          ? "bg-red-50 text-red-700 ring-1 ring-red-200"
                          : b.status === "CANCELLED"
                            ? "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                            : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                  }`}
                >
                  {tenDatLich[b.status]}
                </span>
                {b.vehicle ? <div className="mt-1 text-xs font-medium text-slate-600">Xe {b.vehicle.plate}</div> : null}
              </td>
              <td className="px-4 py-3 text-xs text-slate-600">
                {b.studentNote ? <p>Ghi chú: {b.studentNote}</p> : null}
                {b.reviewNote ? <p className="font-medium text-slate-800">Admin: {b.reviewNote}</p> : null}
                {b.status === "AWAITING_PAYMENT" ? (
                  <div className="mt-1 space-y-1.5">
                    {b.paymentExpiresAt ? <DemNguoc15Phut expiresAt={b.paymentExpiresAt} /> : null}
                    <NutThanhToanTapThem
                      bookingId={b.id}
                      expiresAt={b.paymentExpiresAt}
                      initialOrderCode={b.paymentOrderCode}
                      initialCheckoutUrl={b.paymentCheckoutUrl}
                    />
                    <p className="text-[11px] text-slate-500">
                      Chuyển khoản thành công hệ thống sẽ tự động cập nhật Thời khóa biểu cho cả Học viên và Giáo viên; quá 15 phút đơn tự động hủy.
                    </p>
                  </div>
                ) : b.status === "APPROVED" ? (
                  <p className="mt-1 font-semibold text-emerald-700">
                    Thanh toán thành công · Đã đưa lên{" "}
                    <Link href="/student/schedule" className="underline">
                      Thời khóa biểu
                    </Link>
                  </p>
                ) : b.status === "PENDING" ? (
                  <p className="text-amber-700">Đang chờ Admin duyệt &amp; chọn xe</p>
                ) : null}
                {!b.studentNote && !b.reviewNote && b.status !== "APPROVED" && b.status !== "PENDING" && b.status !== "AWAITING_PAYMENT" ? "—" : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
