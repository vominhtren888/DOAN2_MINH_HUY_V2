import type { Metadata } from "next";
import { DanhSachKhaiGiang } from "@/components/blocks";
import { TieuDeTrang, Section } from "@/components/ui";
import { getIntakes, getSiteInfo } from "@/lib/api";

export const metadata: Metadata = { title: "Lịch khai giảng" };

export default async function Page() {
  const [intakes, info] = await Promise.all([getIntakes(), getSiteInfo()]);
  return (
    <>
      <TieuDeTrang title="Lịch khai giảng" />
      <Section title="Các đợt sắp tới">
        <DanhSachKhaiGiang intakes={intakes} info={info} />
      </Section>
    </>
  );
}
