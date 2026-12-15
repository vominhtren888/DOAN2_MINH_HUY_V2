import {
  tenDiemDanh,
  minutes,
  type BuoiLyThuyet,
  type BuoiThucHanh,
  type Schedule,
  tenTrangThaiLich,
  tenKetQuaKyNang,
  slot,
} from "@/lib/practice";

// Thẻ lịch thực hành, dễ đọc trên điện thoại. `who` chọn hiện tên học viên hay giáo viên.
export function TheLichHoc({
  schedule: s,
  who,
  children,
}: {
  schedule: Schedule;
  who: "student" | "teacher";
  children?: React.ReactNode;
}) {
  return (
    <li className="rounded-md border border-asphalt/20 p-4">
      <p className="font-semibold">{slot(s.startsAt, s.endsAt)}</p>
      <p>{who === "student" ? s.enrollment.student.user.name : `Giáo viên: ${s.teacher.user.name}`}</p>
      <p>Xe: {s.vehicle?.plate ?? "chưa gán"}</p>
      {s.content ? <p>Nội dung: {s.content}</p> : null}
      <p className={s.status === "CONFIRMED" ? "text-go" : s.status === "CANCELLED" ? "text-stop" : ""}>
        {tenTrangThaiLich[s.status]}
      </p>
      {children}
    </li>
  );
}

export function ChiTietBuoiHoc({ session }: { session: BuoiThucHanh }) {
  const length = minutes(session.startedAt, session.endedAt);
  return (
    <div className="mt-3 border-t border-asphalt/20 pt-3">
      <p>
        <strong>{tenDiemDanh[session.attendance]}</strong>
        {length !== null ? `, ${length} phút` : ""}
        {session.vehicle ? `, xe ${session.vehicle.plate}` : ""}
      </p>
      {session.content ? <p>Đã tập: {session.content}</p> : null}
      {session.comment ? <p>Nhận xét: {session.comment}</p> : null}
      {session.evaluations.length ? (
        <ul className="mt-2 space-y-1">
          {session.evaluations.map((e) => (
            <li key={e.skill}>
              {e.skill}:{" "}
              <span className={e.result === "ACHIEVED" ? "text-go" : "text-stop"}>{tenKetQuaKyNang[e.result]}</span>
              {e.comment ? ` (${e.comment})` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-1 text-sm">Ghi nhận bởi {session.recordedBy.name}</p>
    </div>
  );
}

export function DanhSachLyThuyet({ rows }: { rows: BuoiLyThuyet[] }) {
  if (!rows.length) return <p className="mt-4">Chưa có buổi lý thuyết sắp tới.</p>;
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((b) => (
        <li key={b.id} className="rounded-md border border-asphalt/20 p-4">
          <p className="font-semibold">{slot(b.startsAt, b.endsAt)}</p>
          <p>Lớp: {b.class.code} - {b.class.name}</p>
          <p>Giáo viên: {b.teacher.user.name}</p>
          {b.room ? <p>Phòng: {b.room}</p> : null}
          {b.content ? <p>Nội dung: {b.content}</p> : null}
          {b.status === "CANCELLED" ? (
            <p className="text-stop">Đã hủy</p>
          ) : b.meetingUrl ? (
            <a href={b.meetingUrl} target="_blank" rel="noreferrer" className="font-semibold text-sign underline">
              Vào lớp online
            </a>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
