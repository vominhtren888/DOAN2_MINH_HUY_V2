import type { Metadata } from "next";
import { DanhSachBaiViet } from "@/components/blocks";
import { TieuDeTrang, Section } from "@/components/ui";
import { getPosts } from "@/lib/api";
import { TIN_DAY_LAI, TIN_NGOAI } from "@/lib/tin-ngoai";

function DanhSachTinNgoai({ tin }: { tin: readonly { title: string; nguon: string; url: string }[] }) {
  return (
    <ul className="mx-auto max-w-3xl space-y-3">
      {tin.map((t) => (
        <li key={t.url}>
          <a href={t.url} target="_blank" rel="noopener noreferrer" className="block rounded-xl border-2 border-sign/30 bg-white p-4 shadow-sm hover:border-sign">
            <span className="block text-lg font-extrabold text-navy">{t.title}</span>
            <span className="block text-sm">Nguồn: {t.nguon} (mở trang ngoài)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export const metadata: Metadata = { title: "Tin tức" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const tu = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const posts = await getPosts(tu);
  return (
    <>
      <TieuDeTrang title="Tin tức" />
      <Section title={tu ? `Kết quả cho "${tu}"` : "Bài mới nhất"}>
        <form role="search" action="/tin-tuc" className="mx-auto mb-6 flex max-w-3xl items-end gap-2">
          <label className="flex flex-1 flex-col gap-1 font-semibold">
            Tìm tin tức
            <input type="search" name="q" defaultValue={tu} maxLength={100} className="mt-1 w-full rounded-md border border-asphalt/30 bg-white px-3 py-2 font-normal" />
          </label>
          <button type="submit" className="rounded-md bg-sign px-4 py-2 font-semibold text-white">Tìm</button>
        </form>
        {posts.length ? (
          <DanhSachBaiViet posts={posts} />
        ) : tu ? (
          <p>Không tìm thấy bài viết phù hợp.</p>
        ) : (
          <DanhSachTinNgoai tin={TIN_DAY_LAI} />
        )}
      </Section>
      <Section title="Tin báo chí về thi lái xe mới" tone="mist" intro="Các bài trên báo bên ngoài, mở ở tab mới.">
        <DanhSachTinNgoai tin={TIN_NGOAI} />
      </Section>
    </>
  );
}
