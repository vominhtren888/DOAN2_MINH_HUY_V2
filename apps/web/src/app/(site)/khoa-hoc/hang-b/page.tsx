import type { Metadata } from "next";
import { TrangKhoaHoc } from "@/components/course-page";

export const metadata: Metadata = { title: "Khóa học lái xe hạng B" };

export default function Page() {
  return <TrangKhoaHoc code="B" />;
}
