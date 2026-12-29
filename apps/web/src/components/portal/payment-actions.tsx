"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { type FeeSummary, vnd } from "@/lib/payments";
import { call, send } from "@/lib/send";
import { button, Field, Form, input } from "./form";

type Option = "FULL";
type Link = { orderCode: number; amount: number; checkoutUrl: string };

export function NutIn() {
  return (
    <button type="button" className={`${button} print:hidden`} onClick={() => window.print()}>
      In biên nhận
    </button>
  );
}

// Quy định trung tâm: đóng toàn bộ học phí một lần duy nhất (không chia đợt)
const choices = (fee: FeeSummary) => {
  if (fee.debt <= 0) return [];
  return [{ option: "FULL" as const, label: `Thanh toán toàn bộ học phí: ${vnd(fee.debt)}` }];
};

// Học viên: tạo link PayOS rồi chuyển sang trang thanh toán VietQR của PayOS
export function NutThanhToan({ fee }: { fee: FeeSummary }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const options = choices(fee);
  if (!options.length) return null;
  const pay = async (option: Option) => {
    setPending(true);
    setError(null);
    const { data, error } = await call<Link>("payments/payos", { registrationId: fee.id, option });
    if (data) window.location.assign(data.checkoutUrl);
    else {
      setError(error);
      setPending(false);
    }
  };
  return (
    <div className="mt-4">
      <p className="font-semibold">Thanh toán online qua VietQR (PayOS)</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.option} type="button" className={button} disabled={pending} onClick={() => pay(o.option)}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm">
        Trạng thái chỉ chuyển sang &quot;Đã thanh toán&quot; khi trung tâm nhận được xác nhận từ PayOS.
      </p>
      <p role="alert" className="mt-2 text-stop empty:hidden">{error}</p>
    </div>
  );
}

// Admin: ghi nhận thu toàn bộ học phí tại trung tâm hoặc tạo link PayOS gửi học viên
export function HanhDongThuTien({ fee }: { fee: FeeSummary }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  if (fee.debt <= 0) return <span className="text-go">Đã đóng đủ</span>;

  const payos = async () => {
    setPending(true);
    const { data, error } = await call<Link>("admin/payments/payos", { registrationId: fee.id, option: "FULL" });
    setLink(data?.checkoutUrl ?? null);
    setMessage(error ? { text: error, error: true } : null);
    setPending(false);
    if (data) router.refresh();
  };
  return (
    <div className="space-y-2">
      <p className={`text-sm font-semibold ${fee.activated ? "text-go" : "text-stop"}`}>
        {fee.activated ? "Đã kích hoạt" : `Chờ kích hoạt: cần đóng toàn bộ học phí (còn ${vnd(fee.debt)})`}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => setOpen(!open)} aria-expanded={open}>
          Ghi nhận thu học phí
        </button>
        <button
          type="button"
          className="rounded-md border border-sign px-4 py-2 font-semibold text-sign disabled:opacity-60"
          disabled={pending}
          onClick={payos}
        >
          Tạo link PayOS ({vnd(fee.debt)})
        </button>
      </div>
      {open ? (
        <Form
          submit="Lưu phiếu thu"
          onSubmit={async (d) => {
            const amount = Number(d.amount);
            if (!window.confirm(`Ghi nhận ${fee.fullName} đã đóng ${vnd(amount)}?`)) return null;
            const error = await send("admin/payments/cash", {
              registrationId: fee.id,
              option: "FULL",
              amount,
              method: d.method,
              ...(d.receiptCode ? { receiptCode: d.receiptCode } : {}),
              ...(d.paidDate ? { paidDate: d.paidDate } : {}),
              ...(d.note ? { note: d.note } : {}),
            });
            if (!error) {
              setOpen(false);
              setMessage({ text: "Đã ghi nhận.", error: false });
              router.refresh();
            }
            return error;
          }}
        >
          <p className="text-sm">Cần đóng toàn bộ học phí: <strong>{vnd(fee.debt)}</strong>.</p>
          <Field label="Số tiền (đ)" name="amount" type="number" min={1000} max={fee.debt} step={1000} defaultValue={fee.debt} />
          <label className="block font-semibold">
            Phương thức
            <select name="method" className={`${input} font-normal`} defaultValue="TIEN_MAT">
              <option value="TIEN_MAT">Tiền mặt</option>
              <option value="CHUYEN_KHOAN">Chuyển khoản</option>
            </select>
          </label>
          <Field label="Mã phiếu thu (nếu có)" name="receiptCode" required={false} maxLength={50} />
          <Field label="Ngày thu (mặc định hôm nay)" name="paidDate" type="date" required={false} />
          <Field label="Ghi chú" name="note" required={false} maxLength={500} />
        </Form>
      ) : null}
      {link ? (
        <p className="break-all text-sm">
          Gửi link cho học viên (hết hạn sau 15 phút): <a href={link} className="text-sign underline">{link}</a>
        </p>
      ) : null}
      <p role="status" className={`text-sm empty:hidden ${message?.error ? "text-stop" : "text-go"}`}>{message?.text}</p>
    </div>
  );
}

// Hủy phiếu thu tại quầy (nhập nhầm): bắt buộc lý do, dòng thu vẫn được giữ trong lịch sử
export function NutHuyPhieuThu({ paymentId }: { paymentId: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        className="ml-2 text-stop underline"
        onClick={async () => {
          const reason = window.prompt("Lý do hủy phiếu thu (bắt buộc):")?.trim();
          if (!reason) return;
          const err = await send(`admin/payments/cash/${paymentId}/cancel`, { reason });
          setError(err);
          if (!err) router.refresh();
        }}
      >
        hủy phiếu
      </button>
      <span role="alert" className="text-stop empty:hidden">{error}</span>
    </>
  );
}

// Trang kết quả: đọc lại trạng thái từ database mỗi 5 giây, tối đa 2 phút
export function TuTaiLai() {
  const router = useRouter();
  useEffect(() => {
    let count = 0;
    const timer = setInterval(() => {
      if (++count > 24) clearInterval(timer);
      else router.refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

// Đối soát chủ động: hỏi PayOS qua API (webhook không cần tới được máy chủ, vd chạy localhost).
// tuDong: tự hỏi ngay rồi lặp mỗi 5 giây, tối đa 2 phút. Khi PayOS báo đã trả thì làm mới trang để gỡ khóa kích hoạt.
export function NutDoiSoat({ orderCode, tuDong = false }: { orderCode: number; tuDong?: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [pending, setPending] = useState(false);
  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const check = useCallback(async (signal?: AbortSignal) => {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    if (mountedRef.current) setPending(true);
    const { data, error } = await call<{ status: string }>(`payments/payos/sync/${orderCode}`, undefined, "POST", signal);
    inFlightRef.current = false;
    if (!mountedRef.current || signal?.aborted) return false;
    setPending(false);
    if (!data) {
      setMessage({ text: error ?? "Không kiểm tra được.", error: true });
      return false;
    }
    if (data.status === "PAID") {
      setMessage({ text: "Đã nhận được thanh toán, đang mở khóa các chức năng học tập.", error: false });
      router.refresh();
      return true;
    }
    setMessage({ text: "PayOS chưa ghi nhận thanh toán cho giao dịch này.", error: false });
    return false;
  }, [orderCode, router]);

  useEffect(() => {
    if (!tuDong) return;
    let stop = false;
    let count = 0;
    let timerId: number | null = null;
    const controller = new AbortController();

    const loop = async () => {
      while (!stop && mountedRef.current && count++ < 24) {
        if (await check(controller.signal)) return;
        if (stop || !mountedRef.current) return;
        await new Promise<void>((resolve) => {
          timerId = window.setTimeout(() => {
            timerId = null;
            resolve();
          }, 5000);
        });
      }
    };
    void loop();
    return () => {
      stop = true;
      controller.abort();
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [tuDong, check]);
  return (
    <div className="mt-4">
      <button type="button" className={button} disabled={pending} onClick={() => void check()}>
        {pending ? "Đang kiểm tra..." : "Kiểm tra / Cập nhật thanh toán"}
      </button>
      <p role="status" className={`mt-2 text-sm empty:hidden ${message?.error ? "text-stop" : ""}`}>{message?.text}</p>
    </div>
  );
}
