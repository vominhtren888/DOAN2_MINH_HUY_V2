"use client";

import { useRouter } from "next/navigation";
import { Field, Form } from "@/components/portal/form";
import { send } from "@/lib/send";

export function FormChuong() {
  const router = useRouter();
  return (
    <details className="mt-4 max-w-sm rounded-md border border-asphalt/20 p-4">
      <summary className="cursor-pointer font-semibold">Thêm chương</summary>
      <div className="mt-4">
        <Form
          submit="Thêm"
          onSubmit={async (data, form) => {
            const error = await send("admin/modules", { title: data.title.trim() });
            if (!error) {
              form.reset();
              router.refresh();
            }
            return error;
          }}
        >
          <Field label="Tên chương" name="title" maxLength={200} />
        </Form>
      </div>
    </details>
  );
}
