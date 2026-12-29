import Link from "next/link";
import { Anh, ANH } from "@/components/anh";
import {
  BangDat,
  DanhSachBaiViet,
  DanhSachHoiDap,
  DanhSachKhaiGiang,
  giaCua,
  LoTrinh,
  SoSanhHang,
  TheKhoaHoc,
  Tich,
} from "@/components/blocks";
import { Carousel } from "@/components/carousel";
import { DanhGia, DoiNgu, Sao } from "@/components/demo-blocks";
import { NutDangKy, NutZalo, Section, wrap } from "@/components/ui";
import { getClasses, getFaqs, getIntakes, getPosts, getSiteInfo, telHref } from "@/lib/api";
import { DEMO, SO_LIEU_MAU } from "@/lib/demo";
import { faqMacDinh } from "@/lib/faq";
import { FormTuVan } from "./dang-ky/register-forms";

const LY_DO = [
  ["Học phí trọn gói", "Đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình."],
  ["Thanh toán gọn 1 lần", "Đóng toàn bộ học phí ngay khi cấp tài khoản để mở khóa học tập ngay."],
  ["Theo dõi DAT", "Xem số km và giờ lái đường trường của chính mình."],
  ["Ôn thi trên web", "Học viên ôn bộ 600 câu và thi thử trên điện thoại, máy tính."],
];

const THU_VIEN: [keyof typeof ANH, string][] = [
  ["sanXe", "Sân xe tập lái"],
  ["baiDanhSo", "Tập ghép xe vào ô"],
  ["tayLai", "Làm quen vô lăng"],
  ["xeTaiDeo", "Xe tải hạng C1"],
  ["danDuong", "Theo dõi hành trình"],
  ["phoSaiGon", "Lái trong phố"],
];

const HUONG_DAN: [string, string, keyof typeof ANH, string][] = [
  ["/quy-dinh-moi", "Quy định mới về đào tạo và sát hạch", "duongPho", "Những thay đổi cần biết trước khi đăng ký."],
  ["/huong-dan-ho-so", "Hồ sơ học lái xe cần gì", "tayLai", "Giấy tờ cần chuẩn bị và các bước nộp."],
  ["/thi-thu", "Ôn 600 câu và thi thử thế nào", "nuLaiXe", "Cấu trúc đề hạng B, C1 và cách luyện."],
];

export default async function Home() {
  const [info, classes, intakes, faqs, posts] = await Promise.all([
    getSiteInfo(),
    getClasses(),
    getIntakes(),
    getFaqs(),
    getPosts(),
  ]);
  const so = [
    [classes.map((c) => c.code).join(", "), "Hạng đào tạo"],
    ...(DEMO ? SO_LIEU_MAU : [["600", "Câu hỏi lý thuyết"], ["60", "Câu điểm liệt"], ["2", "Đợt đóng học phí"]]),
  ];
  const hoiDap = faqs.length ? faqs : faqMacDinh(classes, info);
  return (
    <>
      <div className="bg-gradient-to-r from-mist to-white">
        <div className={`${wrap} grid items-center gap-10 py-10 lg:grid-cols-2 lg:py-16`}>
          <div className="vao">
            {DEMO ? <Sao /> : (
              <p className="inline-block rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white">
                Đang nhận hồ sơ hạng {classes.map((c) => c.code).join(" và ")}
              </p>
            )}
            <h1 className="mt-5 text-4xl leading-tight font-extrabold sm:text-5xl">
              Trung tâm đào tạo lái xe ô tô Minh Huy tại Bạc Liêu
            </h1>
            <p className="mt-4 text-xl font-extrabold text-stop">
              {classes.map((c) => `Hạng ${c.code}: ${giaCua(c)}`).join(", ")}
            </p>
            <ul className="mt-5 space-y-3">
              {["Học lái ô tô hạng B và xe tải hạng C1", "Học phí trọn gói, đóng được hai đợt", "Ôn lý thuyết và thi thử ngay trên web"].map((t) => (
                <li key={t} className="flex gap-3">
                  <Tich />
                  {t}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <NutDangKy />
            </div>
          </div>
          <Carousel auto interval={3000} label="Ảnh học lái xe" className="rounded-2xl shadow-xl">
            {(["namLaiXe", "nuBenXe", "sanXe", "nuAoDai"] as const).map((a, i) => (
              <li key={a} className="w-full shrink-0 snap-start">
                <Anh anh={a} preload={i === 0} />
              </li>
            ))}
          </Carousel>
        </div>
      </div>

      <div className="bg-navy text-white">
        <dl className={`${wrap} grid grid-cols-2 gap-6 py-8 text-center lg:grid-cols-4`}>
          {so.map(([gia, nhan]) => (
            <div key={nhan} className="flex flex-col-reverse">
              <dt className="text-sm">{nhan}</dt>
              <dd className="text-3xl font-extrabold text-marking">{gia}</dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="py-16">
        <div className={`${wrap} grid items-center gap-10 lg:grid-cols-2`}>
          <Anh anh="namXeCo" className="rounded-2xl" />
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">Học lái xe ô tô ở Minh Huy</h2>
            <p className="mt-4">
              Trung tâm đào tạo hạng B và C1. Bạn có thể đăng ký trực tuyến, nộp hồ sơ tại văn phòng, rồi theo dõi
              lịch học và tiến độ trên tài khoản học viên.
            </p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {LY_DO.map(([ten, mo]) => (
                <li key={ten} className="rounded-r-xl border-l-4 border-stop bg-mist p-4">
                  <h3 className="font-extrabold">{ten}</h3>
                  <p className="mt-1 text-sm">{mo}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Section title="Khóa học đang mở đăng ký" tone="mist">
        <TheKhoaHoc classes={classes} info={info} />
      </Section>

      <Section title="Hai hạng bằng khác nhau thế nào?">
        <SoSanhHang classes={classes} duration={info.duration} />
        <p className="mt-4 text-center">
          <Link href="/hoc-phi" className="font-semibold text-sign underline">Xem số tiền từng đợt</Link>
        </p>
      </Section>

      <Section title="5 bước để có bằng lái" intro="Từ ngày đăng ký đến lúc cầm giấy phép trên tay." tone="mist">
        <LoTrinh />
      </Section>

      <Section title="Lịch khai giảng">
        <div className="rounded-2xl bg-mist p-6 sm:p-8">
          <DanhSachKhaiGiang intakes={intakes.slice(0, 6)} info={info} />
        </div>
      </Section>

      <Section title="Thanh toán học phí an toàn" intro="Chỉ đóng học phí qua hai cách dưới đây. Mọi khoản đã đóng đều hiện trong cổng học viên." tone="mist">
        <ul className="mx-auto grid max-w-3xl gap-6 md:grid-cols-2">
          <li className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
            <h3 className="text-xl font-extrabold">Tại văn phòng trung tâm</h3>
            <p className="mt-2">{info.address}</p>
          </li>
          <li className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
            <h3 className="text-xl font-extrabold">Trực tuyến qua PayOS</h3>
            <p className="mt-2">Quét mã trong cổng học viên sau khi có tài khoản.</p>
            <Link href="/login" className="mt-4 inline-flex min-h-12 items-center rounded-lg bg-sign px-6 font-extrabold text-white hover:bg-navy">
              Vào cổng học viên
            </Link>
          </li>
        </ul>
      </Section>

      <Section title="Sân tập, xe tập lái và đường trường">
        <Carousel label="Thư viện ảnh" className="gap-6">
          {THU_VIEN.map(([a, ten]) => (
            <li key={a} className="w-full shrink-0 snap-start text-center sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)]">
              <Anh anh={a} className="rounded-xl" sizes="(min-width: 64rem) 22rem, (min-width: 40rem) 50vw, 100vw" />
              <p className="mt-2 font-semibold">{ten}</p>
            </li>
          ))}
        </Carousel>
      </Section>

      <Section title="Mốc thực hành DAT" tone="mist">
        <BangDat classes={classes} />
      </Section>

      <DoiNgu teacher={info.teacher} />

      <DanhGia />

      <Section title="Câu hỏi thường gặp">
        <DanhSachHoiDap faqs={hoiDap.slice(0, 7)} />
        <p className="mt-6 text-center">
          <Link href="/hoi-dap" className="font-semibold text-sign underline">Xem tất cả câu hỏi</Link>
        </p>
      </Section>

      <section id="tu-van" className="bg-mist py-16">
        <div className={`${wrap} grid gap-10 lg:grid-cols-2`}>
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">Để lại số điện thoại, trung tâm gọi lại</h2>
            <p className="mt-3">Hỏi về hạng bằng, học phí và ngày khai giảng.</p>
            <ul className="mt-6 space-y-3">
              {info.hotline ? (
                <li><a href={telHref(info.hotline)} className="text-xl font-extrabold text-stop">{info.hotline}</a></li>
              ) : null}
              {info.address ? <li>{info.address}</li> : null}
              {info.working_hours ? <li>{info.working_hours}</li> : null}
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <NutZalo info={info} />
              {info.address ? (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(info.address)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center rounded-lg border-2 border-navy px-5 font-extrabold text-navy"
                >
                  Chỉ đường Google Maps
                </a>
              ) : null}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-md">
            <FormTuVan codes={classes.map((c) => c.code)} />
          </div>
        </div>
      </section>

      <Section title="Kinh nghiệm thi và luật mới">
        {posts.length ? (
          <DanhSachBaiViet posts={posts.slice(0, 3)} />
        ) : (
          <ul className="grid gap-6 md:grid-cols-3">
            {HUONG_DAN.map(([href, ten, anh, mo]) => (
              <li key={href}>
                <Link href={href} className="group block h-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <Anh anh={anh} sizes="(min-width: 48rem) 22rem, 100vw" />
                  <div className="p-5">
                    <h3 className="text-lg font-extrabold group-hover:text-sign">{ten}</h3>
                    <p className="mt-2 text-sm">{mo}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-8 text-center">
          <Link href="/tin-tuc" className="inline-flex min-h-12 items-center rounded-lg bg-navy px-6 font-extrabold text-white">
            Xem tất cả tin tức
          </Link>
        </p>
      </Section>
    </>
  );
}
