export type Role = "ADMIN" | "TEACHER" | "STUDENT";
// daKichHoat chỉ có ở học viên: false = chờ đóng đủ học phí đợt 1
export type User = { id: number; email: string; name: string; role: Role; daKichHoat?: boolean };

export const tenVaiTro: Record<Role, string> = {
  ADMIN: "Quản trị",
  TEACHER: "Giáo viên",
  STUDENT: "Học viên",
};

export const trangChuCua = (role: Role) =>
  role === "TEACHER" ? "/teacher" : role === "STUDENT" ? "/student" : "/admin";
