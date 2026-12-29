import Link from "next/link";
import { notFound } from "next/navigation";
import { type Course, courseName, dateTime, type Status, tenTrangThai } from "@/lib/admissions";
import { layDuLieuXacThuc, taiTruoc, yeuCauDangNhap } from "@/lib/session";
import { type Doc, type LoaiGiayTo, tenGiayTo } from "@/lib/groupa";
import { DuyetGiayTo } from "../lead";
import { BangTaiKhoan, BangGhiDanh, FormGhiChu, FormTrangThai } from "../actions";

type Detail = {
  id: number;
  code: string;
  fullName: string;
  birthDate: string;
  phone: string;
  email: string | null;
  nationalId: string | null;
  address: string;
  currentLicense: string | null;
  status: Status;
  note: string | null;
  createdAt: string;
  course: Course;
  intake: { startDate: string } | null;
  enrollment: { class: { code: string; name: string } | null } | null;
  account: { name: string; email: string } | null;
  duplicates: { code: string; status: Status }[];
  classes: { id: number; code: string; name: string }[];
  next: Status[];
  logs: { id: number; oldStatus: Status; newStatus: Status; note: string | null; createdAt: string; changedBy: { name: string } | null }[];
};

// Cột DATE: đọc theo UTC để không lệch ngày
const day = (iso: string) => new Date(iso).toLocaleDateString("vi-VN", { timeZone: "UTC" });

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  taiTruoc(`admissions/registrations/${id}`, `admissions/registrations/${id}/documents`);
  const user = await yeuCauDangNhap("ADMIN");
  const [r, docs] = await Promise.all([
    layDuLieuXacThuc<Detail>(`admissions/registrations/${id}`),
    layDuLieuXacThuc<Doc[]>(`admissions/registrations/${id}/documents`),
  ]);
  const facts = [
    ["Khóa", courseName(r.course)],
    ["Đợt khai giảng", r.intake ? day(r.intake.startDate) : "Chưa chọn"],
    ["Điện thoại", r.phone],
    ["Email", r.email ?? "Không có"],
    ["Ngày sinh", day(r.birthDate)],
    ["Số CCCD", r.nationalId ?? "Không giải mã được (kiểm tra khóa trên máy chủ)"],
    ["Địa chỉ", r.address],
    ["Bằng đang có", r.currentLicense ?? "Không ghi"],
    ["Gửi lúc", dateTime(r.createdAt)],
    ["Ghi chú mới nhất", r.note ?? "Chưa có"],
  ];
  const isAdmin = user.role === "ADMIN";
  const REQUIRED_DOC_TYPES: LoaiGiayTo[] = ["HEALTH_CERT", "PHOTO_3X4", "NATIONAL_ID_COPY"];
  const docStatusMap = new Map(docs.map((d) => [d.type, d.status]));
  const missingDocLabels = REQUIRED_DOC_TYPES.filter((t) => {
    const st = docStatusMap.get(t);
    return st !== "SUBMITTED" && st !== "VERIFIED";
  }).map((t) => tenGiayTo[t]);
  const docsComplete = missingDocLabels.length === 0;
  const canApproveFromStatus = ["NEW", "CONSULTED", "DOCUMENTS_PENDING", "DOCUMENTS_RECEIVED"].includes(r.status);
  const nextOptions: Status[] =
    isAdmin && canApproveFromStatus && !r.next.includes("APPROVED")
      ? ["APPROVED", ...r.next]
      : r.next;
  return (
    <>
      <Link href="/admin/registrations" className="text-sign underline">Về danh sách</Link>
      <h1 className="mt-2 text-2xl font-extrabold">{r.fullName}</h1>
      <p>
        {r.code}, <strong>{tenTrangThai[r.status]}</strong>
        {r.enrollment?.class ? `, lớp ${r.enrollment.class.code} (${r.enrollment.class.name})` : ""}
      </p>
      {r.duplicates.length ? (
        <p role="alert" className="mt-3 rounded border-2 border-stop p-3 font-semibold text-stop">
          Cảnh báo: số CCCD này đã có trong {r.duplicates.length} hồ sơ khác ({r.duplicates.map((d) => `${d.code}, ${tenTrangThai[d.status]}`).join("; ")}).
        </p>
      ) : null}
      <div className="mt-6 grid items-start gap-8 xl:grid-cols-2">
        <div>
          <dl className="divide-y divide-asphalt/20">
            {facts.map(([label, value]) => (
              <div key={label} className="grid gap-1 py-2 sm:grid-cols-[10rem_1fr]">
                <dt className="font-semibold">{label}</dt>
                <dd className="break-words whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
          <h2 className="mt-8 text-xl font-extrabold">Lịch sử xử lý hồ sơ</h2>
          {r.logs.length ? (
            <ol className="mt-3 space-y-3 border-l-4 border-sign pl-4">
              {r.logs.map((log) => (
                <li key={log.id}>
                  <p className="font-semibold">
                    {log.oldStatus === log.newStatus
                      ? "Ghi chú"
                      : `${tenTrangThai[log.oldStatus]} sang ${tenTrangThai[log.newStatus]}`}
                  </p>
                  {log.note ? <p className="whitespace-pre-line">{log.note}</p> : null}
                  <p className="text-sm">{log.changedBy?.name ?? "Hệ thống"}, {dateTime(log.createdAt)}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2">Chưa có thay đổi nào.</p>
          )}
        </div>
        <div className="max-w-md space-y-8">
          <DuyetGiayTo id={r.id} docs={docs} />
          {nextOptions.length ? (
            <FormTrangThai
              key={`${r.status}-${docsComplete ? "ok" : "missing"}`}
              id={r.id}
              next={nextOptions}
              docsComplete={docsComplete}
              missingDocLabels={missingDocLabels}
            />
          ) : null}
          <FormGhiChu id={r.id} />
          {isAdmin && r.status === "APPROVED" ? (
            <>
              <BangTaiKhoan id={r.id} email={r.email} account={r.account} />
              <BangGhiDanh
                id={r.id}
                licenseClassCode={r.course.licenseClassCode}
                classes={r.classes}
                account={r.account}
              />
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
