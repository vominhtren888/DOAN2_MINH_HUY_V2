export type TeacherSpecialty = {
  licenseClassCode: "B" | "C1" | null;
  transmission: "AUTO" | "MANUAL" | null;
};

/**
 * Tất cả giáo viên tại trung tâm đều đủ điều kiện dạy cả B số sàn, B tự động và C1.
 */
export function parseTeacherSpecialty(_note?: string | null): TeacherSpecialty {
  return { licenseClassCode: null, transmission: null };
}

export function teacherMatchesCourse(
  _spec: TeacherSpecialty,
  _licenseClassCode: string,
  _transmission: string,
): boolean {
  return true;
}

export function specialtyLabel(_spec?: TeacherSpecialty): string {
  return "Dạy tất cả hạng (B số sàn · B tự động · C1)";
}
