import assert from "node:assert/strict";
import { test } from "node:test";
import { detectAutoHoliday, resolveActiveHoliday, isHolidayQuietPath, getUpcomingHolidays } from "./holiday-theme.ts";

test("detectAutoHoliday keeps only New Year 2027 for 10 days then reverts to default", () => {
  // Chỉ giữ Tết Dương lịch 2027 đúng 10 ngày (01/01 -> 10/01/2027)
  assert.equal(detectAutoHoliday("2027-01-01").theme, "tet_duong_lich");
  assert.equal(detectAutoHoliday("2027-01-02").theme, "tet_duong_lich");
  assert.equal(detectAutoHoliday("2027-01-10").theme, "tet_duong_lich");
  // Từ 11/01/2027 trở đi tự động về Mặc định, không tự nhảy qua các ngày lễ khác
  assert.equal(detectAutoHoliday("2027-01-11").theme, "default");
  assert.equal(detectAutoHoliday("2027-02-06").theme, "default");
  assert.equal(detectAutoHoliday("2027-02-14").theme, "default");
  assert.equal(detectAutoHoliday("2027-03-08").theme, "default");
  assert.equal(detectAutoHoliday("2027-04-16").theme, "default");
  assert.equal(detectAutoHoliday("2027-04-30").theme, "default");
  assert.equal(detectAutoHoliday("2027-09-02").theme, "default");
  assert.equal(detectAutoHoliday("2027-09-15").theme, "default");
  assert.equal(detectAutoHoliday("2027-10-20").theme, "default");
  assert.equal(detectAutoHoliday("2027-11-20").theme, "default");
  assert.equal(detectAutoHoliday("2027-12-25").theme, "default");
  assert.equal(detectAutoHoliday("2026-12-31").theme, "default");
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
