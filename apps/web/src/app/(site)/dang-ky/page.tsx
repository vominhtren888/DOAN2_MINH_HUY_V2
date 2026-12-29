import type { Metadata } from "next";
import { TieuDeTrang, wrap } from "@/components/ui";
import { date, getClasses, getIntakes, getSiteInfo, money, telHref } from "@/lib/api";
import { FormDangKy } from "./register-forms";

export const metadata: Metadata = { title: "Đăng ký học" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ hang?: string; loai?: string }>;
}) {
  const [{ hang, loai }, classes, intakes, info] = await Promise.all([
    searchParams,
    getClasses(),
    getIntakes(),
    getSiteInfo(),
  ]);
  const options = classes.map((c) => ({
    code: c.code,
    gearboxes: c.courses.map((k) => ({
      transmission: k.transmission,
      tuition: money(k.tuition),
      installments: [
        {
          label: `Đóng toàn bộ một lần: ${money(k.tuition)}`,
          note: "Hoàn tất học phí ngay khi cấp tài khoản để mở khóa toàn bộ chức năng học tập",
        },
      ],
      description: k.description,
    })),
    intakes: intakes
      .filter((i) => i.licenseClassCode === c.code)
      .map((i) => ({ id: i.id, label: date(i.startDate) })),
  }));
  return (
    <>
      <TieuDeTrang
        title="Đăng ký học lái xe"
        intro="Để lại số điện thoại để được tư vấn, hoặc gửi luôn hồ sơ đăng ký khóa học."
      />
      <div className={`${wrap} py-10`}>
        <FormDangKy
          classes={options}
          defaultClass={options.some((c) => c.code === hang) ? hang! : options[0]?.code}
          defaultCourse={loai === "khoa-hoc"}
          hotline={info.hotline ? { text: info.hotline, href: telHref(info.hotline) } : null}
        />
      </div>
    </>
  );
}
