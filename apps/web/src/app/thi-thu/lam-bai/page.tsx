import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NutDangKy, NutGoi, NutZalo } from "@/components/ui";
import { getExamOverview, getSiteInfo } from "@/lib/api";
import { vaiTroHienTai } from "@/lib/session";
import { ThiKhach } from "./thi-khach";

export const metadata: Metadata = { title: "Làm bài thi thử", robots: { index: false } };
export const instant = false;

const rong = "mx-auto w-full max-w-6xl px-4";

// Nằm ngoài nhóm (site): lúc làm bài không có đầu trang, để đồng hồ luôn nhìn thấy
export default async function LamBaiThu({ searchParams }: { searchParams: Promise<{ hang?: string; bo?: string }> }) {
  // Học viên thi ở cổng của mình thì bài mới được lưu
  const [vaiTro, { hang, bo }, overview, info] = await Promise.all([vaiTroHienTai(), searchParams, getExamOverview(), getSiteInfo()]);
  if (vaiTro === "STUDENT") redirect("/student/exams");
  const o = overview.find((x) => x.licenseClassCode === (hang ?? "B")) ?? overview[0];
  const c = o?.config;
  if (!c)
    return (
      <main className={`${rong} py-10`}>
        <h1 className="text-2xl font-extrabold">Thi thử</h1>
        <p className="mt-4">Chưa có đề thi thử. Bạn quay lại sau nhé.</p>
        <Link href="/thi-thu" className="mt-4 inline-block text-sign underline">Về trang thi thử</Link>
      </main>
    );

  const code = o.licenseClassCode;
  const chonBo = Boolean(bo);
  const tieuDe = chonBo ? `${o.papers.length} bộ đề thi thử lý thuyết hạng ${code}` : `Thi thử lý thuyết hạng ${code}, đề ngẫu nhiên ${c.questionCount} câu`;
  const menu = overview.flatMap((x) => [
    { href: `/thi-thu/lam-bai?hang=${x.licenseClassCode}`, ten: `Đề ngẫu nhiên ${x.licenseClassCode}`, chon: x === o && !chonBo },
    { href: `/thi-thu/lam-bai?hang=${x.licenseClassCode}&bo=1`, ten: `Bộ đề ${x.licenseClassCode}`, chon: x === o && chonBo },
  ]);
  const thongSo = [
    ["Số câu", `${c.questionCount} câu`],
    ["Thời gian", `${c.durationMinutes} phút`],
    ["Điểm đạt", `từ ${c.passScore}/${c.questionCount}`],
    ["Điểm liệt", `${c.criticalCount} câu mỗi đề`],
  ];
  const hoiDap = [
    [`Đề thi lý thuyết hạng ${code} gồm bao nhiêu câu?`, `${c.questionCount} câu, làm trong ${c.durationMinutes} phút, đúng từ ${c.passScore} câu là đạt.`],
    [`Ngân hàng câu hỏi hạng ${code} có bao nhiêu câu điểm liệt?`, `${o.criticalCount} câu điểm liệt trong ${o.questionCount} câu. Sai một câu điểm liệt là không đạt.`],
    ["Kết quả thi thử có được lưu không?", "Khách làm bài thì không lưu. Học viên đăng nhập có lịch sử thi, câu hay làm sai và lộ trình bộ đề."],
  ];

  return (
    <main className="min-h-screen flex-1 bg-mist">
      <ThiKhach
        key={code}
        o={o}
        chonBo={chonBo}
        dau={
          <>
            <header className="bg-gradient-to-r from-navy to-sign text-white">
              <div className={`${rong} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3`}>
                <Link href="/" className="flex items-center gap-3 leading-tight">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={info.logo_url || "/logo.svg?v=2"} alt="" width={48} height={48} decoding="async" className="size-12 object-contain" />
                  <span>
                    <span className="block text-lg font-extrabold">Hệ thống ôn thi</span>
                    <span className="block text-sm">Lái xe Minh Huy</span>
                  </span>
                </Link>
                <nav aria-label="Chọn đề" className="flex max-w-full gap-1 overflow-x-auto">
                  {menu.map((m) => (
                    <Link
                      key={m.href}
                      href={m.href}
                      aria-current={m.chon ? "page" : undefined}
                      className={`rounded-lg px-3 py-2.5 font-semibold whitespace-nowrap ${m.chon ? "bg-white text-navy" : "hover:bg-white/15"}`}
                    >
                      {m.ten}
                    </Link>
                  ))}
                </nav>
              </div>
            </header>
            <div className={`${rong} vao pt-4 text-center`}>
              <nav aria-label="Đường dẫn" className="flex flex-wrap gap-2 text-left text-sm">
                <Link href="/" className="text-sign hover:underline">Trang chủ</Link>
                <span aria-hidden="true">›</span>
                <Link href="/thi-thu" className="text-sign hover:underline">Thi thử</Link>
                <span aria-hidden="true">›</span>
                <span>Hạng {code}</span>
              </nav>
              <h1 className="mt-6 text-3xl font-extrabold text-sign sm:text-4xl">{tieuDe}</h1>
              <p className="mx-auto mt-3 max-w-3xl">
                Làm thử như thi thật: {c.questionCount} câu trong {c.durationMinutes} phút, đạt khi đúng từ {c.passScore} câu và không sai câu điểm liệt. Không cần đăng nhập.
              </p>
            </div>
          </>
        }
        thongSo={
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {thongSo.map(([nhan, gia]) => (
              <div key={nhan} className="rounded-xl bg-mist p-4">
                <dt className="text-sm">{nhan}</dt>
                <dd className="mt-1 text-lg font-extrabold text-navy">{gia}</dd>
              </div>
            ))}
          </dl>
        }
        sau={
          <div className={`${rong} pb-12`}>
            <div className="mx-auto max-w-3xl">
              <h2 className="text-center text-2xl font-extrabold text-sign">Hỏi đáp nhanh</h2>
              <div className="mt-4 space-y-3">
                {hoiDap.map(([hoi, dap]) => (
                  <details key={hoi} className="group rounded-xl border border-slate-200 bg-white p-4">
                    <summary className="flex cursor-pointer list-none justify-between gap-4 font-extrabold text-navy">
                      {hoi}
                      <span aria-hidden="true" className="text-sign transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-2">{dap}</p>
                  </details>
                ))}
              </div>
            </div>
            <div className="mt-10 rounded-2xl bg-gradient-to-r from-navy to-sign p-6 text-center text-white sm:p-8">
              <h2 className="text-2xl font-extrabold text-white">Ôn xong lý thuyết? Đăng ký học tại Minh Huy</h2>
              {info.address ? <p className="mt-2">{info.address}</p> : null}
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <NutDangKy hang={code} />
                <NutGoi info={info} />
                <NutZalo info={info} />
              </div>
            </div>
          </div>
        }
      />
    </main>
  );
}
