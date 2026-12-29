// Bảng dùng chung cho các trang quản trị mới: cùng kiểu với /admin/users
export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="mt-8 overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b-2 border-navy">
            {head.map((h) => (
              <th key={h} scope="col" className="p-2">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export const row = "border-b border-asphalt/20 align-top";
export const select = "mt-1 w-full rounded-md border border-asphalt/30 bg-white px-3 py-2 font-normal";
export const trangThaiGhiDanh: Record<string, string> = {
  ASSIGNED: "Đã xếp lớp",
  STUDYING: "Đang học",
  SUSPENDED: "Bảo lưu",
  EXAMINING: "Đang dự thi",
  COMPLETED: "Hoàn thành khóa",
  LICENSED: "Đã có bằng",
  DROPPED: "Nghỉ học",
  CANCELLED: "Đã hủy",
};
export type DongGhiDanh = {
  id: number;
  status: string;
  student: { user: { name: string } };
  class: { code: string; name: string };
  registration: { course: { licenseClassCode: string; transmission: "MANUAL" | "AUTO" } };
};
