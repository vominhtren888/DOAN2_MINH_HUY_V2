import type { Metadata } from "next";
import { TheKhoaHoc, Portal, Teacher } from "@/components/blocks";
import { TieuDeTrang, Section } from "@/components/ui";
import { getClasses, getSiteInfo } from "@/lib/api";

export const metadata: Metadata = { title: "Giới thiệu" };

export default async function Page() {
  const [classes, info] = await Promise.all([getClasses(), getSiteInfo()]);
  return (
    <>
      <TieuDeTrang title={info.center_name ?? "Giới thiệu trung tâm"} intro={info.address} />
      <Section title="Khóa đang đào tạo">
        <TheKhoaHoc classes={classes} info={info} />
      </Section>
      {info.teacher ? (
        <Section title="Giáo viên" tone="mist">
          <Teacher name={info.teacher} />
        </Section>
      ) : null}
      <Section title="Theo dõi việc học minh bạch">
        <Portal />
      </Section>
    </>
  );
}
