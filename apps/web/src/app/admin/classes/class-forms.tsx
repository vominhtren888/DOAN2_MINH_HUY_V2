"use client";

import { useRouter } from "next/navigation";
import { Field, Form } from "@/components/portal/form";
import { send } from "@/lib/send";
import { select } from "../table";

export type Cls = { id: number; code: string; name: string; licenseClassCode: string; startDate: string; _count: { enrollments: number } };
export type Dot = { id: number; licenseClassCode: string; startDate: string; capacity: number; status: string; _count: { registrations: number } };

export const tenTrangThaiDot: Record<string, string> = { OPEN: "Đang nhận đăng ký", CLOSED: "Ngừng nhận", CANCELLED: "Hủy đợt" };

function useLuu() {
  const router = useRouter();
  return async (path: string, body: object | undefined, method: string, form?: HTMLFormElement) => {
    const error = await send(path, body, method);
    if (!error) {
      if (method === "POST") form?.reset();
      router.refresh();
    }
    return error;
  };
}

function Hang({ value }: { value?: string }) {
  return (
    <label className="block font-semibold">
      Hạng
      <select name="licenseClassCode" defaultValue={value} className={select}>
        <option value="B">B</option>
        <option value="C1">C1</option>
      </select>
    </label>
  );
}

function Khung({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="max-w-sm rounded-md border border-asphalt/20 p-4">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <div className="mt-4 space-y-3">{children}</div>
    </details>
  );
}

export function FormLop({ cls }: { cls?: Cls }) {
  const luu = useLuu();
  return (
    <Khung title={cls ? "Sửa" : "Tạo lớp"}>
      <Form
        submit={cls ? "Lưu lớp" : "Tạo lớp"}
        onSubmit={(data, form) =>
          luu(cls ? `admissions/classes/${cls.id}` : "admissions/classes", data, cls ? "PUT" : "POST", form)
        }
      >
        <Field label="Mã lớp (vd B-2612)" name="code" maxLength={20} autoComplete="off" defaultValue={cls?.code} />
        <Field label="Tên lớp" name="name" maxLength={100} defaultValue={cls?.name} />
        <Hang value={cls?.licenseClassCode} />
        <Field label="Ngày bắt đầu" name="startDate" type="date" defaultValue={cls?.startDate.slice(0, 10)} />
      </Form>
      {cls && !cls._count.enrollments ? (
        <Form
          submit="Xóa lớp"
          onSubmit={async () =>
            confirm(`Xóa lớp ${cls.code}?`) ? luu(`admissions/classes/${cls.id}`, undefined, "DELETE") : null
          }
        >
          {null}
        </Form>
      ) : null}
    </Khung>
  );
}

export function FormDot({ dot }: { dot?: Dot }) {
  const luu = useLuu();
  return (
    <Khung title={dot ? "Sửa" : "Tạo đợt khai giảng"}>
      <Form
        submit={dot ? "Lưu đợt" : "Tạo đợt"}
        onSubmit={(data, form) =>
          luu(
            dot ? `admissions/intakes/${dot.id}` : "admissions/intakes",
            { ...data, capacity: Number(data.capacity) },
            dot ? "PUT" : "POST",
            form,
          )
        }
      >
        <Hang value={dot?.licenseClassCode} />
        <Field label="Ngày khai giảng" name="startDate" type="date" defaultValue={dot?.startDate.slice(0, 10)} />
        <Field label="Sĩ số" name="capacity" type="number" min={1} max={500} defaultValue={dot?.capacity} />
        <label className="block font-semibold">
          Trạng thái
          <select name="status" defaultValue={dot?.status} className={select}>
            {Object.entries(tenTrangThaiDot).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      </Form>
    </Khung>
  );
}
