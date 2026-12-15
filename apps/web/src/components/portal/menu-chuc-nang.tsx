"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

type Muc = { href: string; label: string };

// Mục đang mở: href dài nhất khớp đường dẫn hiện tại (vd /admin/dat/reports không làm sáng /admin/dat)
// khoa: học viên chờ kích hoạt, trang nào ngoài menu (kể cả trang không gọi API) đều đưa về mục đầu (Học phí)
export function MenuChucNang({ items, khoa = false }: { items: Muc[]; khoa?: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const duocPhep = items.some((i) => path === i.href || path.startsWith(`${i.href}/`));
  useEffect(() => {
    if (khoa && !duocPhep) router.replace(items[0].href);
  }, [khoa, duocPhep, items, router]);
  const dangMo = items
    .filter((i) => path === i.href || path.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label="Chức năng" className="mt-4 rounded-xl bg-white/10 p-2 ring-1 ring-white/20">
      <ul className="flex gap-1 overflow-x-auto md:block md:space-y-1 md:overflow-visible">
        {items.map((item) => {
          const mo = item.href === dangMo;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch
                onMouseEnter={() => router.prefetch(item.href)}
                onFocus={() => router.prefetch(item.href)}
                aria-current={mo ? "page" : undefined}
                className={`block whitespace-nowrap rounded-lg border-l-4 px-3 py-3 text-base font-semibold transition-colors md:py-2.5 ${
                  mo
                    ? "border-marking bg-white text-navy shadow-md"
                    : "border-transparent text-white hover:bg-white/15"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
