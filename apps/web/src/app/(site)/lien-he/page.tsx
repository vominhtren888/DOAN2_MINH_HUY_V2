import type { Metadata } from "next";
import { NutGoi, NutZalo, TieuDeTrang, NutDangKy, Section } from "@/components/ui";
import { getClasses, getSiteInfo } from "@/lib/api";
import { FormTuVan } from "../dang-ky/register-forms";

export const metadata: Metadata = { title: "Liên hệ" };

export default async function Page() {
  const [info, classes] = await Promise.all([getSiteInfo(), getClasses()]);
  return (
    <>
      <TieuDeTrang title="Liên hệ trung tâm" intro="Gọi để được tư vấn hạng bằng, học phí và ngày khai giảng." />
      <Section title="Đến trung tâm">
        <div className="space-y-3 text-lg">
          {info.address ? (
            <p>
              {info.address}.{" "}
              <a
                className="text-sign underline"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(info.address)}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                Xem đường đi
              </a>
            </p>
          ) : null}
          {info.working_hours ? <p>Giờ làm việc: {info.working_hours}</p> : null}
          <div className="flex flex-wrap gap-4">
            <NutDangKy />
            <NutGoi info={info} />
            <NutZalo info={info} />
          </div>
        </div>
      </Section>
      {info.address ? (
        <div className="mx-auto max-w-6xl px-4">
          <iframe
            title="Bản đồ đến trung tâm"
            src={`https://www.google.com/maps?q=${encodeURIComponent(info.address)}&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-80 w-full rounded-2xl border-0 bg-mist"
          />
        </div>
      ) : null}
      <Section title="Gửi yêu cầu tư vấn">
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 p-6 shadow-md">
          <FormTuVan codes={classes.map((c) => c.code)} />
        </div>
      </Section>
    </>
  );
}
