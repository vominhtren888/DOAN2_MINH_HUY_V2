"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, UserPlus } from "lucide-react";

export type OpenCourseOption = {
  id: number;
  code: string;
  name: string;
  licenseClassCode: string;
  transmission: "AUTO" | "MANUAL";
  maxSlots: number;
  enrolledCount: number;
  status: string;
};

export function TaoHocVienPanel({ openCourses }: { openCourses: OpenCourseOption[] }) {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("MinhHuy@2026");
  const [licenseClassCode, setLicenseClassCode] = useState<"B" | "C1">("B");
  const [transmission, setTransmission] = useState<"AUTO" | "MANUAL">("MANUAL");
  const [classId, setClassId] = useState("");
  const [paidNow, setPaidNow] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const matchingCourses = openCourses.filter(
    (c) =>
      c.licenseClassCode === licenseClassCode &&
      c.transmission === transmission &&
      (c.status === "OPEN" || c.status === "IN_PROGRESS"),
  );

  async function handleManualSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
          licenseClassCode,
          transmission: licenseClassCode === "C1" ? "MANUAL" : transmission,
          classId: classId ? Number(classId) : null,
          paidNow,
        }),
      });
      const json = (await res.json()) as { message?: string; code?: string; email?: string; password?: string };
      if (!res.ok) {
        setError(json.message ?? "Không tạo được tài khoản học viên.");
        return;
      }
      setSuccess(
        `Đã tạo học viên ${fullName} (Mã hồ sơ ${json.code}, Email: ${json.email}, Mật khẩu: ${json.password}).`,
      );
      setFullName("");
      setEmail("");
      setPhone("");
      setClassId("");
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="border-b border-slate-100 pb-3">
        <h2 className="text-base font-extrabold text-slate-900">Thêm tài khoản Học viên mới</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Tạo trực tiếp tài khoản học viên mới, gán khóa học và tùy chọn đánh dấu đã đóng học phí để kích hoạt ngay BR-27.
        </p>
      </div>

      <form onSubmit={handleManualSubmit} className="mt-4 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-bold text-slate-700">
            Họ và tên <span className="text-red-600">*</span>
            <input
              type="text"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn Minh"
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Email đăng nhập <span className="text-red-600">*</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hv.ten@gmail.com"
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Số điện thoại (10 số) <span className="text-red-600">*</span>
            <input
              type="tel"
              required
              pattern="0[0-9]{9}"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0912345678"
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Mật khẩu (≥ 8 ký tự)
            <input
              type="text"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-xs font-bold text-slate-700">
            Hạng GPLX
            <select
              value={licenseClassCode}
              onChange={(e) => {
                const v = e.target.value as "B" | "C1";
                setLicenseClassCode(v);
                if (v === "C1") setTransmission("MANUAL");
                setClassId("");
              }}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            >
              <option value="B">Hạng B</option>
              <option value="C1">Hạng C1</option>
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Hộp số
            <select
              value={licenseClassCode === "C1" ? "MANUAL" : transmission}
              disabled={licenseClassCode === "C1"}
              onChange={(e) => {
                setTransmission(e.target.value as "AUTO" | "MANUAL");
                setClassId("");
              }}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal disabled:bg-slate-100"
            >
              <option value="MANUAL">Số sàn</option>
              <option value="AUTO">Số tự động</option>
            </select>
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Xếp vào khóa học (tùy chọn)
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            >
              <option value="">Chưa xếp khóa ngay</option>
              {matchingCourses.map((c) => (
                <option key={c.id} value={c.id} disabled={c.enrolledCount >= c.maxSlots}>
                  {c.code} — {c.name} ({c.enrolledCount}/{c.maxSlots} slot)
                  {c.enrolledCount >= c.maxSlots ? " [ĐỦ CHỈ TIÊU]" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={paidNow}
            onChange={(e) => setPaidNow(e.target.checked)}
            className="size-4"
          />
          Đánh dấu đã đóng học phí để kích hoạt tài khoản học tập ngay (BR-27)
        </label>

        {error ? (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}
        {success ? (
          <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0279b8] px-4 py-2 text-sm font-bold text-white hover:opacity-95 disabled:opacity-50"
        >
          <UserPlus className="size-4" aria-hidden="true" />
          {submitting ? "Đang tạo học viên..." : "Tạo tài khoản học viên"}
        </button>
      </form>
    </section>
  );
}
