"use client";

import { useRouter } from "next/navigation";
import { Field, Form, input } from "@/components/portal/form";
import { send } from "@/lib/send";
import { select } from "../../table";

export type Resource = { id: number; title: string; type: string; url: string; order: number };
export type Lesson = { id: number; title: string; content: string | null; order: number; isPublished: boolean; resources: Resource[] };

const loai = [["VIDEO", "Video"], ["PDF", "PDF"], ["IMAGE", "Ảnh"], ["LINK", "Liên kết"]];
const box = "mt-3 rounded-md border border-asphalt/20 p-4";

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

function Hien({ checked }: { checked: boolean }) {
  return (
    <label className="flex gap-2 font-semibold">
      <input type="checkbox" name="isPublished" defaultChecked={checked} />
      Hiện cho học viên
    </label>
  );
}

export function FormSuaChuong({ id, title, isPublished }: { id: number; title: string; isPublished: boolean }) {
  const luu = useLuu();
  return (
    <div className={`${box} max-w-sm`}>
      <Form
        submit="Lưu chương"
        onSubmit={(d) => luu(`admin/modules/${id}`, { title: d.title.trim(), isPublished: d.isPublished === "on" }, "PUT")}
      >
        <Field label="Tên chương" name="title" maxLength={200} defaultValue={title} />
        <Hien checked={isPublished} />
      </Form>
    </div>
  );
}

export function FormBaiHoc({ moduleId, lesson, order }: { moduleId: number; lesson?: Lesson; order: number }) {
  const luu = useLuu();
  return (
    <Form
      submit={lesson ? "Lưu bài" : "Thêm bài"}
      onSubmit={(d, form) =>
        luu(
          lesson ? `admin/lessons/${lesson.id}` : `admin/modules/${moduleId}/lessons`,
          { title: d.title.trim(), content: d.content.trim() || null, order: Number(d.order), isPublished: d.isPublished === "on" },
          lesson ? "PUT" : "POST",
          form,
        )
      }
    >
      <Field label="Tên bài" name="title" maxLength={200} defaultValue={lesson?.title} />
      <label className="block font-semibold">
        Nội dung
        <textarea name="content" rows={6} maxLength={20000} defaultValue={lesson?.content ?? ""} className={`${input} font-normal`} />
      </label>
      <Field label="Thứ tự" name="order" type="number" min={0} max={10000} defaultValue={order} />
      <Hien checked={lesson?.isPublished ?? false} />
    </Form>
  );
}

export function FormTaiLieu({ lessonId, resource, order }: { lessonId: number; resource?: Resource; order: number }) {
  const luu = useLuu();
  return (
    <details className={box}>
      <summary className="cursor-pointer font-semibold">{resource ? `${resource.title} (${resource.type})` : "Thêm tài liệu"}</summary>
      <div className="mt-4 space-y-3">
        <Form
          submit="Lưu tài liệu"
          onSubmit={(d, form) =>
            luu(
              resource ? `admin/resources/${resource.id}` : `admin/lessons/${lessonId}/resources`,
              { title: d.title.trim(), type: d.type, url: d.url.trim(), order: Number(d.order) },
              resource ? "PUT" : "POST",
              form,
            )
          }
        >
          <Field label="Tên tài liệu" name="title" maxLength={200} defaultValue={resource?.title} />
          <label className="block font-semibold">
            Loại
            <select name="type" defaultValue={resource?.type} className={select}>
              {loai.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <Field label="Đường dẫn https" name="url" type="url" maxLength={500} defaultValue={resource?.url} />
          <Field label="Thứ tự" name="order" type="number" min={0} max={10000} defaultValue={order} />
        </Form>
        {resource ? (
          <Form
            submit="Xóa tài liệu"
            onSubmit={async () =>
              confirm(`Xóa tài liệu "${resource.title}"?`) ? luu(`admin/resources/${resource.id}`, undefined, "DELETE") : null
            }
          >
            {null}
          </Form>
        ) : null}
      </div>
    </details>
  );
}
