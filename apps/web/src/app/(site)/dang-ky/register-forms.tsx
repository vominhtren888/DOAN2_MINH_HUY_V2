"use client";

import Link from "next/link";
import { useState } from "react";
import { Field, Form, input } from "@/components/portal/form";
import { Turnstile } from "@/components/turnstile";
import { send } from "@/lib/send";

type Gearbox = {
  transmission: "MANUAL" | "AUTO";
  tuition: string;
  installments: { label: string; note: string }[];
  description: string;
};
type ClassOption = { code: string; gearboxes: Gearbox[]; intakes: { id: number; label: string }[] };

const choice =
  "cursor-pointer rounded-md border-2 border-asphalt/25 px-4 py-3 text-center font-extrabold has-checked:border-sign has-checked:bg-sign has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-marking";

function LuaChon({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-1 grid grid-cols-2 gap-3">
        {options.map(([key, label]) => (
          <label key={key} className={choice}>
            <input
              type="radio"
              name={name}
              value={key}
              checked={value === key}
              onChange={() => onChange(key)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Consent() {
  return (
    <label className="flex gap-3">
      <input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0 accent-sign" />
      <span>
        Tôi đồng ý để Trung tâm Minh Huy lưu và xử lý thông tin tôi nhập ở đây để tư vấn, lập hồ sơ
        học lái xe và liên hệ với tôi.
      </span>
    </label>
  );
}

// Bỏ ô để trống, đổi tên trường theo API
function payload(data: Record<string, string>) {
  const { consent, "cf-turnstile-response": turnstileToken, ...rest } = data;
  return {
    ...Object.fromEntries(Object.entries(rest).filter(([, value]) => value)),
    consent: consent === "on",
    turnstileToken,
  };
}

export function FormDangKy({
  classes,
  defaultClass,
  defaultCourse,
  hotline,
}: {
  classes: ClassOption[];
  defaultClass?: string;
  defaultCourse: boolean;
  hotline: { text: string; href: string } | null;
}) {
  const [full, setFull] = useState(defaultCourse);
  const [code, setCode] = useState(defaultClass ?? "");
  const [transmission, setTransmission] = useState("MANUAL");
  const [done, setDone] = useState<{ code?: string; emailQueued?: boolean } | null>(null);

  const course = classes.find((c) => c.code === code);
  const gearbox =
    course?.gearboxes.find((g) => g.transmission === transmission) ?? course?.gearboxes[0];
  const classChoices = (
    <LuaChon
      legend="Hạng bằng"
      name="licenseClassCode"
      value={code}
      options={classes.map((c) => [c.code, `Hạng ${c.code}`])}
      onChange={setCode}
    />
  );

  async function submit(path: string, data: Record<string, string>) {
    const error = await send<{ code?: string; emailQueued?: boolean }>(
      path,
      payload(data),
      "POST",
      setDone,
    );
    // Mỗi token Turnstile chỉ dùng được một lần
    if (error) window.turnstile?.reset();
    return error;
  }

  if (done)
    return (
      <div role="status" className="max-w-xl rounded-2xl bg-sign p-2 text-white">
        <div className="rounded-xl border-4 border-white p-6">
          {done.code ? (
            <>
              <h2 className="text-2xl font-extrabold text-white">Đã nhận đăng ký</h2>
              <p className="mt-4">Mã đăng ký của bạn:</p>
              <p className="text-4xl font-extrabold tracking-wider text-marking">{done.code}</p>
              <p className="mt-4">
                Hãy lưu mã này. Dùng mã và số điện thoại để{" "}
                <Link href="/tra-cuu" className="font-semibold underline">tra cứu hồ sơ</Link>.
                {done.emailQueued ? " Trung tâm cũng gửi mã vào email của bạn." : ""}
              </p>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-extrabold text-white">Đã nhận yêu cầu tư vấn</h2>
              <p className="mt-4">Trung tâm sẽ gọi lại theo số điện thoại bạn để lại.</p>
            </>
          )}
        </div>
      </div>
    );

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="max-w-xl">
        <div role="group" aria-label="Loại đăng ký" className="mb-6 flex border-b-2 border-asphalt/15">
          {[
            [false, "Nhận tư vấn"],
            [true, "Đăng ký khóa học"],
          ].map(([value, label]) => (
            <button
              key={String(label)}
              type="button"
              aria-pressed={full === value}
              onClick={() => setFull(value as boolean)}
              className="-mb-0.5 border-b-4 border-transparent px-4 py-3 font-extrabold aria-pressed:border-sign aria-pressed:text-sign"
            >
              {label}
            </button>
          ))}
        </div>

        {full ? (
          <Form key="full" submit="Gửi đăng ký" onSubmit={(data) => submit("public/registrations", data)}>
            {classChoices}
            <LuaChon
              legend="Loại hộp số"
              name="transmission"
              value={gearbox?.transmission ?? ""}
              options={(course?.gearboxes ?? []).map((g) => [
                g.transmission,
                g.transmission === "AUTO" ? "Số tự động" : "Số sàn",
              ])}
              onChange={setTransmission}
            />
            {course?.intakes.length ? (
              <label className="block font-semibold">
                Đợt khai giảng
                <select name="intakeId" className={`${input} font-normal`}>
                  <option value="">Trung tâm xếp giúp</option>
                  {course.intakes.map((i) => (
                    <option key={i.id} value={i.id}>{i.label}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <Field label="Họ và tên" name="fullName" autoComplete="name" maxLength={100} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Ngày sinh" name="birthDate" type="date" autoComplete="bday" />
              <Field label="Số điện thoại" name="phone" type="tel" autoComplete="tel" inputMode="numeric" pattern="0\d{9}" title="10 chữ số, bắt đầu bằng 0" />
              <Field label="Số CCCD (12 số)" name="nationalId" inputMode="numeric" pattern="\d{12}" title="12 chữ số" autoComplete="off" />
              <Field label="Email (nếu có)" name="email" type="email" autoComplete="email" required={false} />
            </div>
            <Field label="Địa chỉ" name="address" autoComplete="street-address" minLength={5} maxLength={200} />
            <Field label="Bằng lái đang có (nếu có)" name="currentLicense" maxLength={50} required={false} />
            <Consent />
            <Turnstile />
          </Form>
        ) : (
          <Form key="quick" submit="Gọi lại cho tôi" onSubmit={(data) => submit("public/consultations", data)}>
            {classChoices}
            <Field label="Họ và tên" name="fullName" autoComplete="name" maxLength={100} />
            <Field label="Số điện thoại hoặc Zalo" name="phone" type="tel" autoComplete="tel" inputMode="numeric" pattern="0\d{9}" title="10 chữ số, bắt đầu bằng 0" />
            <label className="block font-semibold">
              Lời nhắn (nếu có)
              <textarea name="message" rows={3} maxLength={500} className={`${input} font-normal`} />
            </label>
            <Consent />
            <Turnstile />
          </Form>
        )}
      </div>

      {/* Biển chỉ dẫn học phí, đổi theo hạng đang chọn */}
      <aside aria-live="polite" className="rounded-2xl bg-sign p-2 text-white shadow-xl lg:sticky lg:top-4">
        <div className="rounded-xl border-4 border-white p-5">
          {course && gearbox ? (
            <>
              <p className="text-3xl font-extrabold">Hạng {course.code}</p>
              <p className="text-3xl font-extrabold text-marking tabular-nums">{gearbox.tuition}</p>
              <p className="mt-2">{gearbox.description}.</p>
              <ul className="mt-4 divide-y divide-white/40 border-t-2 border-white">
                {gearbox.installments.map((i) => (
                  <li key={i.label} className="py-2">
                    <span className="block font-semibold tabular-nums">{i.label}</span>
                    <span className="text-sm">{i.note}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {hotline ? (
            <p className="mt-4">
              Cần hỏi ngay? Gọi{" "}
              <a href={hotline.href} className="font-extrabold whitespace-nowrap underline">{hotline.text}</a>
            </p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

/** Khung tư vấn nhanh đặt ở trang chủ; gửi cùng API với tab "Nhận tư vấn" của trang đăng ký. */
export function FormTuVan({ codes }: { codes: string[] }) {
  const [done, setDone] = useState(false);
  if (done)
    return (
      <p role="status" className="text-lg font-semibold text-go">
        Đã nhận yêu cầu. Trung tâm sẽ gọi lại theo số điện thoại bạn để lại.
      </p>
    );
  return (
    <Form
      submit="Gọi lại cho tôi"
      onSubmit={async (data) => {
        const error = await send("public/consultations", payload(data), "POST", () => setDone(true));
        if (error) window.turnstile?.reset();
        return error;
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Họ và tên" name="fullName" autoComplete="name" maxLength={100} />
        <Field label="Số điện thoại hoặc Zalo" name="phone" type="tel" autoComplete="tel" inputMode="numeric" pattern="0\d{9}" title="10 chữ số, bắt đầu bằng 0" />
      </div>
      <label className="block font-semibold">
        Hạng bằng muốn học
        <select name="licenseClassCode" className={`${input} font-normal`}>
          {codes.map((c) => (
            <option key={c} value={c}>Hạng {c}</option>
          ))}
        </select>
      </label>
      <label className="block font-semibold">
        Lời nhắn (nếu có)
        <textarea name="message" rows={3} maxLength={500} className={`${input} font-normal`} />
      </label>
      <Consent />
      <Turnstile />
    </Form>
  );
}
