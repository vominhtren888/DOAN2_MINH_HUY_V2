// Các ca test cũ không quan tâm học phí: coi mọi học viên là đã kích hoạt
export const DA_KICH_HOAT = { daKichHoat: async () => true, ghiDanh: async (ids: number[]) => new Set(ids) };
