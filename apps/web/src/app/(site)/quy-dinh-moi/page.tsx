import type { Metadata } from "next";
import { BangDat } from "@/components/blocks";
import { TieuDeTrang, Section } from "@/components/ui";
import { date, getClasses, getSiteInfo } from "@/lib/api";

export const metadata: Metadata = { title: "Quy định mới" };

const TIEN_PHONG = ["Tiền Phong", "https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo"];
const TT17 = ["Thông tư 17/2026/TT-BXD", "https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/4/17-bxd.pdf"];
const LUATVN = ["LuatVietnam", "https://luatvietnam.vn/giao-thong/thay-doi-ve-giay-phep-lai-xe-tu-01-01-2025-863-100494-article.html"];

// Theo bảng đối chiếu trong V2; người dùng xác nhận đã đối chiếu ngày 15/12/2026.
const RULES = [
  { title: "Bỏ bài sát hạch mô phỏng", text: "Từ 01/07/2026 không còn thi mô phỏng khi sát hạch. Mô phỏng vẫn là bài kiểm tra hoàn thành khóa tại trung tâm.", sources: [TIEN_PHONG, TT17] },
  { title: "Thi tuần tự", text: "Thi ô tô theo thứ tự lý thuyết, sa hình, đường trường. Đạt phần trước mới được thi phần sau.", sources: [TIEN_PHONG] },
  { title: "Đề lý thuyết hạng B", text: "Đến 28/02/2027: 30 câu, 20 phút. Từ 01/03/2027: 50 câu, 33 phút, đạt từ 45 câu.", sources: [TIEN_PHONG] },
  { title: "Thời hạn giấy phép hạng B và C1", text: "Giấy phép hạng B và C1 có thời hạn 10 năm.", sources: [LUATVN] },
  { title: "Điểm giấy phép lái xe", text: "Mỗi giấy phép có 12 điểm. Hết điểm phải chờ ít nhất 6 tháng rồi kiểm tra kiến thức pháp luật để phục hồi.", sources: [LUATVN] },
];

export default async function Page() {
  const [classes, info] = await Promise.all([getClasses(), getSiteInfo()]);
  return (
    <>
      <TieuDeTrang
        title="Quy định mới về đào tạo, sát hạch lái xe"
        intro={info.legal_updated_at ? `Cập nhật ngày ${date(info.legal_updated_at)}.` : undefined}
      />
      <Section title="Những điểm người học cần biết">
        <ul className="max-w-3xl divide-y divide-slate-300">
          {RULES.map((r) => (
            <li key={r.title} className="py-5">
              <h3 className="text-lg font-extrabold">{r.title}</h3>
              <p className="mt-1">{r.text}</p>
              <p className="mt-2 text-sm">
                Nguồn:{" "}
                {r.sources.map(([name, url], i) => (
                  <span key={url}>
                    {i ? ", " : ""}
                    <a href={url} className="text-sign underline" rel="noopener noreferrer" target="_blank">{name}</a>
                  </span>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Mốc thực hành DAT" tone="mist">
        <BangDat classes={classes} />
        <p className="mt-2 text-sm">Nguồn: quy định nội bộ của trung tâm, chưa đối chiếu văn bản gốc.</p>
      </Section>
    </>
  );
}
