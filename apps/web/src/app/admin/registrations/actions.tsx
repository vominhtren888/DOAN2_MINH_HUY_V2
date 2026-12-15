"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, Field, Form, input } from "@/components/portal/form";
import { type Status, tenTrangThai } from "@/lib/admissions";
import { send } from "@/lib/send";

const api = (id: number, action: string) => `admissions/registrations/${id}/${action}`;
const heading = "text-xl font-extrabold";

// Gọi API, thành công thì xóa form và tải lại dữ liệu
function useSubmit() {
  const router = useRouter();
  return async (request: Promise<string | null>, form?: HTMLFormElement) => {
    const error = await request;
    if (!error) {
      form?.reset();
      router.refresh();
    }
    return error;
  };
}

export function NutDaXuLy({ id, handled }: { id: number; handled: boolean }) {
  const submit = useSubmit();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        className={handled ? "rounded-md border border-sign px-4 py-2 text-sign" : button}
        onClick={async () =>
          setError(await submit(send(`admissions/consultations/${id}`, { handled: !handled }, "PATCH")))
        }
      >
        {handled ? "Đã gọi, đánh dấu lại là chưa" : "Đánh dấu đã gọi"}
      </button>
      <p role="alert" className="text-stop empty:hidden">{error}</p>
    </div>
  );
}

export function FormTrangThai({ id, next }: { id: number; next: Status[] }) {
  const submit = useSubmit();
  return (
    <section>
      <h2 className={heading}>Chuyển trạng thái</h2>
      <div className="mt-3">
        <Form submit="Chuyển" onSubmit={(data, form) => submit(send(api(id, "status"), data, "PATCH"), form)}>
          <label className="block font-semibold">
            Trạng thái mới
            <select name="status" required className={`${input} font-normal`}>
              {next.map((s) => (
                <option key={s} value={s}>{tenTrangThai[s]}</option>
              ))}
            </select>
          </label>
          <Field label="Lý do (nếu cần)" name="note" maxLength={500} required={false} />
        </Form>
      </div>
    </section>
  );
}

export function FormGhiChu({ id }: { id: number }) {
  const submit = useSubmit();
  return (
    <section>
      <h2 className={heading}>Ghi chú</h2>
      <div className="mt-3">
        <Form submit="Lưu ghi chú" onSubmit={(data, form) => submit(send(api(id, "notes"), data), form)}>
          <label className="block font-semibold">
            Nội dung trao đổi
            <textarea name="note" required rows={3} maxLength={500} className={`${input} font-normal`} />
          </label>
        </Form>
      </div>
    </section>
  );
}

export function NutGuiMail({ id }: { id: number }) {
  const [message, setMessage] = useState("");
  return (
    <div className="mt-3">
      <button
        type="button"
        className={button}
        onClick={async () => setMessage((await send(api(id, "email"))) ?? "Đã gửi email xác nhận.")}
      >
        Gửi lại email xác nhận
      </button>
      <p role="status">{message}</p>
    </div>
  );
}

type Account = { name: string; email: string } | null;

export function BangTaiKhoan({ id, email, account }: { id: number; email: string | null; account: Account }) {
  const router = useRouter();
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  return (
    <section>
      <h2 className={heading}>Tài khoản học viên</h2>
      {created ? (
        <div role="status" className="mt-3 rounded-md border-2 border-marking p-4">
          <p>Bàn giao cho học viên ngay. Mật khẩu chỉ hiện một lần.</p>
          <p className="mt-2">Tên đăng nhập: <strong>{created.email}</strong></p>
          <p>Mật khẩu ban đầu: <strong className="font-mono">{created.password}</strong></p>
          <button type="button" className={`${button} mt-3`} onClick={() => { setCreated(null); router.refresh(); }}>
            Đã ghi lại
          </button>
        </div>
      ) : account ? (
        <p className="mt-3">
          Đã có tài khoản <strong>{account.email}</strong> ({account.name}). Kiểm tra đúng người trước khi xếp lớp.
        </p>
      ) : (
        <div className="mt-3">
          <Form
            submit="Tạo tài khoản"
            onSubmit={(data) =>
              send<{ email: string; password: string }>(api(id, "account"), data, "POST", setCreated)
            }
          >
            <Field label="Gmail của học viên (tên đăng nhập)" name="email" type="email" defaultValue={email ?? ""} autoComplete="off" />
          </Form>
        </div>
      )}
    </section>
  );
}

export function BangGhiDanh({
  id,
  licenseClassCode,
  classes,
  account,
}: {
  id: number;
  licenseClassCode: string;
  classes: { id: number; code: string; name: string }[];
  account: Account;
}) {
  const submit = useSubmit();
  return (
    <section>
      <h2 className={heading}>Ghi danh vào lớp</h2>
      {!account ? (
        <p className="mt-3">Tạo tài khoản học viên trước, rồi xếp lớp.</p>
      ) : classes.length ? (
        <div className="mt-3">
          <Form
            submit="Ghi danh"
            onSubmit={(data) => submit(send(api(id, "enroll"), { classId: Number(data.classId) }))}
          >
            <label className="block font-semibold">
              Lớp hạng {licenseClassCode}
              <select name="classId" required className={`${input} font-normal`}>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.code}: {c.name}</option>
                ))}
              </select>
            </label>
          </Form>
        </div>
      ) : (
        <p className="mt-3">Chưa có lớp hạng {licenseClassCode}. Tạo lớp bên dưới.</p>
      )}
      <details className="mt-4 rounded-md border border-asphalt/20 p-4">
        <summary className="cursor-pointer font-semibold">Tạo lớp mới</summary>
        <div className="mt-4">
          <Form
            submit="Tạo lớp"
            onSubmit={(data, form) => submit(send("admissions/classes", { ...data, licenseClassCode }), form)}
          >
            <Field label="Mã lớp" name="code" maxLength={20} autoComplete="off" />
            <Field label="Tên lớp" name="name" maxLength={100} autoComplete="off" />
            <Field label="Ngày bắt đầu" name="startDate" type="date" />
          </Form>
        </div>
      </details>
    </section>
  );
}
