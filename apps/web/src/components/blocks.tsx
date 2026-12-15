import Link from "next/link";
import {
  date,
  type Faq,
  gearbox,
  type Intake,
  type LicenseClass,
  money,
  type PostSummary,
  type SiteInfo,
} from "@/lib/api";
import { Anh } from "./anh";
import { NutDangKy, NutGoi, NutZalo } from "./ui";

export const duongDanHang = (code: string) => `/khoa-hoc/hang-${code.toLowerCase()}`;

/** Giá thấp nhất giữa các gói của một hạng; "Từ" chỉ hiện khi giá khác nhau. */
export function giaCua({ courses }: LicenseClass) {
  if (!courses.length) return null;
  const prices = courses.map((c) => c.tuition);
  const min = Math.min(...prices);
  return `${min === Math.max(...prices) ? "" : "Từ "}${money(min)}`;
}

const ANH_HANG: Record<string, "nuLaiXe" | "xeTai"> = { B: "nuLaiXe", C1: "xeTai" };
const TEN_HANG: Record<string, string> = { B: "Ô tô hạng B", C1: "Xe tải hạng C1" };

export function TheKhoaHoc({ classes, info }: { classes: LicenseClass[]; info: SiteInfo }) {
  return (
    <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-2">
      {classes.map((c) => (
        <article key={c.code} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
          <Anh anh={ANH_HANG[c.code] ?? "duongPho"} sizes="(min-width: 48rem) 28rem, 100vw" />
          <div className="flex flex-1 flex-col p-6 text-center">
            <h3 className="text-2xl font-extrabold">{TEN_HANG[c.code] ?? `Hạng ${c.code}`}</h3>
            <p className="mt-1 text-sm">{c.courses.map((k) => gearbox[k.transmission]).join(" và ")}</p>
            <p className="mt-3 text-4xl font-extrabold text-stop tabular-nums">{giaCua(c)}</p>
            <ul className="mt-5 space-y-2 text-left">
              {[
                c.vehicles,
                c.courses[0]?.description,
                c.courses[0]?.installments.length > 1 ? `Đóng một lần hoặc chia ${c.courses[0].installments.length} đợt` : null,
              ]
                .filter(Boolean)
                .map((dong, i) => (
                  <li key={i} className="flex gap-3">
                    <Tich />
                    <span>{dong}</span>
                  </li>
                ))}
            </ul>
            <div className="mt-6 flex flex-wrap justify-center gap-3 pt-2 md:mt-auto">
              <NutDangKy hang={c.code} />
              <NutZalo info={info} />
              <Link
                href={duongDanHang(c.code)}
                className="inline-flex min-h-12 items-center rounded-lg border-2 border-sign px-5 font-extrabold text-sign hover:bg-mist"
              >
                Xem khóa hạng {c.code}
              </Link>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export function Tich() {
  return (
    <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-sign text-xs text-white">
      ✓
    </span>
  );
}

export function SoSanhHang({ classes, duration }: { classes: LicenseClass[]; duration?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-xl border-collapse bg-white text-left">
        <thead className="bg-navy text-white">
          <tr>
            <th scope="col" className={cell}>Hạng</th>
            <th scope="col" className={cell}>Được lái</th>
            {duration ? <th scope="col" className={cell}>Thời gian học</th> : null}
            <th scope="col" className={cell}>Học phí</th>
          </tr>
        </thead>
        <tbody>
          {classes.map((c) => (
            <tr key={c.code}>
              <th scope="row" className={`${cell} text-xl font-extrabold text-navy`}>{c.code}</th>
              <td className={cell}>{c.vehicles}</td>
              {duration ? <td className={cell}>{duration}</td> : null}
              <td className={`${cell} font-extrabold whitespace-nowrap text-stop`}>{giaCua(c)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const cell = "border border-slate-200 px-4 py-4 align-top";

export function BangHocPhi({ classes }: { classes: LicenseClass[] }) {
  const rows = classes.flatMap((c) => c.courses.map((k) => ({ code: c.code, ...k })));
  const installments = rows.reduce<LicenseClass["courses"][number]["installments"]>(
    (longest, r) => (r.installments.length > longest.length ? r.installments : longest),
    [],
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-xl border-collapse bg-white text-left">
        <thead className="bg-navy text-white">
          <tr>
            <th scope="col" className={cell}>Gói học</th>
            <th scope="col" className={cell}>Đóng đủ một lần</th>
            {installments.map((i) => (
              <th scope="col" key={i.order} className={cell}>
                Đợt {i.order}
                <span className="block text-sm font-normal">{i.dueNote}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.code}-${r.transmission}`}>
              <th scope="row" className={cell}>
                Hạng {r.code}, {gearbox[r.transmission].toLowerCase()}
              </th>
              <td className={`${cell} font-extrabold text-sign`}>{money(r.tuition)}</td>
              {installments.map((i) => {
                const own = r.installments.find((x) => x.order === i.order);
                return (
                  <td key={i.order} className={cell}>{own ? money(own.amount) : ""}</td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BangDat({ classes }: { classes: LicenseClass[] }) {
  const rows = classes.flatMap(({ code, datRequirements: dat }) => {
    // Hai loại hộp số cùng mốc thì gộp thành một dòng
    const same = new Set(dat.map((d) => `${d.minKm}/${d.minHours}/${d.requiresNight}`)).size === 1;
    return (same ? dat.slice(0, 1) : dat).map((d) => ({
      ...d,
      label: `Hạng ${code}${same ? "" : `, ${gearbox[d.transmission].toLowerCase()}`}`,
    }));
  });
  if (!rows.length) return null;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-md border-collapse bg-white text-left">
          <thead className="bg-navy text-white">
            <tr>
              <th scope="col" className={cell}>Loại</th>
              <th scope="col" className={cell}>Quãng đường tối thiểu</th>
              <th scope="col" className={cell}>Giờ lái đường trường</th>
              <th scope="col" className={cell}>Lái ban đêm</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row" className={cell}>{r.label}</th>
                <td className={cell}>{r.minKm.toLocaleString("vi-VN")} km</td>
                <td className={cell}>{r.minHours} giờ</td>
                <td className={cell}>{r.requiresNight ? "Bắt buộc có" : "Không bắt buộc"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm">Mốc DAT theo Thông tư 17/2026/TT-BXD.</p>
    </>
  );
}

const STEPS = [
  ["Đăng ký", "Đăng ký trực tuyến hoặc gọi trung tâm, chọn hạng bằng và loại hộp số."],
  ["Hồ sơ và sức khỏe", "Nộp giấy tờ và khám sức khỏe lái xe."],
  ["Học lý thuyết", "Luật giao thông, biển báo, tình huống khi lái."],
  ["Thực hành", "Tập sa hình và chạy đường trường có thiết bị DAT."],
  ["Sát hạch", "Dự thi và nhận giấy phép lái xe khi đạt."],
];

// Bậc thang đi lên trên màn hình lớn: càng về sau càng gần bằng lái
const BAC = [
  "border-t-blue-600 bg-blue-50 lg:mt-32",
  "border-t-cyan-600 bg-cyan-50 lg:mt-24",
  "border-t-green-600 bg-green-50 lg:mt-16",
  "border-t-orange-500 bg-orange-50 lg:mt-8",
  "border-t-marking bg-marking",
];

export function LoTrinh() {
  return (
    <ol className="grid items-stretch gap-4 md:grid-cols-2 lg:grid-cols-5">
      {STEPS.map(([title, text], i) => (
        <li key={title} className={`rounded-2xl border-t-8 p-5 shadow-sm ${BAC[i]}`}>
          <p className="text-sm font-extrabold text-navy">Bước {i + 1}</p>
          <h3 className="mt-2 text-lg font-extrabold">{title}</h3>
          <p className="mt-2 text-sm text-navy">{text}</p>
        </li>
      ))}
    </ol>
  );
}

const PORTAL = [
  ["Học lý thuyết online", "Học bài trên điện thoại hoặc máy tính, tiến độ tính theo số bài đã hoàn thành."],
  ["Thi thử trực tuyến", "Luyện đề trước ngày sát hạch. Kết quả thi thử không phải kết quả chính thức."],
  ["Tiến độ DAT rõ ràng", "Học viên xem số km, giờ đường trường, giờ đêm của mình; giáo viên theo dõi học viên được phân công."],
];

export function Portal() {
  return (
    <>
      <ul className="grid gap-x-8 gap-y-6 md:grid-cols-3">
        {PORTAL.map(([title, text]) => (
          <li key={title} className="border-l-4 border-sign pl-4">
            <h3 className="text-lg font-extrabold">{title}</h3>
            <p className="mt-2">{text}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function DanhSachKhaiGiang({ intakes, info }: { intakes: Intake[]; info: SiteInfo }) {
  return (
    <div className="space-y-5">
      {info.intake_schedule ? (
        <p className="text-lg">
          Lịch khai giảng thường kỳ: <strong>{info.intake_schedule}</strong>
          {info.duration ? `. Thời gian học ${info.duration}.` : "."}
        </p>
      ) : null}
      {intakes.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {intakes.map((i) => (
            <li key={i.id} className="rounded-lg border-l-4 border-marking bg-white p-4 shadow-sm">
              <span className="block text-xl font-extrabold text-navy">{date(i.startDate)}</span>
              Khai giảng hạng {i.licenseClassCode}
            </li>
          ))}
        </ul>
      ) : (
        <p>Gọi trung tâm để biết ngày khai giảng gần nhất.</p>
      )}
      <div className="flex flex-wrap gap-4">
        <NutDangKy />
        <NutGoi info={info} />
      </div>
    </div>
  );
}

export function Teacher({ name }: { name: string }) {
  return (
    <p className="inline-block rounded-lg border-2 border-sign bg-white px-6 py-4">
      <span className="block text-xl font-extrabold text-navy">{name}</span>
      Giáo viên dạy lái
    </p>
  );
}

export function DanhSachHoiDap({ faqs }: { faqs: Pick<Faq, "id" | "question" | "answer">[] }) {
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      {faqs.map((f) => (
        <details key={f.id} className="group rounded-xl border border-slate-200 bg-white px-5 py-4">
          <summary className="flex cursor-pointer list-none justify-between gap-4 font-extrabold text-navy [&::-webkit-details-marker]:hidden">
            {f.question}
            <span aria-hidden="true" className="text-xl leading-none text-stop group-open:rotate-45">+</span>
          </summary>
          <p className="mt-3 whitespace-pre-line">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function DanhSachBaiViet({ posts }: { posts: PostSummary[] }) {
  return (
    <ul className="grid gap-6 md:grid-cols-3">
      {posts.map((p) => (
        <li key={p.slug} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="h-fit shrink-0 rounded-lg bg-navy px-3 py-2 text-center leading-tight text-white">
            <span className="block text-2xl font-extrabold text-marking">{date(p.publishedAt).slice(0, 2)}</span>
            <span className="text-xs">{date(p.publishedAt).slice(3)}</span>
          </p>
          <div>
            <p className="text-sm">{p.category.name}</p>
            <h3 className="mt-1 text-lg font-extrabold">
              <Link href={`/tin-tuc/${p.slug}`} className="hover:underline">{p.title}</Link>
            </h3>
            <p className="mt-2">{p.summary}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
