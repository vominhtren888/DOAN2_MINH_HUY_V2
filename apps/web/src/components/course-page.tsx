import Link from "next/link";
import { gearbox, getClass, getSiteInfo, type LicenseClass, money, type SiteInfo } from "@/lib/api";
import { tenGiayTo } from "@/lib/groupa";
import { Anh } from "./anh";
import { DanhGia } from "./demo-blocks";
import { BangDat, giaCua, LoTrinh, Tich } from "./blocks";
import { NutDangKy, NutGoi, NutZalo, Section, wrap, zaloHref } from "./ui";

type Code = "B" | "C1";

export async function TrangKhoaHoc({ code }: { code: Code }) {
  const [course, info] = await Promise.all([getClass(code), getSiteInfo()]);
  const isB = code === "B";
  const extra = Number((isB ? info.extra_practice_fee_b : info.extra_practice_fee_c1) || info.extra_practice_fee);
  const first = course.courses[0];
  const xe = isB ? "ô tô hạng B" : "xe tải hạng C1";
  const nhanh: [string, string][] = [
    ["#hoc-phi", "Học phí"],
    ["#xe", isB ? "Số sàn hay tự động" : "C1 lái xe gì"],
    ["#ho-so", "Hồ sơ"],
    ["#quy-trinh", "Quy trình"],
    ["#dia-diem", "Địa điểm"],
    ["#hoi-dap", "Hỏi đáp"],
  ];
  const facts = [
    isB ? ["Hình thức", course.courses.map((k) => gearbox[k.transmission]).join(" và ")] : ["Xe được lái", "Tải trên 3.500 đến 7.500 kg"],
    ["Học phí trọn gói", giaCua(course)],
    ["Khai giảng", info.intake_schedule],
    ["Thời gian học", info.duration],
  ].filter(([, v]) => v);
  const noiBat: [string, string, string, string][] = [
    ["Học phí công khai", "Một mức trọn gói, ghi rõ khoản đã gồm và khoản phát sinh trước khi bạn đăng ký.", "#hoc-phi", "Xem học phí"],
    ["Chia hai đợt đóng", "Đóng đủ một lần hoặc đóng một nửa khi đăng ký, phần còn lại trước khi thi.", "#hoc-phi", "Xem cách đóng"],
    ["Thực hành có DAT", "Quãng đường và giờ lái được ghi nhận, học viên xem được tiến độ của mình.", "#dat", "Xem mốc DAT"],
    ["Thi thử miễn phí", "Làm đề tính giờ ngay trên web, không cần đăng nhập.", `/thi-thu/lam-bai?hang=${code}`, "Thi thử ngay"],
    ["Theo dõi hồ sơ", "Tra cứu trạng thái bằng mã đăng ký và số điện thoại.", "/tra-cuu", "Tra cứu hồ sơ"],
    ["Liên hệ rõ ràng", "Một địa chỉ, một số điện thoại dùng cho cả gọi và Zalo.", "#dia-diem", "Xem bản đồ"],
  ];
  const hoiDap: [string, string][] = [
    [`Học ${xe} cần bao nhiêu tuổi?`, `Từ đủ ${course.minAge} tuổi.`],
    ["Học phí đã gồm những gì?", first?.description ?? "Liên hệ trung tâm để được tư vấn."],
    ["Hình thức đóng học phí như thế nào?", "Học viên đóng toàn bộ học phí một lần ngay khi cấp tài khoản để kích hoạt đầy đủ chức năng học tập (mức demo: 2.000đ)."],
    ["Thời gian học bao lâu?", info.duration ? `Khoảng ${info.duration}.` : "Liên hệ trung tâm để được tư vấn."],
  ];

  return (
    <>
      <div className="bg-mist">
        <div className={`${wrap} grid items-center gap-10 py-12 lg:grid-cols-2`}>
          <div className="vao">
            <h1 className="text-3xl font-extrabold sm:text-5xl">Học lái {isB ? "xe ô tô hạng B" : "xe tải hạng C1"} tại Bạc Liêu, Cà Mau</h1>
            <p className="mt-4">
              {info.center_name} đào tạo lái {xe}: lý thuyết, thực hành sa hình và đường trường, hướng dẫn hồ sơ đến ngày sát hạch.
            </p>
            <dl className="mt-6 grid grid-cols-2 gap-3">
              {facts.map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
                  <dt className="text-sm">{label}</dt>
                  <dd className={`mt-1 font-extrabold ${label === "Học phí trọn gói" ? "text-xl text-stop" : "text-navy"}`}>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap gap-3">
              <NutDangKy hang={code} />
              <NutZalo info={info} />
              <NutGoi info={info} />
            </div>
          </div>
          <Anh anh={isB ? "nuLaiXe" : "xeTai"} preload className="rounded-2xl shadow-xl" />
        </div>
      </div>

      <nav aria-label="Xem nhanh" className={`${wrap} flex flex-wrap items-center justify-center gap-2 py-6`}>
        <span className="font-semibold">Xem nhanh:</span>
        {nhanh.map(([href, label]) => (
          <a key={href} href={href} className="rounded-full border border-slate-300 px-4 py-2.5 font-semibold text-navy hover:bg-mist">
            {label}
          </a>
        ))}
      </nav>

      <Section title={`Vì sao chọn học ${xe} tại Minh Huy`}>
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {noiBat.map(([title, text, href, label]) => (
            <li key={title} className="flex flex-col rounded-2xl border border-slate-200 p-6">
              <Tich />
              <h3 className="mt-3 text-lg font-extrabold">{title}</h3>
              <p className="mt-2 mb-4">{text}</p>
              <Link href={href} className="mt-auto font-extrabold text-sign hover:underline">{label}</Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="hoc-phi" tone="mist" title={`Học ${xe} trọn gói bao nhiêu tiền?`} intro={first?.description}>
        <div className="mx-auto flex max-w-4xl flex-wrap justify-center gap-6">
          {course.courses.map((k) => (
            <GoiHoc key={k.transmission} code={code} goi={k} course={course} info={info} />
          ))}
        </div>
        <div className="mx-auto mt-6 grid max-w-4xl gap-6 md:grid-cols-2">
          <Hop title="Đã bao gồm" dong={["Lệ phí thi", "Khám sức khỏe", "1 giờ tập sa hình"]}>
            {extra ? <p className="mt-4"><strong>Phát sinh khi cần:</strong> thuê sân tập sa hình thêm {money(extra)}/giờ, không bắt buộc.</p> : null}
          </Hop>
          <Hop
            title="Thanh toán"
            dong={[
              "Đóng toàn bộ học phí một lần ngay khi cấp tài khoản để kích hoạt học tập",
              "Đóng online qua VietQR PayOS trong cổng học viên hoặc nộp trực tiếp tại trung tâm",
              "Tự động mở khóa học tập và xuất hóa đơn PDF ngay sau khi hoàn tất",
            ]}
          >
            <p className="mt-4"><Link href="/hoc-phi" className="font-extrabold text-sign underline">So sánh học phí hai hạng</Link></p>
          </Hop>
        </div>
      </Section>

      <Section id="xe" title={isB ? "Nên học số sàn hay số tự động?" : "Bằng C1 lái được xe gì?"}>
        <div className="mx-auto max-w-3xl space-y-3">
          {isB ? (
            <>
              <p><strong>Số sàn:</strong> lái được cả xe số sàn và xe số tự động.</p>
              <p><strong>Số tự động:</strong> thao tác đơn giản hơn, chỉ lái xe số tự động.</p>
            </>
          ) : null}
          <p><strong>Xe được lái:</strong> {course.vehicles}.</p>
          <p><strong>Thời hạn giấy phép:</strong> {course.validityYears} năm.</p>
          <p>
            <strong>Chương trình:</strong> {Math.max(course.trainingHoursManual, course.trainingHoursAuto)} giờ học,{" "}
            {course.trainingKm.toLocaleString("vi-VN")} km thực hành.
          </p>
        </div>
        <div id="dat" className="mt-10 scroll-mt-32">
          <h3 className="mb-4 text-center text-2xl font-extrabold">Mốc thực hành DAT</h3>
          <BangDat classes={[course]} />
        </div>
      </Section>

      <Section id="ho-so" tone="mist" title="Hồ sơ cần chuẩn bị">
        <ul className="mx-auto max-w-2xl space-y-2">
          {Object.values(tenGiayTo).map((ten) => (
            <li key={ten} className="flex gap-3"><Tich /><span>{ten}</span></li>
          ))}
        </ul>
        <p className="mt-6 text-center">
          <Link href="/huong-dan-ho-so" className="font-extrabold text-sign underline">Xem hướng dẫn hồ sơ</Link>
        </p>
      </Section>

      <Section id="quy-trinh" title="Quy trình học và thi">
        <LoTrinh />
      </Section>

      <DanhGia />

      <Section id="dia-diem" tone="mist" title={`Đăng ký học ${xe} ở đâu?`} intro={info.address}>
        {info.address ? (
          <iframe
            title="Bản đồ trung tâm"
            src={`https://www.google.com/maps?q=${encodeURIComponent(info.address)}&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-80 w-full rounded-2xl border-0 bg-white"
          />
        ) : null}
      </Section>

      <Section id="hoi-dap" title={`Hỏi đáp về ${xe}`}>
        <div className="mx-auto max-w-3xl space-y-3">
          {hoiDap.map(([q, a]) => (
            <details key={q} className="rounded-xl border border-slate-200 p-4">
              <summary className="cursor-pointer font-extrabold text-navy">{q}</summary>
              <p className="mt-2">{a}</p>
            </details>
          ))}
        </div>
      </Section>
    </>
  );
}

function GoiHoc({ code, goi, course, info }: { code: Code; goi: LicenseClass["courses"][number]; course: LicenseClass; info: SiteInfo }) {
  const dat = course.datRequirements.find((d) => d.transmission === goi.transmission);
  const rows = [
    ["Lái đường trường (DAT)", dat ? `${dat.minKm.toLocaleString("vi-VN")} km, ${dat.minHours} giờ` : null],
    ["Thời gian học", info.duration],
    ["Thanh toán", "Đóng toàn bộ một lần khi nhập học"],
  ].filter(([, v]) => v);
  return (
    <article className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-navy bg-white">
      <h3 className="bg-navy py-4 text-center text-xl font-extrabold text-marking">
        {code} {gearbox[goi.transmission].toLowerCase()}
      </h3>
      <div className="p-6">
        <p className="text-center text-4xl font-extrabold text-stop tabular-nums">{money(goi.tuition)}</p>
        <dl className="mt-4 divide-y divide-slate-200">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-3">
              <dt>{label}</dt>
              <dd className="text-right font-extrabold text-navy">{value}</dd>
            </div>
          ))}
        </dl>
        {info.zalo ? (
          <a href={zaloHref(info.zalo)} target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-12 items-center justify-center rounded-lg bg-[#0068ff] font-extrabold text-white hover:brightness-90">
            Tư vấn Zalo
          </a>
        ) : null}
      </div>
    </article>
  );
}

function Hop({ title, dong, children }: { title: string; dong: string[]; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <h3 className="text-center text-xl font-extrabold">{title}</h3>
      <ul className="mt-4 space-y-2">
        {dong.map((d) => (
          <li key={d} className="flex gap-3"><Tich /><span>{d}</span></li>
        ))}
      </ul>
      {children}
    </div>
  );
}
