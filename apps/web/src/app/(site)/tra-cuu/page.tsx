import type { Metadata } from "next";
import { TieuDeTrang, wrap } from "@/components/ui";
import { TraCuu } from "./lookup";

export const metadata: Metadata = { title: "Tra cứu hồ sơ" };

export default function Page() {
  return (
    <>
      <TieuDeTrang
        title="Tra cứu hồ sơ đăng ký"
        intro="Nhập họ và tên cùng số điện thoại đã dùng khi đăng ký để xem hồ sơ đang ở bước nào."
      />
      <div className={`${wrap} py-10`}>
        <TraCuu />
      </div>
    </>
  );
}
