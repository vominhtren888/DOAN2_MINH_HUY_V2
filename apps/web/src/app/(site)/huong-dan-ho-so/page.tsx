import type { Metadata } from "next";
import Link from "next/link";
import { TieuDeTrang, Section } from "@/components/ui";
import { getClasses, getSiteInfo } from "@/lib/api";
import { tenGiayTo } from "@/lib/groupa";

export const metadata: Metadata = { title: "Hướng dẫn hồ sơ" };

export default async function Page() {
  const [classes, info] = await Promise.all([getClasses(), getSiteInfo()]);
  return (
    <>
      <TieuDeTrang title="Hướng dẫn hồ sơ" />
      <Section title="Giấy tờ cần nộp">
        <ul className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-3">
          {Object.values(tenGiayTo).map((ten) => (
            <li key={ten} className="rounded-2xl border-2 border-sign/30 bg-white p-6 text-center text-xl font-extrabold shadow-sm">
              {ten}
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Độ tuổi" tone="mist">
        <ul className="mx-auto grid max-w-2xl gap-4 sm:grid-cols-2">
          {classes.map((c) => (
            <li key={c.code} className="rounded-2xl border-2 border-sign/30 bg-white p-6 text-center shadow-sm">
              <span className="block text-2xl font-extrabold text-sign">Hạng {c.code}</span>
              <span className="mt-1 block text-xl">từ đủ {c.minAge} tuổi</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Các bước">
        <ol className="mx-auto max-w-2xl space-y-4">
          {[
            <><Link href="/dang-ky" className="underline">Đăng ký khóa học</Link> và giữ lại mã đăng ký.</>,
            <>Trung tâm liên hệ để tư vấn và nhận giấy tờ.</>,
            <><Link href="/tra-cuu" className="underline">Tra cứu trạng thái hồ sơ</Link> bằng mã đăng ký và số điện thoại.</>,
            <>Hồ sơ được duyệt thì trung tâm cấp tài khoản và xếp lớp.</>,
          ].map((noiDung, i) => (
            <li key={i} className="flex items-center gap-4 rounded-2xl border-2 border-sign/30 bg-white p-5 text-xl shadow-sm">
              <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sign text-2xl font-extrabold text-white">{i + 1}</span>
              <span>{noiDung}</span>
            </li>
          ))}
        </ol>
        <div className="mt-8 text-center text-lg">
          {info.hotline ? <p>Hotline: <strong>{info.hotline}</strong></p> : null}
          {info.address ? <p>Địa chỉ: {info.address}</p> : null}
        </div>
      </Section>
    </>
  );
}
