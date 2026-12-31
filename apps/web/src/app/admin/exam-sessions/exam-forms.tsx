"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, input } from "@/components/portal/form";
import { type LoaiKyThi, tenLoaiKyThi, type DangKyThi, type KetQuaThi, tenKetQua } from "@/lib/groupa";
import { send } from "@/lib/send";

const field = `${input} font-normal`;
export const DIA_DIEM_SAT_HACH_MAC_DINH = "Trung tâm sát hạch lái xe Khang Minh Cà Mau";

function useAct() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const act = async (request: Promise<string | null>) => {
    setError(null);
    const err = await request;
    if (err) setError(err);
    else router.refresh();
    return err;
  };
  return { error, act };
}

// 1. Tạo kỳ thi theo Khóa học (đảm bảo Thi sát hạch cách Thi tốt nghiệp đúng 14 ngày; tự gửi thông báo lịch thi cho học viên trong khóa)
export type KhoaHocKyThi = {
  id: number;
  code: string;
  name: string;
  licenseClassCode: string;
};

export function FormKyThi({ courses }: { courses: KhoaHocKyThi[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string>("");
  const [pending, setPending] = useState(false);
  const [kind, setKind] = useState<LoaiKyThi>("GRADUATION");
  const [classId, setClassId] = useState<string>(courses[0] ? String(courses[0].id) : "");
  const [location, setLocation] = useState("");
  const selectedCourse = courses.find((c) => String(c.id) === classId) ?? null;

  return (
    <details className="max-w-2xl rounded-xl border border-slate-200 bg-white p-4 shadow-sm" open>
      <summary className="cursor-pointer font-extrabold text-slate-900">Tạo kỳ thi mới theo khóa học</summary>
      <form
        method="post"
        className="mt-4 grid gap-3 sm:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
          if (!selectedCourse) {
            setError("Vui lòng chọn khóa học cho kỳ thi.");
            return;
          }
          setError(null);
          setDone("");
          setPending(true);
          const vn = (v: string) => `${v}T00:00:00Z`;
          const trimmedLocation = location.trim();
          const err = await send("admin/exam-sessions", {
            kind,
            classId: selectedCourse.id,
            licenseClassCode: selectedCourse.licenseClassCode,
            examDate: vn(d.examDate),
            ...(trimmedLocation ? { location: trimmedLocation } : {}),
            ...(d.note ? { note: d.note } : {}),
          });
          setPending(false);
          if (err) return setError(err);
          form.reset();
          setKind("GRADUATION");
          setLocation("");
          setDone(
            `Đã tạo kỳ ${tenLoaiKyThi[kind]} cho khóa ${selectedCourse.code} và gửi thông báo lịch thi tới toàn bộ học viên trong khóa (và hiển thị trên Thời khóa biểu giáo viên phụ trách).`,
          );
          router.refresh();
        }}
      >
        <label className="block text-sm font-semibold">
          Loại kỳ thi
          <select
            name="kind"
            value={kind}
            onChange={(event) => {
              const nextKind = event.target.value as LoaiKyThi;
              setKind(nextKind);
              if (nextKind === "LICENSING" && location.trim() === "") {
                setLocation(DIA_DIEM_SAT_HACH_MAC_DINH);
              } else if (nextKind === "GRADUATION" && location === DIA_DIEM_SAT_HACH_MAC_DINH) {
                setLocation("");
              }
            }}
            className={field}
          >
            {(Object.keys(tenLoaiKyThi) as LoaiKyThi[]).map((k) => (
              <option key={k} value={k}>
                {tenLoaiKyThi[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Khóa học (nguyên khóa dự thi) *
          <select
            name="classId"
            required
            value={classId}
            onChange={(event) => setClassId(event.target.value)}
            className={field}
          >
            {courses.length === 0 ? (
              <option value="">Chưa có khóa học nào</option>
            ) : (
              courses.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.code} — {c.name} (Hạng {c.licenseClassCode})
                </option>
              ))
            )}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Ngày thi *
          <input name="examDate" type="date" required className={field} />
        </label>
        <label className="block text-sm font-semibold">
          Địa điểm
          <input
            name="location"
            maxLength={300}
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder={kind === "LICENSING" ? DIA_DIEM_SAT_HACH_MAC_DINH : "VD: Sân thi trung tâm"}
            className={field}
          />
        </label>
        <label className="block text-sm font-semibold sm:col-span-2">
          Ghi chú
          <input name="note" maxLength={1000} className={field} />
        </label>
        <p className="rounded-md bg-sky-50 px-3 py-2 text-xs text-sky-800 sm:col-span-2">
          Quy định: <strong>Thi sát hạch</strong> mặc định cách ngày <strong>Thi tốt nghiệp</strong> cùng khóa{" "}
          <strong>14 ngày</strong> (Admin có thể chỉnh ngày khi xác nhận Đậu Tốt nghiệp). Khi tạo kỳ thi cho khóa, hệ thống sẽ tự gửi thông báo lịch thi cho học viên thuộc khóa &amp; học viên đã ghép thi lại/dời thi, và hiển thị trên Thời khóa biểu giáo viên phụ trách.
        </p>
        <p role="alert" className="text-sm font-semibold text-stop empty:hidden sm:col-span-2">
          {error}
        </p>
        <p role="status" className="text-sm font-semibold text-emerald-700 empty:hidden sm:col-span-2">
          {done}
        </p>
        <button type="submit" disabled={pending || !selectedCourse} className={`${button} sm:col-span-2`}>
          {pending ? "Đang tạo kỳ thi..." : "Tạo kỳ thi & Gửi thông báo khóa"}
        </button>
      </form>
    </details>
  );
}

export type HocVienLuaChon = {
  id: number;
  label: string;
  licenseClassCode?: string;
  meta?: string;
};

// 2. Xếp thí sinh vào kỳ thi
export function ThemHocVien({ sessionId, options }: { sessionId: number; options: HocVienLuaChon[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!options.length) return <p className="text-sm text-slate-500">Không còn học viên đúng hạng để xếp thêm vào kỳ thi này.</p>;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => `${o.label} ${o.meta ?? ""}`.toLowerCase().includes(q))
    : options;

  const toggle = (id: number) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <form
      method="post"
      className="max-w-2xl space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!selected.length) return;
        setBusy(true);
        setError(null);
        setNotice(null);
        const failed: string[] = [];
        let okCount = 0;
        for (const enrollmentId of selected) {
          const err = await send(`admin/exam-sessions/${sessionId}/registrations`, { enrollmentId });
          if (err) {
            const st = options.find((o) => o.id === enrollmentId);
            failed.push(`${st?.label ?? `#${enrollmentId}`}: ${err}`);
          } else {
            okCount += 1;
          }
        }
        setBusy(false);
        if (okCount > 0) {
          setSelected([]);
          setNotice(`Đã xếp ${okCount} thí sinh vào kỳ thi.`);
          router.refresh();
        }
        if (failed.length) setError(failed.join(" | "));
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold text-slate-900">Xếp thí sinh vào kỳ thi</span>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-600">Đã chọn {selected.length}/{filtered.length}</span>
          <button
            type="button"
            className="cursor-pointer font-semibold text-sign underline"
            onClick={() => setSelected(filtered.map((o) => o.id))}
          >
            Chọn tất cả
          </button>
          {selected.length ? (
            <button
              type="button"
              className="cursor-pointer text-slate-600 underline"
              onClick={() => setSelected([])}
            >
              Bỏ chọn
            </button>
          ) : null}
        </div>
      </div>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Tìm theo tên học viên hoặc lớp..."
        className={field}
      />
      <ul className="max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
        {filtered.map((o) => (
          <li key={o.id}>
            <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm hover:bg-sky-50/70">
              <input
                type="checkbox"
                checked={selected.includes(o.id)}
                onChange={() => toggle(o.id)}
                className="size-4 accent-sign"
              />
              <span className="font-medium">{o.label}</span>
              {o.meta ? <span className="text-xs text-slate-500">({o.meta})</span> : null}
            </label>
          </li>
        ))}
      </ul>
      {notice ? <p className="text-sm font-medium text-go">{notice}</p> : null}
      {error ? <p role="alert" className="text-sm text-stop">{error}</p> : null}
      <button type="submit" disabled={busy || !selected.length} className={`${button} disabled:opacity-50`}>
        {busy ? "Đang xếp thí sinh..." : `Xếp ${selected.length || ""} thí sinh vào kỳ thi`.trim()}
      </button>
    </form>
  );
}

// 3. Duyệt dự thi (chỉ khi đủ 4 điều kiện allMet = true, và đậu Thi tốt nghiệp nếu là Thi sát hạch) + Nhập kết quả thi
export function HanhDongDangKy({
  reg,
  examKind = "LICENSING",
  requiresGraduationPass = false,
  graduationPassed = true,
}: {
  reg: DangKyThi;
  examKind?: LoaiKyThi;
  requiresGraduationPass?: boolean;
  graduationPassed?: boolean;
}) {
  const { error, act } = useAct();
  const eligible = !!reg.eligibility?.allMet && (!requiresGraduationPass || graduationPassed);
  const blockTitle = !reg.eligibility?.allMet
    ? "Chưa đủ 4 điều kiện dự thi (allMet = true)"
    : requiresGraduationPass && !graduationPassed
      ? "Thí sinh phải đậu cả 2 phần Thi tốt nghiệp trước khi dự Thi sát hạch"
      : undefined;
  return (
    <div className="space-y-2">
      {reg.status === "PENDING" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!eligible}
            title={blockTitle}
            className={`${button} disabled:cursor-not-allowed disabled:opacity-50`}
            onClick={() => act(send(`admin/exam-registrations/${reg.id}/review`, { approve: true }))}
          >
            Duyệt dự thi
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-md border-2 border-stop px-3 py-2 font-semibold text-stop"
            onClick={() =>
              window.confirm("Không cho thí sinh này dự thi?") &&
              act(send(`admin/exam-registrations/${reg.id}/review`, { approve: false }))
            }
          >
            Từ chối
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-md border-2 border-asphalt/30 px-3 py-2 font-semibold"
            onClick={() =>
              window.confirm("Gỡ thí sinh khỏi kỳ thi?") &&
              act(send(`admin/exam-registrations/${reg.id}`, undefined, "DELETE"))
            }
          >
            Gỡ
          </button>
        </div>
      ) : null}
      {reg.status === "APPROVED" ? (
        <form
          method="post"
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (requiresGraduationPass && !graduationPassed) return;
            const d = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
            if (examKind === "GRADUATION") {
              void act(
                send(
                  `admin/exam-registrations/${reg.id}/result`,
                  {
                    theoryResult: d.theoryResult || null,
                    saHinhResult: d.saHinhResult || null,
                    ...(d.note ? { note: d.note } : {}),
                  },
                  "PATCH",
                ),
              );
            } else {
              void act(
                send(
                  `admin/exam-registrations/${reg.id}/result`,
                  { result: d.result, ...(d.note ? { note: d.note } : {}) },
                  "PATCH",
                ),
              );
            }
          }}
        >
          {examKind === "GRADUATION" ? (
            <>
              <label className="block text-sm font-semibold">
                Phần Lý thuyết
                <select
                  name="theoryResult"
                  defaultValue={reg.theoryResult ?? (reg.result === "PASSED" ? "PASSED" : "")}
                  className="mt-1 block rounded-md border border-asphalt/30 bg-white px-2 py-2 font-normal"
                >
                  <option value="">Chưa chấm</option>
                  <option value="PASSED">Đậu</option>
                  <option value="RETAKE">Trượt (thi lại)</option>
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Phần Sa hình
                <select
                  name="saHinhResult"
                  defaultValue={reg.saHinhResult ?? (reg.result === "PASSED" ? "PASSED" : "")}
                  className="mt-1 block rounded-md border border-asphalt/30 bg-white px-2 py-2 font-normal"
                >
                  <option value="">Chưa chấm</option>
                  <option value="PASSED">Đậu</option>
                  <option value="RETAKE">Trượt (thi lại)</option>
                </select>
              </label>
            </>
          ) : (
            <label className="block text-sm font-semibold">
              Kết quả thi
              <select
                name="result"
                disabled={requiresGraduationPass && !graduationPassed}
                defaultValue={reg.result ?? "PASSED"}
                className="mt-1 block rounded-md border border-asphalt/30 bg-white px-2 py-2 font-normal disabled:cursor-not-allowed disabled:opacity-50"
              >
                {(Object.keys(tenKetQua) as KetQuaThi[]).map((r) => (
                  <option key={r} value={r}>
                    {tenKetQua[r]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-sm font-semibold">
            Ghi chú
            <input
              name="note"
              maxLength={500}
              disabled={requiresGraduationPass && !graduationPassed}
              defaultValue={reg.resultNote ?? ""}
              className="mt-1 block w-52 rounded-md border border-asphalt/30 bg-white px-2 py-2 font-normal disabled:cursor-not-allowed disabled:opacity-50"
            />
          </label>
          <button
            type="submit"
            disabled={requiresGraduationPass && !graduationPassed}
            title={
              requiresGraduationPass && !graduationPassed
                ? "Học viên chưa đậu cả 2 phần Thi tốt nghiệp nên không được dự Thi sát hạch"
                : undefined
            }
            className={`${button} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Lưu kết quả
          </button>
        </form>
      ) : null}
      <p role="alert" className="text-sm text-stop empty:hidden">
        {error}
      </p>
    </div>
  );
}
