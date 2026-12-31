export type TeacherSpecialty = {
  licenseClassCode: "B" | "C1" | null;
  transmission: "AUTO" | "MANUAL" | null;
};

/**
 * Suy ra hạng bằng & hộp số mà giáo viên phụ trách từ ghi chú chuyên môn (ho_so_giao_vien.note).
 * Ví dụ: "Phụ trách hạng B số sàn", "Phụ trách hạng B tự động", "Phụ trách hạng C1 số sàn".
 */
export function parseTeacherSpecialty(note: string | null | undefined): TeacherSpecialty {
  const s = (note ?? "").toLowerCase().normalize("NFC");
  let licenseClassCode: "B" | "C1" | null = null;
  let transmission: "AUTO" | "MANUAL" | null = null;

  if (/\bc1\b/.test(s)) {
    licenseClassCode = "C1";
    transmission = /tự\s*động|tu\s*dong|\bauto\b/.test(s) ? "AUTO" : "MANUAL";
  } else if (/hạng\s*b\b|hang\s*b\b|\bb\s*(số|so|tự|tu|auto|manual)/.test(s)) {
    licenseClassCode = "B";
    if (/tự\s*động|tu\s*dong|\bauto\b/.test(s)) transmission = "AUTO";
    else if (/số\s*sàn|so\s*san|\bmanual\b/.test(s)) transmission = "MANUAL";
  }

  return { licenseClassCode, transmission };
}

export function teacherMatchesCourse(
  spec: TeacherSpecialty,
  licenseClassCode: string,
  transmission: string,
): boolean {
  if (!spec.licenseClassCode || !spec.transmission) return false;
  return spec.licenseClassCode === licenseClassCode && spec.transmission === transmission;
}

export function specialtyLabel(spec: TeacherSpecialty): string {
  if (!spec.licenseClassCode) return "Chưa rõ chuyên môn";
  if (spec.licenseClassCode === "C1") return "Hạng C1 (Số sàn)";
  return spec.transmission === "AUTO" ? "Hạng B (Tự động)" : "Hạng B (Số sàn)";
}
