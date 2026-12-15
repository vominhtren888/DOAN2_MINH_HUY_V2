import { BangBaoDenHan, BangDieuKien } from "@/components/portal/eligibility";
import { type DangKyThi, tenLoaiKyThi, type Fee, tenLoaiPhi, day, tenTrangThaiHoSo, tenKetQua } from "@/lib/groupa";
import { layDuLieuXacThuc } from "@/lib/session";

export default async function TrangLichThi() {
  const [rows, fees] = await Promise.all([
    layDuLieuXacThuc<DangKyThi[]>("student/exam-registrations"),
    layDuLieuXacThuc<Fee[]>("student/fees"),
  ]);
  const unpaid = fees.filter((f) => f.status === "UNPAID");
  return (
    <>
      <h1 className="text-2xl font-extrabold">Lịch thi và điều kiện dự thi</h1>
      {rows.length ? (
        <div className="mt-4 space-y-6">
          {rows.map((r) => (
            <section key={r.id} aria-labelledby={`k-${r.id}`} className="rounded-lg border border-asphalt/20 bg-white p-4">
              <h2 id={`k-${r.id}`} className="text-xl font-bold">{tenLoaiKyThi[r.session.kind]}, hạng {r.session.licenseClassCode}</h2>
              <p>Ngày thi: <strong>{day(r.session.examDate)}</strong>{r.session.location ? `, ${r.session.location}` : ""}</p>
              <p>Hạn đóng 50% học phí đợt 2: <strong>{day(r.session.tuitionDueDate)}</strong></p>
              <p>Trạng thái dự thi: <strong>{tenTrangThaiHoSo[r.status]}</strong></p>
              {r.status === "PENDING" && r.eligibility ? (
                <div className="mt-2"><BangBaoDenHan dueDate={r.session.tuitionDueDate} debt={r.eligibility.tuition.debt} /></div>
              ) : null}
              <h3 className="mt-3 font-semibold">Tiến độ điều kiện dự thi</h3>
              <BangDieuKien e={r.eligibility} />
              {r.teacherComment ? <p className="mt-2 text-sm">Nhận xét của giáo viên: {r.teacherComment}</p> : null}
              <p className="mt-3 font-semibold">
                Kết quả: {r.result ? <span className={r.result === "PASSED" ? "text-go" : "text-stop"}>{tenKetQua[r.result]}</span> : "Chưa có"}
              </p>
              {r.resultNote ? <p className="text-sm">{r.resultNote}</p> : null}
            </section>
          ))}
        </div>
      ) : (
        <p className="mt-4">Bạn chưa được xếp vào kỳ thi nào. Trung tâm sẽ thông báo khi có lịch.</p>
      )}

      <section className="mt-8" aria-labelledby="phi">
        <h2 id="phi" className="text-xl font-bold">Phí phát sinh</h2>
        {fees.length ? (
          <ul className="mt-2 space-y-2">
            {fees.map((f) => (
              <li key={f.id} className="rounded-md border border-asphalt/20 bg-white px-4 py-3">
                <p className="font-semibold">{tenLoaiPhi[f.type]}: {f.amount.toLocaleString("vi-VN")}đ</p>
                <p className={f.status === "PAID" ? "text-go" : "text-stop"}>{f.status === "PAID" ? "Đã thu" : "Chưa thu"}{f.description ? `, ${f.description}` : ""}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">Không có khoản phí phát sinh.</p>
        )}
        {unpaid.length ? <p className="mt-2 text-sm">Phí phát sinh nộp trực tiếp tại trung tâm, kế toán sẽ ghi nhận.</p> : null}
      </section>
    </>
  );
}
