import type { Metadata } from "next";
import { BangHocPhi } from "@/components/blocks";
import { NutGoi, TieuDeTrang, NutDangKy, Section } from "@/components/ui";
import { getClasses, getSiteInfo, money } from "@/lib/api";

export const metadata: Metadata = { title: "Học phí" };

export default async function Page() {
  const [classes, info] = await Promise.all([getClasses(), getSiteInfo()]);
  const extra = Number(info.extra_practice_fee);
  return (
    <>
      <TieuDeTrang title="Học phí hạng B và C1" intro="Đóng đủ một lần, hoặc chia hai đợt mỗi đợt một nửa." />
      <Section title="Bảng so sánh">
        <BangHocPhi classes={classes} />
        <ul className="mt-5 list-disc space-y-1 pl-5">
          {[...new Set(classes.flatMap((c) => c.courses.map((k) => k.description)))].map((d) => (
            <li key={d}>{d}.</li>
          ))}
          {extra ? <li>Giờ tập sa hình thêm: {money(extra)}/giờ, không bắt buộc.</li> : null}
        </ul>
        <div className="mt-6 flex flex-wrap gap-4">
          <NutDangKy />
          <NutGoi info={info} />
        </div>
      </Section>
    </>
  );
}
