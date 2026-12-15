import Link from "next/link";
import { type SiteInfo, telHref } from "@/lib/api";

export const wrap = "mx-auto w-full max-w-6xl px-4";

export const zaloHref = (value: string) =>
  value.startsWith("https://") ? value : `https://zalo.me/${value.replace(/\D/g, "")}`;

const nut = "inline-flex min-h-12 items-center justify-center rounded-lg px-5 py-3 font-extrabold";

export function Section({
  title,
  intro,
  tone,
  id,
  children,
}: {
  title: string;
  intro?: string;
  tone?: "mist";
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={tone === "mist" ? "scroll-mt-28 bg-mist py-16" : "scroll-mt-28 py-16"}>
      <div className={wrap}>
        <h2 className="text-center text-3xl font-extrabold sm:text-4xl">{title}</h2>
        {intro ? <p className="mx-auto mt-3 max-w-2xl text-center">{intro}</p> : null}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export function TieuDeTrang({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="border-b-4 border-marking bg-navy py-14 text-center text-white">
      <div className={`${wrap} vao`}>
        <h1 className="text-3xl font-extrabold text-white sm:text-5xl">{title}</h1>
        {intro ? <p className="mx-auto mt-4 max-w-2xl text-slate-200">{intro}</p> : null}
      </div>
    </div>
  );
}

export function NutDangKy({ hang }: { hang?: string }) {
  return (
    <Link href={hang ? `/dang-ky?hang=${hang}` : "/dang-ky"} className={`${nut} bg-sign text-white hover:bg-navy`}>
      {hang ? `Đăng ký hạng ${hang}` : "Đăng ký học"}
    </Link>
  );
}

export function NutGoi({ info }: { info: SiteInfo }) {
  if (!info.hotline) return null;
  return (
    <a href={telHref(info.hotline)} className={`${nut} bg-marking text-navy hover:brightness-95`}>
      Gọi {info.hotline}
    </a>
  );
}

export function NutZalo({ info }: { info: SiteInfo }) {
  if (!info.zalo) return null;
  return (
    <a href={zaloHref(info.zalo)} rel="noopener noreferrer" target="_blank" className={`${nut} bg-[#0068ff] text-white hover:brightness-90`}>
      Nhắn Zalo
    </a>
  );
}
