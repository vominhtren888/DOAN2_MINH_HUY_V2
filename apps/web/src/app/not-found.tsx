import Link from "next/link";
import { KhungTrang } from "@/components/site-chrome";

export default function NotFound() {
  return (
    <KhungTrang>
      <div className="px-4 py-24 text-center">
        <h1 className="text-2xl font-extrabold">Không tìm thấy trang này</h1>
        <Link href="/" className="mt-4 inline-block font-semibold text-sign underline">Về trang chủ</Link>
      </div>
    </KhungTrang>
  );
}
