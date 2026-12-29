"use client";

import { useState } from "react";
import { Field, Form } from "@/components/portal/form";
import { type Course, courseName, dateTime, type Status, tenTrangThai } from "@/lib/admissions";
import { send } from "@/lib/send";

type Result = { code: string; fullName?: string; status: Status; createdAt: string; course: Course };

const STAGES = ["Đã nhận đăng ký", "Tư vấn", "Hồ sơ", "Duyệt hồ sơ", "Xếp lớp"];
// Chặng đã tới trên đường; từ chối và hủy không nằm trên đường
const STAGE: Partial<Record<Status, number>> = {
  NEW: 0,
  CONSULTED: 1,
  DOCUMENTS_PENDING: 2,
  DOCUMENTS_RECEIVED: 2,
  APPROVED: 3,
  ASSIGNED: 4,
};

export function TraCuu() {
  const [result, setResult] = useState<Result | null>(null);
  const at = result ? STAGE[result.status] : undefined;
  return (
    <>
      <div className="max-w-sm">
        <Form
          submit="Tra cứu"
          onSubmit={(data) => {
            setResult(null);
            return send<Result>("public/lookup", data, "POST", setResult);
          }}
        >
          <Field label="Họ và tên" name="fullName" placeholder="Nguyễn Văn A" autoComplete="name" maxLength={120} />
          <Field label="Số điện thoại" name="phone" type="tel" autoComplete="tel" inputMode="numeric" pattern="0\d{9}" title="10 chữ số, bắt đầu bằng 0" />
        </Form>
      </div>

      {result ? (
        <section aria-live="polite" className="mt-10">
          <h2 className="text-2xl font-extrabold">{tenTrangThai[result.status]}</h2>
          <p className="mt-1">
            Hồ sơ {result.code}
            {result.fullName ? ` (${result.fullName})` : ""}, {courseName(result.course).toLowerCase()}, gửi lúc{" "}
            {dateTime(result.createdAt)}.
          </p>
          {at === undefined ? (
            <p className="mt-4 border-l-4 border-stop pl-4">
              Hồ sơ đã dừng. Gọi trung tâm nếu bạn muốn đăng ký lại.
            </p>
          ) : (
            <ol className="road mt-6 grid gap-6 rounded-xl p-6 text-white lg:grid-cols-5 lg:gap-4">
              {STAGES.map((label, i) => (
                <li
                  key={label}
                  aria-current={i === at ? "step" : undefined}
                  className="relative flex items-center gap-4 lg:block"
                >
                  <span
                    className={`relative flex size-9 shrink-0 items-center justify-center rounded-full border-4 font-extrabold lg:size-11 ${
                      i === at
                        ? "border-white bg-marking text-navy"
                        : i < at
                          ? "border-white bg-sign"
                          : "border-slate-400 bg-asphalt text-slate-300"
                    }`}
                  >
                    {i < at ? "✓" : i + 1}
                  </span>
                  <p className={`lg:mt-3 ${i <= at ? "font-extrabold" : "text-slate-300"}`}>
                    {label}
                    {i === at ? <span className="block text-sm text-marking">Bạn đang ở đây</span> : null}
                  </p>
                </li>
              ))}
            </ol>
          )}
          {result.status === "DOCUMENTS_PENDING" ? (
            <p className="mt-4 border-l-4 border-marking pl-4">
              Hồ sơ còn thiếu giấy tờ. Gọi trung tâm để biết cần bổ sung gì.
            </p>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
