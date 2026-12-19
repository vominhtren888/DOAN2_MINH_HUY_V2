import { Calendar, Car, User } from "lucide-react";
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
    <li className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 transition-colors hover:bg-slate-50">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          <Calendar className="size-4 shrink-0 text-sky-600" aria-hidden="true" />
          {slot(s.startsAt, s.endsAt)}
        </p>
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
            s.status === "CONFIRMED"
              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
              : s.status === "CANCELLED"
                ? "bg-red-50 text-red-700 ring-red-200"
                : "bg-amber-50 text-amber-700 ring-amber-200"
          }`}
        >
          {tenTrangThaiLich[s.status]}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1">
          <User className="size-3.5 text-slate-400" aria-hidden="true" />
          {who === "student" ? s.enrollment.student.user.name : `Giáo viên: ${s.teacher.user.name}`}
        </span>
        <span className="inline-flex items-center gap-1">
          <Car className="size-3.5 text-slate-400" aria-hidden="true" />
          Xe: {s.vehicle?.plate ?? "chưa gán"}
        </span>
      </div>
      {s.content ? <p className="mt-1.5 text-xs text-slate-600">Nội dung: {s.content}</p> : null}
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
