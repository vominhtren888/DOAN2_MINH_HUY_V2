import { DANH_GIA_MAU, DEMO, GIAO_VIEN_MAU } from "@/lib/demo";
import { Carousel } from "./carousel";
import { Section } from "./ui";

// Chữ viết tắt thay ảnh chân dung: không gắn mặt người trong ảnh kho vào một cái tên.
function ChuDau({ ten }: { ten: string }) {
  const chu = ten.split(" ").slice(-2).map((t) => t[0]).join("");
  return (
    <span aria-hidden="true" className="mx-auto flex size-16 shrink-0 items-center justify-center rounded-full bg-sign text-xl font-extrabold text-white">
      {chu}
    </span>
  );
}

export function Sao({ so = "4,8" }: { so?: string }) {
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-navy px-4 py-2 text-sm font-extrabold text-white">
      {so}
      <span aria-hidden="true" className="tracking-widest text-marking">★★★★★</span>
      <span className="font-semibold">học viên đánh giá</span>
    </p>
  );
}

const the = "w-[80%] shrink-0 snap-start rounded-2xl border border-slate-200 bg-white p-6 sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-4.5rem)/4)]";

export function DoiNgu({ teacher }: { teacher?: string }) {
  const ds = [...(teacher ? [[`Thầy ${teacher}`, "Giáo viên dạy lái"]] : []), ...(DEMO ? GIAO_VIEN_MAU : [])];
  if (!ds.length) return null;
  return (
    <Section title="Đội ngũ giáo viên" intro="Người ngồi cạnh bạn từ buổi đầu cầm lái đến ngày sát hạch.">
      <Carousel auto label="Đội ngũ giáo viên" className="gap-6">
        {ds.map(([ten, mon]) => (
          <li key={ten} className={`${the} text-center`}>
            <ChuDau ten={ten} />
            <h3 className="mt-4 font-extrabold">{ten}</h3>
            <p className="mt-1 text-sm">{mon}</p>
          </li>
        ))}
      </Carousel>
    </Section>
  );
}

export function DanhGia() {
  if (!DEMO) return null;
  return (
    <Section title="Học viên nói gì về Minh Huy" tone="mist">
      <Carousel auto label="Đánh giá của học viên" className="gap-6">
        {DANH_GIA_MAU.map(([ten, hang, loi]) => (
          <li key={ten} className={the}>
            <p aria-label="5 trên 5 sao" className="tracking-widest text-marking">★★★★★</p>
            <blockquote className="mt-3">{loi}</blockquote>
            <p className="mt-4 font-extrabold text-navy">{ten}</p>
            <p className="text-sm">Học viên hạng {hang}</p>
          </li>
        ))}
      </Carousel>
    </Section>
  );
}
