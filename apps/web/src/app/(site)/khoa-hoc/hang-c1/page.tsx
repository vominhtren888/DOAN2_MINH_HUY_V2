import type { Metadata } from "next";
import { TrangKhoaHoc } from "@/components/course-page";

export const metadata: Metadata = { title: "Khóa học lái xe hạng C1" };

export default function Page() {
  return <TrangKhoaHoc code="C1" />;
}
