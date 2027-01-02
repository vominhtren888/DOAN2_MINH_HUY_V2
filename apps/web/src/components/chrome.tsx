import Link from "next/link";
import { getSiteInfo, telHref } from "@/lib/api";
import { HOLIDAY_THEMES, resolveActiveHoliday } from "@/lib/holiday-theme";
import { NutXemLaiHieuUng } from "./holiday/holiday-replay-button";
import { wrap, zaloHref } from "./ui";

type Muc = { href: string; label: string; con?: [string, string][] };

const NAV: Muc[] = [
  { href: "/", label: "Trang chủ" },
  {
    href: "/khoa-hoc/hang-b",
    label: "Khóa học",
    con: [
      ["/khoa-hoc/hang-b", "Ô tô hạng B"],
      ["/khoa-hoc/hang-c1", "Xe tải hạng C1"],
      ["/huong-dan-ho-so", "Hướng dẫn hồ sơ"],
    ],
  },
  { href: "/hoc-phi", label: "Học phí" },
  {
    href: "/thi-thu",
    label: "Thi thử online",
    con: [
      ["/thi-thu", "Chọn hạng để thi"],
      ["/quy-dinh-moi", "Quy định mới"],
      ["/tra-cuu", "Tra cứu hồ sơ"],
    ],
  },
  { href: "/lich-khai-giang", label: "Khai giảng" },
  { href: "/tin-tuc", label: "Tin tức" },
  { href: "/hoi-dap", label: "Hỏi đáp" },
  { href: "/lien-he", label: "Liên hệ" },
];

export async function ThanhTren() {
  const info = await getSiteInfo();
  const holiday = resolveActiveHoliday(info);
  return (
    <>
      {holiday.activeTheme !== "default" && holiday.greeting ? (
        <div
          className="border-b border-white/15 text-xs text-white print:hidden"
          style={{ backgroundColor: HOLIDAY_THEMES[holiday.activeTheme].colors.dark }}
        >
          <div className={`${wrap} flex flex-wrap items-center justify-between gap-2 py-1.5`}>
            <p className="font-semibold text-[var(--theme-accent)]">{holiday.greeting}</p>
            <NutXemLaiHieuUng theme={holiday.activeTheme} label="Xem hiệu ứng" />
          </div>
        </div>
      ) : null}
      <div className="bg-sign text-sm text-white">
        <div className={`${wrap} flex flex-wrap justify-between gap-x-6 gap-y-1 py-2`}>
          <span className="font-semibold">{info.working_hours}</span>
          <span>{info.address}</span>
          {info.email ? <a href={`mailto:${info.email}`} className="hover:underline">{info.email}</a> : null}
        </div>
      </div>
    </>
  );
}

export async function GoiDauTrang() {
  const { hotline, zalo } = await getSiteInfo();
  if (!zalo) return null;
  return (
    <a
      href={zaloHref(zalo)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Nhắn Zalo ${hotline ?? ""}`.trim()}
      className="relative flex items-center rounded-full bg-[#0068ff] py-1.5 pr-4 pl-12 leading-tight whitespace-nowrap text-white shadow-md transition hover:-translate-y-0.5 hover:brightness-110 motion-reduce:transition-none"
    >
      <span aria-hidden="true" className="absolute top-1/2 left-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-white text-xs font-extrabold text-[#0068ff]">
        Zalo
      </span>
      <span>
        <span className="block text-[11px] text-white/90">Nhắn Zalo</span>
        <span className="block text-base font-extrabold tabular-nums">{hotline ?? "Chat ngay"}</span>
      </span>
    </a>
  );
}

/** Logo do quản trị nhập (link https) hoặc logo mặc định trong public. */
export async function Logo() {
  const { logo_url } = await getSiteInfo();
  // eslint-disable-next-line @next/next/no-img-element -- logo có thể là link https bất kỳ
  return <img src={logo_url || "/logo.svg?v=2"} alt="" width={48} height={48} decoding="async" className="size-12 shrink-0 object-contain" />;
}

export function Header({ logo, call }: { logo: React.ReactNode; call: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2 leading-tight">
          {logo}
          <span>
            <span className="block text-lg font-extrabold tracking-tight text-navy uppercase italic sm:text-xl">Lái xe <span className="text-sign">Minh Huy</span></span>
            <span className="block text-xs font-semibold">Đào tạo hạng B và C1</span>
          </span>
        </Link>
        <nav aria-label="Điều hướng chính" className="hidden xl:block">
          <ul className="flex">
            {NAV.map((m) => (
              <li key={m.label} className="group relative">
                <Link href={m.href} className="block px-1.5 py-2.5 text-sm font-semibold whitespace-nowrap text-navy hover:text-sign">
                  {m.label}
                  {m.con ? <span aria-hidden="true"> ▾</span> : null}
                </Link>
                {m.con ? (
                  <ul className="invisible absolute top-full left-0 min-w-52 rounded-lg border border-slate-200 bg-white py-2 shadow-lg group-focus-within:visible group-hover:visible">
                    {m.con.map(([href, label]) => (
                      <li key={href}>
                        <Link href={href} className="block px-4 py-2.5 text-navy hover:bg-mist">{label}</Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center gap-2.5">
          <Link href="/login" className="rounded-lg bg-sign px-4 py-2 text-sm font-extrabold whitespace-nowrap text-white shadow-sm ring-1 ring-white/25 transition hover:brightness-110">
            Đăng nhập
          </Link>
          <div className="hidden shrink-0 sm:block">{call}</div>
        </div>
      </div>
      {/* Màn hình hẹp: hàng menu cuộn ngang, không cần nút mở đóng */}
      <nav aria-label="Điều hướng" className="border-t border-slate-200 xl:hidden">
        <ul className={`${wrap} flex overflow-x-auto`}>
          {NAV.map((m) => (
            <li key={m.label} className="shrink-0">
              <Link href={m.href} className="block px-3 py-3 font-semibold text-navy">{m.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

const LIEN_KET: [string, string][] = [
  ["/", "Trang chủ"],
  ["/thi-thu", "Thi thử online"],
  ["/tin-tuc", "Tin mới"],
  ["/hoi-dap", "Hỏi đáp"],
  ["/lien-he", "Liên hệ"],
  ["/gioi-thieu", "Giới thiệu"],
];
const KHOA_HOC: [string, string][] = [
  ["/khoa-hoc/hang-b", "Bằng ô tô hạng B"],
  ["/khoa-hoc/hang-c1", "Bằng xe tải hạng C1"],
  ["/hoc-phi", "Học phí"],
  ["/lich-khai-giang", "Lịch khai giảng"],
  ["/dang-ky", "Đăng ký học"],
  ["/tra-cuu", "Tra cứu hồ sơ"],
];

export async function Footer() {
  const info = await getSiteInfo();
  return (
    <footer className="bg-navy pt-12 pb-24 text-white">
      <div className={`${wrap} grid gap-10 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1.6fr_1.4fr]`}>
        {[LIEN_KET, KHOA_HOC].map((list) => (
          <ul key={list[0][0]} className="space-y-3 font-semibold">
            {list.map(([href, label]) => (
              <li key={href}><Link href={href} className="hover:text-marking">{label}</Link></li>
            ))}
          </ul>
        ))}
        {info.address ? (
          <iframe
            title="Bản đồ đến trung tâm"
            src={`https://www.google.com/maps?q=${encodeURIComponent(info.address)}&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-60 w-full rounded-lg border-0 bg-mist"
          />
        ) : null}
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={info.logo_url || "/logo.svg?v=2"} alt="" width={64} height={64} decoding="async" loading="lazy" className="size-16 object-contain" />
          <p className="text-lg font-extrabold">{info.center_name}</p>
          {info.address ? <p>{info.address}</p> : null}
          {info.hotline ? (
            <p>Hotline: <a className="font-extrabold text-marking" href={telHref(info.hotline)}>{info.hotline}</a></p>
          ) : null}
          {info.working_hours ? <p>Giờ làm việc: {info.working_hours}</p> : null}
          {info.zalo ? <p><a className="underline" href={zaloHref(info.zalo)}>Nhắn Zalo</a></p> : null}
          {info.facebook?.startsWith("https://") ? <p><a className="underline" href={info.facebook}>Facebook</a></p> : null}
        </div>
      </div>
      <p className={`${wrap} mt-10 border-t border-white/20 pt-5 text-center text-sm`}>
        © {info.center_name ?? "Lái xe Minh Huy"}.
      </p>
    </footer>
  );
}

export async function NutGoiNoi() {
  const { hotline, zalo } = await getSiteInfo();
  const tron = "fixed bottom-4 z-20 flex size-14 items-center justify-center rounded-full shadow-lg ring-4 ring-white";
  return (
    <>
      <a href="#" className="fixed right-4 bottom-20 z-20 rounded-full bg-white px-3 py-2 text-xs font-extrabold text-sign shadow-md ring-1 ring-slate-200">
        ↑ Đầu trang
      </a>
      {zalo ? (
        <a href={zaloHref(zalo)} aria-label="Nhắn Zalo" rel="noopener noreferrer" target="_blank" className={`${tron} song left-4 bg-[#0068ff] text-sm font-extrabold text-white`}>
          Zalo
        </a>
      ) : null}
      {hotline ? (
        <a href={telHref(hotline)} aria-label={`Gọi ${hotline}`} className={`${tron} song right-4 bg-marking text-navy`}>
          <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden="true">
            <path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.2.4 2.4.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.3 0 .7-.2 1z" />
          </svg>
        </a>
      ) : null}
    </>
  );
}
