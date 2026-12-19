"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, Field, Form, input } from "@/components/portal/form";
import {
  type AdminDatSession,
  type DatDevice,
  type DatProvider,
  hours,
  km,
  verificationName,
} from "@/lib/dat";
import type { Vehicle } from "@/lib/practice";
import { send } from "@/lib/send";

const select = `${input} font-normal`;
const danger = "rounded-md border border-stop px-4 py-2 font-semibold text-stop";

function useRefresh() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const run = (error: string | null) => {
    setMessage(error ?? "");
    if (!error) router.refresh();
  };
  return [message, run] as const;
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="mt-4 max-w-md rounded-md border border-asphalt/20 p-4">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

// Ngừng/dùng lại và xóa (đã có dữ liệu thì API báo phải ngừng thay vì xóa)
export function HanhDongDong({ path, isActive, name }: { path: string; isActive: boolean; name: string }) {
  const [message, run] = useRefresh();
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} onClick={async () => run(await send(path, { isActive: !isActive }, "PATCH"))}>
        {isActive ? "Ngừng sử dụng" : "Dùng lại"}
      </button>
      <button
        type="button"
        className={danger}
        onClick={async () => {
          if (window.confirm(`Xóa ${name}?`)) run(await send(path, undefined, "DELETE"));
        }}
      >
        Xóa
      </button>
      <p role="status" className="w-full text-stop empty:hidden">{message}</p>
    </div>
  );
}

export function FormTaoNguon() {
  const [, run] = useRefresh();
  return (
    <Box title="Thêm nguồn dữ liệu DAT">
      <Form
        submit="Thêm"
        onSubmit={async ({ name, note }, form) => {
          const error = await send("admin/dat/providers", { name: name.trim(), ...(note ? { note } : {}) });
          if (!error) form.reset();
          run(error);
          return error;
        }}
      >
        <Field label="Tên nhà cung cấp hoặc nguồn" name="name" minLength={2} maxLength={100} />
        <Field label="Ghi chú" name="note" maxLength={500} required={false} />
      </Form>
    </Box>
  );
}

export function FormTaoThietBi({ providers, vehicles }: { providers: DatProvider[]; vehicles: Vehicle[] }) {
  const [, run] = useRefresh();
  const active = providers.filter((p) => p.isActive);
  if (!active.length) return <p className="mt-4">Cần thêm nguồn dữ liệu DAT trước khi thêm thiết bị.</p>;
  return (
    <Box title="Thêm thiết bị DAT">
      <Form
        submit="Thêm"
        onSubmit={async ({ providerId, code, vehicleId }, form) => {
          const error = await send("admin/dat/devices", {
            providerId: Number(providerId),
            code: code.trim(),
            ...(vehicleId ? { vehicleId: Number(vehicleId) } : {}),
          });
          if (!error) form.reset();
          run(error);
          return error;
        }}
      >
        <label className="block font-semibold">
          Nguồn
          <select name="providerId" className={select}>
            {active.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <Field label="Mã thiết bị (theo nhà cung cấp)" name="code" maxLength={100} autoComplete="off" />
        <VehicleSelect vehicles={vehicles} name="vehicleId" />
      </Form>
    </Box>
  );
}

function VehicleSelect({ vehicles, ...props }: { vehicles: Vehicle[] } & React.ComponentProps<"select">) {
  return (
    <label className="block font-semibold">
      Xe đang gắn
      <select className={select} {...props}>
        <option value="">Chưa gắn xe</option>
        {vehicles.map((v) => (
          <option key={v.id} value={v.id}>{v.plate}{v.isActive ? "" : " (ngừng)"}</option>
        ))}
      </select>
    </label>
  );
}

export function XeCuaThietBi({ device, vehicles }: { device: DatDevice; vehicles: Vehicle[] }) {
  const [message, run] = useRefresh();
  return (
    <>
      <VehicleSelect
        vehicles={vehicles}
        defaultValue={device.vehicleId ?? ""}
        onChange={async (e) =>
          run(await send(`admin/dat/devices/${device.id}`, { vehicleId: e.target.value ? Number(e.target.value) : null }, "PATCH"))
        }
      />
      <p role="status" className="text-stop empty:hidden">{message}</p>
    </>
  );
}

type PreviewRow = {
  line: number;
  externalRef: string | null;
  enrollmentId: number;
  studentName: string;
  vehicleId: number | null;
  startedAt: string;
  endedAt: string;
  distanceMeters: number;
  durationSeconds: number;
  nightSeconds: number | null;
  duplicate: "FILE" | "DATABASE" | null;
};
type Preview = {
  totalRows: number;
  readyRows: number;
  duplicateRows: number;
  errors: { line: number; message: string }[];
  rows: PreviewRow[];
};
type Job = { status: string; importedRows: number; duplicateRows: number; errorRows: number };

const time = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });
const SHOWN = 200;

// Gửi file dạng multipart; call() trong lib/send chỉ gửi JSON
async function postFile<T>(path: string, providerId: string, file: File): Promise<{ data: T | null; error: string | null }> {
  const body = new FormData();
  body.set("providerId", providerId);
  body.set("file", file);
  try {
    const res = await fetch(`/api/${path}`, { method: "POST", body });
    if (res.ok) return { data: (await res.json()) as T, error: null };
    if (res.status === 413) return { data: null, error: "File quá lớn (tối đa 5 MB)." };
    const { message } = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    return { data: null, error: [message].flat().join(". ") || "Không thực hiện được." };
  } catch {
    return { data: null, error: "Không kết nối được máy chủ." };
  }
}

export function FormNhap({ providers }: { providers: DatProvider[] }) {
  const router = useRouter();
  const active = providers.filter((p) => p.isActive);
  const [providerId, setProviderId] = useState(String(active[0]?.id ?? ""));
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (!active.length) return <p className="mt-4">Cần thêm nguồn dữ liệu DAT trước khi nhập file.</p>;

  const reset = () => {
    setPreview(null);
    setJob(null);
    setError(null);
  };
  const run = async (step: "preview" | "commit") => {
    if (!file) return;
    setPending(true);
    setError(null);
    if (step === "preview") {
      const { data, error } = await postFile<Preview>("admin/dat/imports/preview", providerId, file);
      setPreview(data);
      setError(error);
    } else {
      const { data, error } = await postFile<Job>("admin/dat/imports/commit", providerId, file);
      setJob(data);
      setError(error);
      if (data) {
        setPreview(null);
        router.refresh();
      }
    }
    setPending(false);
  };

  return (
    <section className="mt-6 rounded-md border border-asphalt/20 p-4" aria-label="Nhập file DAT">
      <div className="grid max-w-xl gap-4">
        <label className="block font-semibold">
          Nguồn dữ liệu
          <select className={select} value={providerId} onChange={(e) => { setProviderId(e.target.value); reset(); }}>
            {active.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <label className="block font-semibold">
          File CSV hoặc Excel (.xlsx), tối đa 5 MB
          <input
            type="file"
            accept=".csv,.xlsx"
            className={select}
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); reset(); }}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={!file || pending} onClick={() => run("preview")}>
            Xem trước
          </button>
          <button
            type="button"
            className={button}
            disabled={!preview?.readyRows || pending}
            onClick={() => {
              if (window.confirm(`Nhập ${preview?.readyRows} dòng hợp lệ? Dòng lỗi và dòng trùng sẽ bị bỏ qua.`)) run("commit");
            }}
          >
            Xác nhận nhập
          </button>
        </div>
      </div>
      <p role="alert" className="mt-3 text-stop empty:hidden">{error}</p>
      {job ? (
        <p role="status" className="mt-3 font-semibold text-go">
          Đã nhập {job.importedRows} dòng, bỏ qua {job.duplicateRows} dòng trùng, {job.errorRows} dòng lỗi.
        </p>
      ) : null}
      {preview ? <PreviewTable preview={preview} /> : null}
    </section>
  );
}

function PreviewTable({ preview: p }: { preview: Preview }) {
  return (
    <div className="mt-4">
      <p className="font-semibold">
        {p.totalRows} dòng: {p.readyRows} sẵn sàng nhập, {p.duplicateRows} trùng, {p.errors.length} lỗi.
      </p>
      {p.errors.length ? (
        <div className="mt-3 rounded-md border border-stop p-3">
          <h3 className="font-bold text-stop">Dòng lỗi (sửa file rồi xem trước lại)</h3>
          <ul className="mt-2 max-h-60 list-disc overflow-y-auto pl-5">
            {p.errors.map((e) => (
              <li key={`${e.line}-${e.message}`}>Dòng {e.line}: {e.message}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {p.rows.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b-2 border-navy">
                {["Dòng", "Mã nguồn", "Học viên", "Bắt đầu", "Kết thúc", "Quãng đường", "Thời gian", "Ban đêm", "Tình trạng"].map((h) => (
                  <th key={h} scope="col" className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {p.rows.slice(0, SHOWN).map((r) => (
                <tr key={r.line} className={`border-b border-asphalt/20 ${r.duplicate ? "text-asphalt/60" : ""}`}>
                  <td className="p-2">{r.line}</td>
                  <td className="p-2">{r.externalRef ?? "-"}</td>
                  <td className="p-2">{r.studentName} (#{r.enrollmentId})</td>
                  <td className="p-2">{time.format(new Date(r.startedAt))}</td>
                  <td className="p-2">{time.format(new Date(r.endedAt))}</td>
                  <td className="p-2">{km(r.distanceMeters)}</td>
                  <td className="p-2">{hours(r.durationSeconds)}</td>
                  <td className="p-2">{r.nightSeconds === null ? "Không có dữ liệu" : hours(r.nightSeconds)}</td>
                  <td className="p-2">
                    {r.duplicate === "DATABASE" ? "Đã nhập trước đó" : r.duplicate === "FILE" ? "Trùng dòng khác trong file" : "Sẵn sàng"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {p.rows.length > SHOWN ? <p className="mt-2 text-sm">Chỉ hiện {SHOWN} dòng đầu.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

const toIso = (local: string) => new Date(local).toISOString();

export function FormNhapTay({ enrollments, vehicles }: { enrollments: { id: number; name: string }[]; vehicles: Vehicle[] }) {
  const [, run] = useRefresh();
  return (
    <Box title="Nhập tay một phiên (không phải dữ liệu DAT chính thức)">
      <p className="mb-4 text-sm">
        Chỉ dùng khi chưa có file hoặc API. Phiên Admin nhập tay lưu nguồn &quot;Nhập tay&quot;, người nhập, mặc định
        chưa xác minh và chỉ cộng vào tiến độ sau khi được xác minh.
      </p>
      <Form
        submit="Lưu phiên nhập tay"
        onSubmit={async (d, form) => {
          const error = await send("admin/dat/sessions/manual", {
            enrollmentId: Number(d.enrollmentId),
            ...(d.vehicleId ? { vehicleId: Number(d.vehicleId) } : {}),
            startedAt: toIso(d.startedAt),
            endedAt: toIso(d.endedAt),
            distanceKm: Number(d.distanceKm),
            ...(d.durationMinutes ? { durationMinutes: Number(d.durationMinutes) } : {}),
            ...(d.nightMinutes ? { nightMinutes: Number(d.nightMinutes) } : {}),
            origin: d.origin,
          });
          if (!error) form.reset();
          run(error);
          return error;
        }}
      >
        <label className="block font-semibold">
          Học viên
          <select name="enrollmentId" className={select} required>
            {enrollments.map((e) => (
              <option key={e.id} value={e.id}>{e.name} (#{e.id})</option>
            ))}
          </select>
        </label>
        <VehicleSelect vehicles={vehicles} name="vehicleId" />
        <Field label="Bắt đầu" name="startedAt" type="datetime-local" />
        <Field label="Kết thúc" name="endedAt" type="datetime-local" />
        <Field label="Quãng đường (km)" name="distanceKm" type="number" min={0} step={0.1} />
        <Field label="Thời gian lái (phút, để trống = kết thúc - bắt đầu)" name="durationMinutes" type="number" min={1} required={false} />
        <Field label="Chạy ban đêm (phút, để trống nếu không rõ)" name="nightMinutes" type="number" min={0} required={false} />
        <Field label="Số liệu lấy từ đâu (vd sổ theo dõi, màn hình thiết bị)" name="origin" minLength={3} maxLength={500} />
      </Form>
    </Box>
  );
}

// Chỉ gửi trường đã đổi. Server ghi log điều chỉnh, không sửa dữ liệu gốc.
export function FormHieuChinh({ session: s }: { session: AdminDatSession }) {
  const [, run] = useRefresh();
  const current = {
    distanceKm: String(s.distanceMeters / 1000),
    durationMinutes: String(Math.round(s.durationSeconds / 60)),
    nightMinutes: s.nightSeconds === null ? "" : String(Math.round(s.nightSeconds / 60)),
    verification: s.verification,
  };
  return (
    <details>
      <summary className="cursor-pointer font-semibold text-sign">Điều chỉnh</summary>
      <div className="mt-3 min-w-64">
        <Form
          submit="Lưu điều chỉnh"
          onSubmit={async ({ reason, ...d }) => {
            const changed: Record<string, unknown> = {};
            if (d.distanceKm !== current.distanceKm) changed.distanceKm = Number(d.distanceKm);
            if (d.durationMinutes !== current.durationMinutes) changed.durationMinutes = Number(d.durationMinutes);
            if (d.nightMinutes !== current.nightMinutes) changed.nightMinutes = d.nightMinutes === "" ? null : Number(d.nightMinutes);
            if (d.verification !== current.verification) changed.verification = d.verification;
            if (!Object.keys(changed).length) return "Chưa thay đổi gì.";
            const error = await send(`admin/dat/sessions/${s.id}`, { ...changed, reason }, "PATCH");
            run(error);
            return error;
          }}
        >
          <Field label="Quãng đường (km)" name="distanceKm" type="number" min={0} step={0.001} defaultValue={current.distanceKm} />
          <Field label="Thời gian lái (phút)" name="durationMinutes" type="number" min={1} defaultValue={current.durationMinutes} />
          <Field label="Ban đêm (phút, trống = không có dữ liệu)" name="nightMinutes" type="number" min={0} required={false} defaultValue={current.nightMinutes} />
          <label className="block font-semibold">
            Trạng thái
            <select name="verification" className={select} defaultValue={current.verification}>
              {Object.entries(verificationName).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <Field label="Lý do điều chỉnh" name="reason" minLength={5} maxLength={500} />
        </Form>
      </div>
    </details>
  );
}
