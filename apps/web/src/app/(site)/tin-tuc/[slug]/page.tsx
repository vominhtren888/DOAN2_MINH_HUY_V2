import type { Metadata } from "next";
import { TieuDeTrang, wrap } from "@/components/ui";
import { date, getPost } from "@/lib/api";

export async function generateMetadata({ params }: PageProps<"/tin-tuc/[slug]">): Promise<Metadata> {
  const post = await getPost((await params).slug);
  return { title: post.title, description: post.summary };
}

export default async function Page({ params }: PageProps<"/tin-tuc/[slug]">) {
  const post = await getPost((await params).slug);
  return (
    <article>
      <TieuDeTrang title={post.title} intro={`${post.category.name}, ${date(post.publishedAt)}`} />
      {/* Nội dung hiển thị dạng chữ thuần, không chèn HTML */}
      <div className={`${wrap} py-10`}>
        <p className="max-w-2xl leading-relaxed whitespace-pre-line">{post.content}</p>
      </div>
    </article>
  );
}
