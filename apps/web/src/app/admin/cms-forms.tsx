"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, Form, input } from "@/components/portal/form";
import { gearbox } from "@/lib/format";
import {
  type Category,
  type MocDat,
  type Faq,
  type ChiTietBaiViet,
  TRUONG_CAI_DAT,
  type Settings,
} from "@/lib/cms";
import { send } from "@/lib/send";

const select = `${input} font-normal`;
const danger = "rounded-md border border-stop px-4 py-2 font-semibold text-stop";

function Area({ label, ...props }: { label: string } & React.ComponentProps<"textarea">) {
  return (
    <label className="block font-semibold">
      {label}
      <textarea className={`${select} min-h-28`} required {...props} />
    </label>
  );
}

function DeleteButton({ path, name }: { path: string; name: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <>
      <button
        type="button"
        className={danger}
        onClick={async () => {
          if (!window.confirm(`Xóa ${name}?`)) return;
          const error = await send(path, undefined, "DELETE");
          setMessage(error ?? "");
          if (!error) router.refresh();
        }}
      >
        Xóa
      </button>
      <p role="status" className="text-stop empty:hidden">{message}</p>
    </>
  );
}

// ===== Danh mục =====
export function FormDanhMuc({ category }: { category?: Category }) {
  const router = useRouter();
  return (
    <Form
      submit={category ? "Lưu" : "Thêm danh mục"}
      onSubmit={async (data, form) => {
        const error = await send(
          category ? `admin/cms/categories/${category.id}` : "admin/cms/categories",
          { slug: data.slug.trim(), name: data.name.trim() },
          category ? "PATCH" : "POST",
        );
        if (!error) {
          if (!category) form.reset();
          router.refresh();
        }
        return error;
      }}
    >
      <Field label="Tên danh mục" name="name" minLength={2} maxLength={100} defaultValue={category?.name} />
      <Field label="Đường dẫn (vd tin-tuc)" name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} defaultValue={category?.slug} />
    </Form>
  );
}

export function HanhDongDanhMuc({ category }: { category: Category }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <details>
        <summary className="cursor-pointer font-semibold text-sign">Sửa</summary>
        <div className="mt-2 min-w-60"><FormDanhMuc category={category} /></div>
      </details>
      <DeleteButton path={`admin/cms/categories/${category.id}`} name={`danh mục ${category.name}`} />
    </div>
  );
}

// ===== Bài viết =====
// Tiêu đề dùng làm thẻ title, tóm tắt dùng làm meta description, ảnh dùng làm ảnh chia sẻ
export function FormBaiViet({ post, categories }: { post?: ChiTietBaiViet; categories: Category[] }) {
  const router = useRouter();
  const [title, setTitle] = useState(post?.title ?? "");
  const [summary, setSummary] = useState(post?.summary ?? "");
  if (!categories.length) return <p className="mt-4">Cần thêm danh mục trước khi viết bài.</p>;
  return (
    <Form
      submit={post ? "Lưu bài viết" : "Tạo bài viết"}
      onSubmit={async (d) => {
        const body = {
          slug: d.slug.trim(),
          title: d.title.trim(),
          summary: d.summary.trim(),
          content: d.content,
          imageUrl: d.imageUrl.trim() || (post ? null : undefined),
          categoryId: Number(d.categoryId),
          published: d.published === "on",
        };
        const error = await send(post ? `admin/cms/posts/${post.id}` : "admin/cms/posts", body, post ? "PATCH" : "POST");
        if (!error) {
          router.push("/admin/posts");
          router.refresh();
        }
        return error;
      }}
    >
      <Field label="Tiêu đề (thẻ title SEO, 5-120 ký tự)" name="title" minLength={5} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      <p className="text-sm">{title.length}/120 ký tự; nên dưới 60 để không bị cắt trên Google.</p>
      <Field label="Đường dẫn (vd hoc-lai-xe-hang-b)" name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={150} defaultValue={post?.slug} />
      <label className="block font-semibold">
        Danh mục
        <select name="categoryId" className={select} defaultValue={post?.category.id}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <Area label="Tóm tắt (meta description, 20-300 ký tự)" name="summary" minLength={20} maxLength={300} value={summary} onChange={(e) => setSummary(e.target.value)} />
      <p className="text-sm">{summary.length}/300 ký tự; nên 120-160.</p>
      <Area label="Nội dung" name="content" minLength={20} maxLength={50000} defaultValue={post?.content} className={`${select} min-h-80`} />
      <Field label="Ảnh đại diện (link https, không bắt buộc)" name="imageUrl" type="url" required={false} defaultValue={post?.imageUrl ?? ""} />
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" name="published" defaultChecked={!!post?.publishedAt} className="size-5" />
        Đăng lên website (bỏ chọn = bản nháp)
      </label>
    </Form>
  );
}

export function XoaBaiViet({ id, title }: { id: number; title: string }) {
  return <DeleteButton path={`admin/cms/posts/${id}`} name={`bài "${title}"`} />;
}

// ===== FAQ =====
export function FormHoiDap({ faq }: { faq?: Faq }) {
  const router = useRouter();
  return (
    <Form
      submit={faq ? "Lưu" : "Thêm câu hỏi"}
      onSubmit={async (d, form) => {
        const error = await send(
          faq ? `admin/cms/faqs/${faq.id}` : "admin/cms/faqs",
          { group: d.group.trim(), question: d.question.trim(), answer: d.answer.trim(), order: Number(d.order) || 0 },
          faq ? "PATCH" : "POST",
        );
        if (!error) {
          if (!faq) form.reset();
          router.refresh();
        }
        return error;
      }}
    >
      <Field label="Nhóm (vd Học phí, Hồ sơ)" name="group" minLength={2} maxLength={100} defaultValue={faq?.group} />
      <Field label="Câu hỏi" name="question" minLength={5} maxLength={300} defaultValue={faq?.question} />
      <Area label="Trả lời" name="answer" minLength={5} maxLength={5000} defaultValue={faq?.answer} />
      <Field label="Thứ tự trong nhóm" name="order" type="number" min={0} max={1000} defaultValue={faq?.order ?? 0} />
    </Form>
  );
}

export function HanhDongHoiDap({ faq }: { faq: Faq }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <details>
        <summary className="cursor-pointer font-semibold text-sign">Sửa</summary>
        <div className="mt-2 min-w-72"><FormHoiDap faq={faq} /></div>
      </details>
      <DeleteButton path={`admin/cms/faqs/${faq.id}`} name="câu hỏi này" />
    </div>
  );
}

// ===== Thiết lập =====
export function FormCaiDat({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  return (
    <Form
      submit="Lưu thông tin"
      onSubmit={async (d) => {
        setSaved(false);
        // Chỉ gửi ô có giá trị đã đổi; ô để trống giữ nguyên giá trị cũ
        const changed = Object.fromEntries(
          TRUONG_CAI_DAT.flatMap(([key]) => (d[key].trim() && d[key].trim() !== settings[key] ? [[key, d[key].trim()]] : [])),
        );
        if (!Object.keys(changed).length) return "Chưa thay đổi gì.";
        const error = await send("admin/cms/settings", changed, "PUT");
        if (!error) {
          setSaved(true);
          router.refresh();
        }
        return error;
      }}
    >
      {TRUONG_CAI_DAT.map(([key, label, type]) => (
        <Field key={key} label={label} name={key} type={type} required={false} defaultValue={settings[key]} />
      ))}
      {settings.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- ảnh từ địa chỉ do Admin nhập, chưa khai báo trong next.config
        <img src={settings.logo_url} alt="Logo hiện tại" className="h-16 w-auto" />
      ) : null}
      <p role="status" className="text-go empty:hidden">{saved ? "Đã lưu." : ""}</p>
    </Form>
  );
}

export function FormMocDat({ req }: { req: MocDat }) {
  const router = useRouter();
  return (
    <Form
      submit="Lưu"
      onSubmit={async (d) => {
        if (!window.confirm(`Đổi mốc DAT hạng ${req.licenseClassCode} ${gearbox[req.transmission].toLowerCase()}? Tiến độ DAT của mọi học viên gói này sẽ tính theo mốc mới.`))
          return null;
        const error = await send(
          `admin/cms/dat-requirements/${req.licenseClassCode}/${req.transmission}`,
          { minKm: Number(d.minKm), minHours: Number(d.minHours), requiresNight: d.requiresNight === "on" },
          "PUT",
        );
        if (!error) router.refresh();
        return error;
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Km tối thiểu" name="minKm" type="number" min={1} max={5000} defaultValue={req.minKm} />
        <Field label="Giờ đường trường" name="minHours" type="number" min={1} max={500} defaultValue={req.minHours} />
        <label className="flex items-center gap-2 self-end pb-2 font-semibold">
          <input type="checkbox" name="requiresNight" defaultChecked={req.requiresNight} className="size-5" />
          Bắt buộc chạy ban đêm
        </label>
      </div>
    </Form>
  );
}

