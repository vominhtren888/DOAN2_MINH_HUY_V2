import type { Metadata } from "next";
import { BangHocPhi } from "@/components/blocks";
import { NutGoi, TieuDeTrang, NutDangKy, Section } from "@/components/ui";
import { getClasses, getSiteInfo, money } from "@/lib/api";

export const metadata: Metadata = { title: "Học phí" };

export default async function Page() {
  const [classes, info] = await Promise.all([getClasses(), getSiteInfo()]);
  const extraB = Number(info.extra_practice_fee_b || info.extra_practice_fee);
  const extraC1 = Number(info.extra_practice_fee_c1 || info.extra_practice_fee);
  return (
    <>
      <TieuDeTrang title="Học phí hạng B và C1" intro="Đóng toàn bộ học phí một lần ngay khi cấp tài khoản để kích hoạt học tập (mức demo: 2.000đ)." />
      <Section title="Bảng so sánh">
        <BangHocPhi classes={classes} />
        <ul className="mt-5 list-disc space-y-1 pl-5">
          {[...new Set(classes.flatMap((c) => c.courses.map((k) => k.description)))].map((d) => (
            <li key={d}>{d}.</li>
          ))}
          {extraB && extraC1 && extraB !== extraC1 ? (
            <li>Giá thuê sân tập sa hình thêm: hạng B {money(extraB)}/giờ, hạng C1 {money(extraC1)}/giờ, không bắt buộc.</li>
          ) : extraB || extraC1 ? (
            <li>Giá thuê sân tập sa hình thêm: {money(extraB || extraC1)}/giờ, không bắt buộc.</li>
          ) : null}
        </ul>
        <div className="mt-6 flex flex-wrap gap-4">
          <NutDangKy />
          <NutGoi info={info} />
        </div>
      </Section>
    </>
  );
}
