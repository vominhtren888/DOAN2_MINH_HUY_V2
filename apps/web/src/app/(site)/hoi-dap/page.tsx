import type { Metadata } from "next";
import { DanhSachHoiDap } from "@/components/blocks";
import { NutGoi, TieuDeTrang, Section } from "@/components/ui";
import { getClasses, getFaqs, getSiteInfo } from "@/lib/api";
import { faqMacDinh } from "@/lib/faq";

export const metadata: Metadata = { title: "Hỏi đáp" };

export default async function Page() {
  const [faqs, info, classes] = await Promise.all([getFaqs(), getSiteInfo(), getClasses()]);
  const groups = Map.groupBy(faqs.length ? faqs : faqMacDinh(classes, info), (f) => f.group);
  return (
    <>
      <TieuDeTrang title="Hỏi đáp" />
      {[...groups].map(([group, items]) => (
        <Section key={group} title={group}>
          <DanhSachHoiDap faqs={items} />
        </Section>
      ))}
      <Section title="Còn điều muốn hỏi?" intro="Gọi trung tâm để được trả lời trực tiếp.">
        <NutGoi info={info} />
      </Section>
    </>
  );
}
