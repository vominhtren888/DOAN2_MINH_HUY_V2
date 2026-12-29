import { redirect } from "next/navigation";

export default function TrangBaoCaoChuyenHuong() {
  redirect("/admin/payments?tab=summary");
}
