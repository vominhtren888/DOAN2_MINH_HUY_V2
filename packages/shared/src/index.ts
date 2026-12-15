// Hằng số và kiểu dùng chung giữa web và api.
export const LICENSE_CLASS_CODES = ['B', 'C1'] as const;
export type LicenseClassCode = (typeof LICENSE_CLASS_CODES)[number];
