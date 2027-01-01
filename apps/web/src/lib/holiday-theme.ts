import type { SiteInfo } from "./api";

export type HolidayMode = "auto" | "manual";

export type HolidayThemeId =
  | "default"
  | "tet_duong_lich"
  | "tet_nguyen_dan"
  | "valentine"
  | "phu_nu_8_3"
  | "gio_to"
  | "dai_le_30_4"
  | "trung_thu"
  | "quoc_khanh"
  | "phu_nu_20_10"
  | "nha_giao"
  | "noel";

export type HolidayThemeMeta = {
  id: HolidayThemeId;
  name: string;
  shortName: string;
  scheduleLabel: string;
  description: string;
  defaultGreeting: string;
  icon: "palette" | "sparkles" | "flame" | "heart" | "flower2" | "landmark" | "flag" | "moonStar" | "graduationCap" | "snowflake";
  /** Bảng màu xem trước (đã kiểm chứng tương phản WCAG AA/AAA). */
  colors: {
    sign: string;
    navy: string;
    dark: string;
    accent: string;
    mist: string;
  };
  /** Loại hạt rơi CSS nhẹ (null = không rơi, giữ sự trang trọng). */
  particleKind: "mai" | "snow" | "lotus" | "heart" | "lantern" | "spark" | null;
  /** Thời lượng màn chào mừng ngắn (ms); 0 = không có màn bay ngang. */
  introDurationMs: number;
  /** Có âm thanh đặc trưng khi chạy intro hay không. */
  soundLabel: string;
};

export const HOLIDAY_ORDER: HolidayThemeId[] = [
  "default",
  "tet_duong_lich",
  "tet_nguyen_dan",
  "valentine",
  "phu_nu_8_3",
  "gio_to",
  "dai_le_30_4",
  "trung_thu",
  "quoc_khanh",
  "phu_nu_20_10",
  "nha_giao",
  "noel",
];

export const HOLIDAY_THEMES: Record<HolidayThemeId, HolidayThemeMeta> = {
  default: {
    id: "default",
    name: "Mặc định (Minh Huy)",
    shortName: "Mặc định",
    scheduleLabel: "Ngày thường",
    description: "Bảng màu xanh biển báo tiêu chuẩn của Trung tâm đào tạo lái xe Minh Huy.",
    defaultGreeting: "",
    icon: "palette",
    colors: { sign: "#0279b8", navy: "#0c4a6e", dark: "#082f49", accent: "#ffc107", mist: "#f0f9ff" },
    particleKind: null,
    introDurationMs: 0,
    soundLabel: "Không có",
  },
  tet_duong_lich: {
    id: "tet_duong_lich",
    name: "Tết Dương lịch",
    shortName: "Năm mới DL",
    scheduleLabel: "01/01 – 10/01 (10 ngày)",
    description: "Xanh đêm giao thừa phối vàng pháo hoa, dê vàng 2027 chạy ngang & pháo hoa rợp trời.",
    defaultGreeting: "Chúc mừng năm mới {year} — Chúc học viên vững tay lái và vạn dặm bình an!",
    icon: "sparkles",
    colors: { sign: "#1d4ed8", navy: "#172554", dark: "#0f172a", accent: "#fbbf24", mist: "#eff6ff" },
    particleKind: "spark",
    introDurationMs: 8500,
    soundLabel: "Pháo hoa & tiếng dê kêu thật",
  },
  tet_nguyen_dan: {
    id: "tet_nguyen_dan",
    name: "Tết Nguyên Đán",
    shortName: "Tết ta",
    scheduleLabel: "26 tháng Chạp – Mùng 6 (10 ngày)",
    description: "Đỏ son sơn mài, hoa mai vàng miền Tây, dê vàng Đinh Mùi 2027 bay ngang & pháo hoa.",
    defaultGreeting: "Chúc mừng năm mới {year} — Xuân {zodiac} an khang, vạn sự hanh thông!",
    icon: "flame",
    colors: { sign: "#a61c24", navy: "#6b1016", dark: "#4a0a0e", accent: "#e8b931", mist: "#fdf6ea" },
    particleKind: "mai",
    introDurationMs: 8500,
    soundLabel: "Pháo hoa & tiếng dê kêu thật",
  },
  valentine: {
    id: "valentine",
    name: "Lễ Tình Nhân 14/2",
    shortName: "Valentine",
    scheduleLabel: "13/02 – 14/02 (2 ngày)",
    description: "Sắc đỏ hoa hồng & hồng phấn dịu, tim bay nhẹ và giai điệu hộp nhạc ấm áp.",
    defaultGreeting: "Chúc mừng Lễ Tình Nhân 14/2 — Đồng hành an toàn trên mọi cung đường yêu thương!",
    icon: "heart",
    colors: { sign: "#be123c", navy: "#881337", dark: "#4c0519", accent: "#fde68a", mist: "#fff1f2" },
    particleKind: "heart",
    introDurationMs: 6000,
    soundLabel: "Hộp nhạc lãng mạn",
  },
  phu_nu_8_3: {
    id: "phu_nu_8_3",
    name: "Quốc tế Phụ nữ 8/3",
    shortName: "8/3",
    scheduleLabel: "07/03 – 08/03 (2 ngày)",
    description: "Tông hồng sen trang nhã, cánh hoa rơi nhẹ tri ân phái đẹp.",
    defaultGreeting: "Chúc mừng ngày Quốc tế Phụ nữ 8/3 — Tự tin tay lái, rạng rỡ mỗi hành trình!",
    icon: "flower2",
    colors: { sign: "#be185d", navy: "#831843", dark: "#500724", accent: "#fde68a", mist: "#fdf2f8" },
    particleKind: "lotus",
    introDurationMs: 5500,
    soundLabel: "Giai điệu chuông hoa dịu",
  },
  gio_to: {
    id: "gio_to",
    name: "Giỗ Tổ Hùng Vương",
    shortName: "Giỗ Tổ",
    scheduleLabel: "09/03 – 10/03 ÂL (2 ngày)",
    description: "Nâu đồng & vàng trống đồng trang nghiêm tưởng nhớ các Vua Hùng.",
    defaultGreeting: "Hướng về cội nguồn — Chúc mừng Lễ Giỗ Tổ Hùng Vương 10/3 âm lịch!",
    icon: "landmark",
    colors: { sign: "#854d0e", navy: "#422006", dark: "#2e1604", accent: "#f5c542", mist: "#fbf7ee" },
    particleKind: null,
    introDurationMs: 5500,
    soundLabel: "Hồi trống đồng trang nghiêm",
  },
  dai_le_30_4: {
    id: "dai_le_30_4",
    name: "Giải phóng & QT Lao động",
    shortName: "30/4 – 1/5",
    scheduleLabel: "30/04 – 01/05 (2 ngày)",
    description: "Đỏ cờ sao vàng trang trọng chào mừng đại lễ 30/4 và 1/5.",
    defaultGreeting: "Chào mừng đại lễ 30/4 & 1/5 — Lái xe văn minh, kỳ nghỉ bình an!",
    icon: "flag",
    colors: { sign: "#b91c1c", navy: "#7f1d1d", dark: "#5c1111", accent: "#facc15", mist: "#fef7f5" },
    particleKind: null,
    introDurationMs: 5500,
    soundLabel: "Nhạc hiệu kèn đồng ngắn",
  },
  trung_thu: {
    id: "trung_thu",
    name: "Tết Trung thu",
    shortName: "Trung thu",
    scheduleLabel: "14/08 – 15/08 ÂL (2 ngày)",
    description: "Xanh chàm đêm rằm, trăng vàng & đèn ông sao trôi nhẹ.",
    defaultGreeting: "Tết Trung thu đoàn viên — Chúc gia đình ấm áp và bình an trên mọi nẻo đường!",
    icon: "moonStar",
    colors: { sign: "#263c6e", navy: "#162344", dark: "#0e172e", accent: "#f0b429", mist: "#f5f6fb" },
    particleKind: "lantern",
    introDurationMs: 6500,
    soundLabel: "Giai điệu ngũ cung rằm tháng Tám",
  },
  quoc_khanh: {
    id: "quoc_khanh",
    name: "Quốc khánh 2/9",
    shortName: "2/9",
    scheduleLabel: "01/09 – 02/09 (2 ngày)",
    description: "Đỏ cờ & vàng sao trang trọng kỷ niệm ngày Quốc khánh Việt Nam.",
    defaultGreeting: "Chào mừng Quốc khánh 2/9 — An toàn giao thông là hạnh phúc của mọi nhà!",
    icon: "flag",
    colors: { sign: "#b91c1c", navy: "#7f1d1d", dark: "#5c1111", accent: "#facc15", mist: "#fef7f5" },
    particleKind: null,
    introDurationMs: 5500,
    soundLabel: "Nhạc hiệu kèn đồng trang trọng",
  },
  phu_nu_20_10: {
    id: "phu_nu_20_10",
    name: "Phụ nữ Việt Nam 20/10",
    shortName: "20/10",
    scheduleLabel: "19/10 – 20/10 (2 ngày)",
    description: "Hồng sen ấm áp kèm cánh hoa rơi tôn vinh phụ nữ Việt Nam.",
    defaultGreeting: "Chúc mừng ngày Phụ nữ Việt Nam 20/10 — Mạnh mẽ, an toàn và hạnh phúc!",
    icon: "flower2",
    colors: { sign: "#be185d", navy: "#831843", dark: "#500724", accent: "#fde68a", mist: "#fdf2f8" },
    particleKind: "lotus",
    introDurationMs: 5500,
    soundLabel: "Giai điệu chuông hoa dịu",
  },
  nha_giao: {
    id: "nha_giao",
    name: "Ngày Nhà giáo VN 20/11",
    shortName: "20/11",
    scheduleLabel: "19/11 – 20/11 (2 ngày)",
    description: "Xanh ngọc & vàng tri ân đội ngũ giáo viên dạy lái xe Minh Huy.",
    defaultGreeting: "Tri ân ngày Nhà giáo Việt Nam 20/11 — Kính chúc quý thầy cô sức khỏe và vững bước!",
    icon: "graduationCap",
    colors: { sign: "#0f766e", navy: "#0d4a46", dark: "#042f2e", accent: "#fbbf24", mist: "#f0fdfa" },
    particleKind: "spark",
    introDurationMs: 6000,
    soundLabel: "Hợp âm tri ân ấm áp",
  },
  noel: {
    id: "noel",
    name: "Giáng sinh (Noel)",
    shortName: "Noel",
    scheduleLabel: "24/12 – 25/12 (2 ngày)",
    description: "Xanh thông, tuyết rơi nhẹ, ông già Noel & tuần lộc bay qua kèm đoạn nhạc 8 giây.",
    defaultGreeting: "Giáng sinh an lành — Chúc học viên thi tốt, vững tay lái và tràn ngập niềm vui!",
    icon: "snowflake",
    colors: { sign: "#165b33", navy: "#0f3a25", dark: "#082517", accent: "#f0c14b", mist: "#f1f7f4" },
    particleKind: "snow",
    introDurationMs: 8000,
    soundLabel: "Nhạc Noel riêng (8 giây)",
  },
};

/** Ngày Mùng 1 Tết Nguyên Đán Việt Nam (dương lịch, đã đối chiếu 2026–2035). */
export const LUNAR_TET_DATES: Record<number, { ymd: string; zodiac: string }> = {
  2026: { ymd: "2026-02-17", zodiac: "Bính Ngọ" },
  2027: { ymd: "2027-02-06", zodiac: "Đinh Mùi" },
  2028: { ymd: "2028-01-26", zodiac: "Mậu Thân" },
  2029: { ymd: "2029-02-13", zodiac: "Kỷ Dậu" },
  2030: { ymd: "2030-02-02", zodiac: "Canh Tuất" },
  2031: { ymd: "2031-01-23", zodiac: "Tân Hợi" },
  2032: { ymd: "2032-02-11", zodiac: "Nhâm Tý" },
  2033: { ymd: "2033-01-31", zodiac: "Quý Sửu" },
  2034: { ymd: "2034-02-19", zodiac: "Giáp Dần" },
  2035: { ymd: "2035-02-08", zodiac: "Ất Mão" },
};

/** Ngày Giỗ Tổ Hùng Vương 10/3 âm lịch (dương lịch, 2026–2030). */
export const GIO_TO_DATES: Record<number, string> = {
  2026: "2026-04-26",
  2027: "2027-04-16",
  2028: "2028-04-04",
  2029: "2029-04-23",
  2030: "2030-04-12",
};

/** Ngày Tết Trung thu 15/8 âm lịch (dương lịch, 2026–2030). */
export const TRUNG_THU_DATES: Record<number, string> = {
  2026: "2026-09-25",
  2027: "2027-09-15",
  2028: "2028-10-03",
  2029: "2029-09-22",
  2030: "2030-09-12",
};

const VALID_THEME_SET = new Set<string>(HOLIDAY_ORDER);

export function isHolidayThemeId(value: unknown): value is HolidayThemeId {
  return typeof value === "string" && VALID_THEME_SET.has(value);
}

export function isHolidayMode(value: unknown): value is HolidayMode {
  return value === "auto" || value === "manual";
}

/** Lấy ngày hôm nay YYYY-MM-DD theo múi giờ Việt Nam (Asia/Ho_Chi_Minh). */
export function getVnTodayYmd(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value ?? "2027";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function ymdToEpochDay(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

function inOffsetRange(todayYmd: string, anchorYmd: string | undefined, beforeDays: number, afterDays: number): boolean {
  if (!anchorYmd) return false;
  const diff = ymdToEpochDay(todayYmd) - ymdToEpochDay(anchorYmd);
  return diff >= -beforeDays && diff <= afterDays;
}

/** Tự động xác định ngày lễ Việt Nam từ chuỗi YYYY-MM-DD (giờ VN). */
export function detectAutoHoliday(ymd: string): { theme: HolidayThemeId; label: string } {
  const year = Number(ymd.slice(0, 4));
  const mmdd = ymd.slice(5, 10);

  // Tết Nguyên Đán: 10 ngày (từ 26 tháng Chạp đến hết Mùng 6 Tết), ưu tiên trước Valentine nếu trùng (vd 2026)
  const tet = LUNAR_TET_DATES[year];
  if (tet && inOffsetRange(ymd, tet.ymd, 4, 5)) {
    return { theme: "tet_nguyen_dan", label: `Tết Nguyên Đán ${tet.zodiac} ${year}` };
  }
  const nextTet = LUNAR_TET_DATES[year + 1];
  if (nextTet && inOffsetRange(ymd, nextTet.ymd, 4, 5)) {
    return { theme: "tet_nguyen_dan", label: `Tết Nguyên Đán ${nextTet.zodiac} ${year + 1}` };
  }

  // Tết Dương lịch: 10 ngày (01/01 → 10/01), hết 10 ngày tự về Mặc định
  if (mmdd >= "01-01" && mmdd <= "01-10") {
    return { theme: "tet_duong_lich", label: `Tết Dương lịch ${year}` };
  }
  // Các ngày lễ còn lại: đúng 2 ngày
  if (mmdd === "12-24" || mmdd === "12-25") {
    return { theme: "noel", label: `Giáng sinh ${year}` };
  }
  if (mmdd === "02-13" || mmdd === "02-14") {
    return { theme: "valentine", label: `Lễ Tình Nhân 14/2` };
  }
  if (mmdd === "03-07" || mmdd === "03-08") {
    return { theme: "phu_nu_8_3", label: `Quốc tế Phụ nữ 8/3` };
  }
  if (inOffsetRange(ymd, GIO_TO_DATES[year], 1, 0)) {
    return { theme: "gio_to", label: `Giỗ Tổ Hùng Vương 10/3 ÂL` };
  }
  if (mmdd === "04-30" || mmdd === "05-01") {
    return { theme: "dai_le_30_4", label: `Đại lễ 30/4 – 1/5` };
  }
  if (mmdd === "09-01" || mmdd === "09-02") {
    return { theme: "quoc_khanh", label: `Quốc khánh 2/9` };
  }
  if (inOffsetRange(ymd, TRUNG_THU_DATES[year], 1, 0)) {
    return { theme: "trung_thu", label: `Tết Trung thu 15/8 ÂL` };
  }
  if (mmdd === "10-19" || mmdd === "10-20") {
    return { theme: "phu_nu_20_10", label: `Phụ nữ Việt Nam 20/10` };
  }
  if (mmdd === "11-19" || mmdd === "11-20") {
    return { theme: "nha_giao", label: `Ngày Nhà giáo Việt Nam 20/11` };
  }

  return { theme: "default", label: "Ngày thường" };
}

export function formatHolidayGreeting(theme: HolidayThemeId, customGreeting: string, year: number): string {
  const cleaned = customGreeting.trim();
  if (cleaned) return cleaned;
  const tpl = HOLIDAY_THEMES[theme].defaultGreeting;
  if (!tpl) return "";
  const zodiac = LUNAR_TET_DATES[year]?.zodiac ?? "Mới";
  return tpl.replaceAll("{year}", String(year)).replaceAll("{zodiac}", zodiac);
}

export type ResolvedHoliday = {
  mode: HolidayMode;
  manualTheme: HolidayThemeId;
  activeTheme: HolidayThemeId;
  autoMatch: { theme: HolidayThemeId; label: string };
  todayYmd: string;
  effects: boolean;
  sound: boolean;
  customGreeting: string;
  greeting: string;
  tetYear: number;
};

export function resolveActiveHoliday(info?: SiteInfo | null, now: Date = new Date()): ResolvedHoliday {
  const mode: HolidayMode = isHolidayMode(info?.holiday_mode) ? info.holiday_mode : "auto";
  const manualTheme: HolidayThemeId = isHolidayThemeId(info?.holiday_theme) ? info.holiday_theme : "default";
  const todayYmd = getVnTodayYmd(now);
  const autoMatch = detectAutoHoliday(todayYmd);
  const activeTheme: HolidayThemeId = mode === "auto" ? autoMatch.theme : manualTheme;
  const effects = info?.holiday_effects !== "off";
  const sound = info?.holiday_sound !== "off";
  const customGreeting = typeof info?.holiday_greeting === "string" ? info.holiday_greeting.trim() : "";

  const currentYear = Number(todayYmd.slice(0, 4));
  const mmdd = todayYmd.slice(5, 10);
  // Tết Nguyên Đán / Tết Dương lịch cuối tháng 12 hướng tới năm mới kế tiếp
  const tetYear =
    activeTheme === "tet_duong_lich" && mmdd >= "12-30"
      ? currentYear + 1
      : activeTheme === "tet_nguyen_dan" && mmdd >= "12-01"
        ? currentYear + 1
        : currentYear;

  return {
    mode,
    manualTheme,
    activeTheme,
    autoMatch,
    todayYmd,
    effects,
    sound,
    customGreeting,
    greeting: formatHolidayGreeting(activeTheme, customGreeting, tetYear),
    tetYear,
  };
}

/** Danh sách 4 ngày lễ sắp tới từ hôm nay (để Admin xem lịch tự động). */
export function getUpcomingHolidays(todayYmd: string, count = 4): { theme: HolidayThemeId; dateYmd: string; label: string }[] {
  const year = Number(todayYmd.slice(0, 4));
  const candidates: { theme: HolidayThemeId; dateYmd: string; label: string }[] = [];
  for (const y of [year, year + 1]) {
    const tet = LUNAR_TET_DATES[y];
    if (tet) candidates.push({ theme: "tet_nguyen_dan", dateYmd: tet.ymd, label: `Tết Nguyên Đán ${tet.zodiac}` });
    candidates.push({ theme: "valentine", dateYmd: `${y}-02-14`, label: "Lễ Tình Nhân 14/2" });
    candidates.push({ theme: "phu_nu_8_3", dateYmd: `${y}-03-08`, label: "Quốc tế Phụ nữ 8/3" });
    if (GIO_TO_DATES[y]) candidates.push({ theme: "gio_to", dateYmd: GIO_TO_DATES[y], label: "Giỗ Tổ Hùng Vương" });
    candidates.push({ theme: "dai_le_30_4", dateYmd: `${y}-04-30`, label: "Giải phóng & 1/5" });
    candidates.push({ theme: "quoc_khanh", dateYmd: `${y}-09-02`, label: "Quốc khánh 2/9" });
    if (TRUNG_THU_DATES[y]) candidates.push({ theme: "trung_thu", dateYmd: TRUNG_THU_DATES[y], label: "Tết Trung thu" });
    candidates.push({ theme: "phu_nu_20_10", dateYmd: `${y}-10-20`, label: "Phụ nữ Việt Nam 20/10" });
    candidates.push({ theme: "nha_giao", dateYmd: `${y}-11-20`, label: "Nhà giáo Việt Nam 20/11" });
    candidates.push({ theme: "noel", dateYmd: `${y}-12-25`, label: "Giáng sinh (Noel)" });
    candidates.push({ theme: "tet_duong_lich", dateYmd: `${y + 1}-01-01`, label: `Tết Dương lịch ${y + 1}` });
  }
  return candidates
    .filter((c) => c.dateYmd >= todayYmd)
    .sort((a, b) => a.dateYmd.localeCompare(b.dateYmd))
    .slice(0, count);
}

/** Ẩn hiệu ứng bay ngang & hạt rơi trên các màn đang làm bài thi thử để học viên tập trung. */
export function isHolidayQuietPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname.startsWith("/thi-thu/lam-bai") || pathname.startsWith("/student/exams");
}
