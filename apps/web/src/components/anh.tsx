import Image from "next/image";

// Ảnh Pexels (giấy phép miễn phí), nguồn từng ảnh ở docs/ANH_MINH_HOA.md
export const ANH = {
  namLaiXe: ["/images/minh-hoa/nam-lai-xe.jpg", "Người lái ngồi trong xe sedan trắng"],
  nuAoDai: ["/images/minh-hoa/nu-ao-dai.jpg", "Cô gái mặc áo dài mở cửa xe"],
  duongPho: ["/images/minh-hoa/duong-pho.jpg", "Ô tô và xe máy trên đường lúc chiều"],
  nuLaiXe: ["/images/minh-hoa/nu-lai-xe.jpg", "Người lái đang cầm vô lăng ô tô"],
  xeTai: ["/images/minh-hoa/xe-tai-c1-minh-huy-v2.jpg", "Xe tải tập lái hạng C1 tại trung tâm Minh Huy"],
  namXeCo: ["/images/minh-hoa/nam-xe-co.jpg", "Người lái trong chiếc xe mui trần cổ"],
  phoSaiGon: ["/images/minh-hoa/pho-sai-gon.jpg", "Ô tô đi giữa dòng xe trong thành phố"],
  sanXe: ["/images/minh-hoa/san-xe.jpg", "Dãy ô tô đỗ trên sân rộng"],
  baiDanhSo: ["/images/minh-hoa/bai-danh-so.jpg", "Ô tô đỗ theo ô có đánh số"],
  xeTaiDeo: ["/images/minh-hoa/xe-tai-duong-deo.jpg", "Xe tải chạy trên đường đèo"],
  tayLai: ["/images/minh-hoa/tay-lai.jpg", "Hai tay người lái trên vô lăng"],
  danDuong: ["/images/minh-hoa/man-hinh-dan-duong.jpg", "Bảng điều khiển có màn hình dẫn đường"],
  nuBenXe: ["/images/minh-hoa/nu-ben-xe.jpg", "Cô gái tựa cửa xe lúc hoàng hôn"],
} as const;

/** Khung ảnh giữ sẵn tỉ lệ. */
export function Anh({
  anh,
  className = "",
  sizes = "(min-width: 64rem) 36rem, 100vw",
  preload,
}: {
  anh: keyof typeof ANH;
  className?: string;
  sizes?: string;
  preload?: boolean;
}) {
  const [src, alt] = ANH[anh];
  return (
    <div className={`relative aspect-[3/2] overflow-hidden ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} preload={preload} className="object-cover" />
    </div>
  );
}
