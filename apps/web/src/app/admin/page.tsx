import Link from "next/link";
import { ThongBaoKeToan } from "@/components/portal/accountant-notices";
import { vnd } from "@/lib/payments";
import { type Dashboard, tenTrangThaiDangKy } from "@/lib/reports";
import { tenVaiTro } from "@/lib/roles";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";

type Card = { label: string; value: string | number; href?: string; alert?: boolean };

function Cards({ title, cards }: { title: string; cards: Card[] }) {
  return (
    <section className="mt-8" aria-label={title}>
      <h2 className="text-xl font-bold">{title}</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const body = (
            <>
              <span className="block text-sm">{c.label}</span>
              <span className={`block text-2xl font-bold ${c.alert ? "text-stop" : ""}`}>{c.value}</span>
            </>
          );
          return (
            <li key={c.label}>
              {c.href ? (
                <Link href={c.href} className="block rounded-md border border-asphalt/20 p-4 hover:border-sign">{body}</Link>
              ) : (
                <div className="rounded-md border border-asphalt/20 p-4">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// API trả đúng phần theo vai trò: tư vấn = tuyển sinh, kế toán = thu chi, Admin = tất cả
export default async function TrangChuQuanTri() {
  taiTruoc("reports/dashboard");
  const user = await yeuCauDangNhap("ADMIN", "CONSULTANT", "ACCOUNTANT");
  const d = await layDuLieuXacThuc<Dashboard>("reports/dashboard");
  const a = d.admissions;
  const f = d.finance;
  const t = d.training;
  return (
    <>
      <h1 className="text-2xl font-extrabold">Tổng quan</h1>
      <p className="mt-2">Xin chào {user.name} ({tenVaiTro[user.role]}).</p>
      {user.role === "ACCOUNTANT" ? <ThongBaoKeToan /> : null}
      {a ? (
        <Cards
          title="Tuyển sinh"
          cards={[
            { label: "Hồ sơ mới trong tháng", value: a.newThisMonth },
            { label: "Yêu cầu tư vấn chưa xử lý", value: a.openConsultations, alert: a.openConsultations > 0 },
            ...["NEW", "DOCUMENTS_PENDING", "APPROVED"].map((s) => ({
              label: tenTrangThaiDangKy[s],
              value: a.byStatus[s] ?? 0,
            })),
          ]}
        />
      ) : null}
      {f ? (
        <Cards
          title="Học phí"
          cards={[
            { label: "Đã thu tháng này (PayOS)", value: vnd(f.revenueThisMonth.PAYOS ?? 0), href: "/admin/payments?tab=reconcile" },
            { label: "Đã thu tháng này (tiền mặt)", value: vnd(f.revenueThisMonth.CASH ?? 0), href: "/admin/payments?tab=reconcile" },
            { label: `Còn phải thu (${f.debtors} hồ sơ)`, value: vnd(f.debt), href: "/admin/payments?tab=debts&only=debt" },
            { label: "Giao dịch PayOS đang chờ", value: f.pendingPayos },
          ]}
        />
      ) : null}
      {t ? (
        <Cards
          title="Đào tạo"
          cards={[
            { label: "Học viên đang học", value: t.students },
            { label: "Giáo viên đang hoạt động", value: t.teachers },
            { label: "Buổi thực hành tháng này", value: t.practiceThisMonth, href: "/admin/reports" },
            { label: "Phiên DAT chưa xác minh", value: t.datUnverified, href: "/admin/dat/sessions?verification=UNVERIFIED", alert: t.datUnverified > 0 },
          ]}
        />
      ) : null}
    </>
  );
}
