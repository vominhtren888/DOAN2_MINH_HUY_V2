import assert from "node:assert/strict";
import { test } from "node:test";
import { detectAutoHoliday, resolveActiveHoliday, isHolidayQuietPath, getUpcomingHolidays } from "./holiday-theme.ts";

test("detectAutoHoliday covers all 10 Vietnamese holidays accurately", () => {
  assert.equal(detectAutoHoliday("2027-01-01").theme, "tet_duong_lich");
  assert.equal(detectAutoHoliday("2026-12-31").theme, "tet_duong_lich");
  assert.equal(detectAutoHoliday("2027-01-30").theme, "tet_nguyen_dan");
  assert.equal(detectAutoHoliday("2027-02-06").theme, "tet_nguyen_dan");
  assert.equal(detectAutoHoliday("2027-02-11").theme, "tet_nguyen_dan");
  assert.equal(detectAutoHoliday("2027-02-14").theme, "valentine");
  // Năm 2026: Mùng 1 = 17/02/2026 -> 14/02 ưu tiên Tết Nguyên Đán trước Valentine
  assert.equal(detectAutoHoliday("2026-02-14").theme, "tet_nguyen_dan");
  assert.equal(detectAutoHoliday("2027-03-08").theme, "phu_nu_8_3");
  assert.equal(detectAutoHoliday("2027-04-16").theme, "gio_to");
  assert.equal(detectAutoHoliday("2027-04-30").theme, "dai_le_30_4");
  assert.equal(detectAutoHoliday("2027-05-01").theme, "dai_le_30_4");
  assert.equal(detectAutoHoliday("2027-09-02").theme, "quoc_khanh");
  assert.equal(detectAutoHoliday("2027-09-15").theme, "trung_thu");
  assert.equal(detectAutoHoliday("2027-10-20").theme, "phu_nu_20_10");
  assert.equal(detectAutoHoliday("2027-11-20").theme, "nha_giao");
  assert.equal(detectAutoHoliday("2027-12-25").theme, "noel");
  assert.equal(detectAutoHoliday("2027-06-15").theme, "default");
});

test("resolveActiveHoliday respects manual override and Tet 2027 zodiac greeting", () => {
  const auto = resolveActiveHoliday(
    { holiday_mode: "auto", holiday_theme: "noel", holiday_effects: "on", holiday_sound: "on", holiday_greeting: "" },
    new Date("2027-01-01T05:00:00Z"),
  );
  assert.equal(auto.activeTheme, "tet_duong_lich");
  assert.match(auto.greeting, /2027/);

  const manualTet = resolveActiveHoliday(
    { holiday_mode: "manual", holiday_theme: "tet_nguyen_dan", holiday_effects: "on", holiday_sound: "on", holiday_greeting: "" },
    new Date("2027-01-01T05:00:00Z"),
  );
  assert.equal(manualTet.activeTheme, "tet_nguyen_dan");
  assert.match(manualTet.greeting, /Đinh Mùi/);
  assert.match(manualTet.greeting, /2027/);

  const invalid = resolveActiveHoliday(
    { holiday_mode: "manual", holiday_theme: "hacker_theme" },
    new Date("2027-06-15T05:00:00Z"),
  );
  assert.equal(invalid.activeTheme, "default");
});

test("isHolidayQuietPath suppresses effects during mock exams", () => {
  assert.equal(isHolidayQuietPath("/thi-thu/lam-bai"), true);
  assert.equal(isHolidayQuietPath("/student/exams/12"), true);
  assert.equal(isHolidayQuietPath("/student/dashboard"), false);
  assert.equal(isHolidayQuietPath("/"), false);
});

test("getUpcomingHolidays returns sorted upcoming holidays", () => {
  const list = getUpcomingHolidays("2027-01-01", 4);
  assert.equal(list.length, 4);
  assert.equal(list[0].theme, "tet_nguyen_dan");
  assert.equal(list[0].dateYmd, "2027-02-06");
  assert.equal(list[1].theme, "valentine");
  assert.equal(list[1].dateYmd, "2027-02-14");
});
