"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarClock, Check, Eye, EyeOff, RotateCcw, Save, SlidersHorizontal, Sparkles, Volume2 } from "lucide-react";
import { HolidayIcon } from "@/components/holiday/admin-theme-switcher";
import { triggerHolidayIntroReplay } from "@/components/holiday/holiday-theme-layer";
import {
  formatHolidayGreeting,
  HOLIDAY_ORDER,
  HOLIDAY_THEMES,
  type HolidayMode,
  type HolidayThemeId,
  type ResolvedHoliday,
} from "@/lib/holiday-theme";
import { send } from "@/lib/send";

function fmtDateVi(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return y && m && d ? `${d}/${m}/${y}` : ymd;
}

export function ThemeManager({
  initial,
  upcoming,
}: {
  initial: ResolvedHoliday;
  upcoming: { theme: HolidayThemeId; dateYmd: string; label: string }[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<HolidayMode>(initial.mode);
  const [manualTheme, setManualTheme] = useState<HolidayThemeId>(initial.manualTheme);
  const [effects, setEffects] = useState<boolean>(initial.effects);
  const [sound, setSound] = useState<boolean>(initial.sound);
  const [greeting, setGreeting] = useState<string>(initial.customGreeting);
  const [previewFull, setPreviewFull] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const effectiveTheme: HolidayThemeId = mode === "auto" ? initial.autoMatch.theme : manualTheme;
  const effectiveMeta = HOLIDAY_THEMES[effectiveTheme];
  const previewGreeting = formatHolidayGreeting(effectiveTheme, greeting, initial.tetYear);

  // Tạm gắn thuộc tính xem thử lên <html> chỉ trên máy Admin
  useEffect(() => {
    if (!previewFull) {
      delete document.documentElement.dataset.holidayPreview;
      return;
    }
    document.documentElement.dataset.holidayPreview = effectiveTheme;
    return () => {
      delete document.documentElement.dataset.holidayPreview;
    };
  }, [previewFull, effectiveTheme]);

  const saveConfig = async (overrides?: { mode?: HolidayMode; theme?: HolidayThemeId; effects?: boolean; sound?: boolean; greeting?: string }) => {
    setSaving(true);
    setMessage(null);
    const nextMode = overrides?.mode ?? mode;
    const nextTheme = overrides?.theme ?? manualTheme;
    const nextEffects = overrides?.effects ?? effects;
    const nextSound = overrides?.sound ?? sound;
    const nextGreeting = (overrides?.greeting ?? greeting).trim();

    const err = await send(
      "admin/cms/theme",
      {
        mode: nextMode,
        theme: nextTheme,
        effects: nextEffects ? "on" : "off",
        sound: nextSound ? "on" : "off",
        greeting: nextGreeting,
      },
      "PUT",
    );
    setSaving(false);

    if (err) {
      setMessage({ ok: false, text: err });
      return;
    }

    setMode(nextMode);
    setManualTheme(nextTheme);
    setEffects(nextEffects);
    setSound(nextSound);
    setGreeting(nextGreeting);
    setPreviewFull(false);
    setMessage({
      ok: true,
      text:
        nextMode === "auto"
          ? `Đã bật chế độ Tự động theo lịch Việt Nam (hôm nay: ${initial.autoMatch.label}).`
          : `Đã áp dụng giao diện "${HOLIDAY_THEMES[nextTheme].name}" cho toàn bộ hệ thống.`,
    });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Công tắc 2 chế độ: Tự động vs Admin tự chỉnh */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-navy">Chế độ điều khiển</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Hôm nay ({fmtDateVi(initial.todayYmd)}, giờ Việt Nam) trùng với:{" "}
              <strong className="text-navy">{initial.autoMatch.label}</strong>
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              aria-pressed={mode === "auto"}
              onClick={() => setMode("auto")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                mode === "auto" ? "bg-white text-navy shadow-xs ring-1 ring-slate-200" : "text-slate-600 hover:text-navy"
              }`}
            >
              <CalendarClock className="size-4" aria-hidden="true" />
              Tự động theo lịch VN
            </button>
            <button
              type="button"
              aria-pressed={mode === "manual"}
              onClick={() => setMode("manual")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                mode === "manual" ? "bg-white text-navy shadow-xs ring-1 ring-slate-200" : "text-slate-600 hover:text-navy"
              }`}
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              Admin tự chỉnh
            </button>
          </div>
        </div>

        {/* Thông tin quy tắc Tự động hiện hành */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="text-xs text-slate-600">
            <strong>Quy tắc hiện tại:</strong> Không tự chuyển qua lại giữa các nền lễ — tự động giữ{" "}
            <strong className="text-navy">Tết Dương lịch 2027 (01/01 – 10/01/2027)</strong>, hết 10 ngày tự về{" "}
            <strong className="text-navy">Mặc định</strong> (từ 11/01/2027). Các dịp lễ khác chỉ bật khi Admin tự chọn.
          </p>
          <p className="mt-2 text-[11px] font-bold text-slate-500">Gợi ý dịp lễ sắp tới để Admin bật thủ công:</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {upcoming.map((u) => (
              <li
                key={`${u.theme}-${u.dateYmd}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700"
              >
                <span
                  className="inline-block size-2 rounded-full"
                  style={{ backgroundColor: HOLIDAY_THEMES[u.theme].colors.sign }}
                  aria-hidden="true"
                />
                <span className="font-semibold text-navy">{u.label}</span>
                <span className="text-slate-500">({fmtDateVi(u.dateYmd)})</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Lưới chọn 12 giao diện */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-navy">Danh sách giao diện ngày lễ (12 chế độ)</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {mode === "auto"
                ? "Bấm vào một thẻ bất kỳ để chuyển sang chế độ Admin tự chỉnh và xem thử giao diện đó ngay."
                : "Chọn giao diện muốn áp dụng cho toàn bộ trang khách, đăng nhập, học viên, giáo viên và admin."}
            </p>
          </div>
          {effectiveTheme !== "default" ? (
            <button
              type="button"
              onClick={() => triggerHolidayIntroReplay(effectiveTheme)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sign/30 bg-mist px-3 py-1.5 text-xs font-bold text-sign hover:bg-sign hover:text-white"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              Xem thử hiệu ứng &amp; âm thanh
            </button>
          ) : null}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {HOLIDAY_ORDER.map((id) => {
            const item = HOLIDAY_THEMES[id];
            const isActive = effectiveTheme === id;
            const isSavedActive = initial.activeTheme === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setMode("manual");
                  setManualTheme(id);
                }}
                className={`group flex cursor-pointer flex-col rounded-xl border-2 p-3.5 text-left transition ${
                  isActive
                    ? "border-sign bg-mist/60 shadow-sm"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                }`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-white shadow-xs"
                    style={{ backgroundColor: item.colors.sign }}
                  >
                    <HolidayIcon name={item.icon} className="size-4.5" />
                  </span>
                  <div className="flex items-center gap-1">
                    {isSavedActive ? (
                      <span className="rounded-full bg-go px-2 py-0.5 text-[10px] font-bold text-white">
                        Đang chạy
                      </span>
                    ) : null}
                    {isActive ? (
                      <span className="inline-flex size-5 items-center justify-center rounded-full bg-sign text-white">
                        <Check className="size-3" aria-hidden="true" />
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="mt-2.5 text-sm font-extrabold text-navy">{item.name}</p>
                <p className="text-[11px] font-semibold text-slate-500">{item.scheduleLabel}</p>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">{item.description}</p>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                  <div className="flex items-center gap-1" aria-hidden="true">
                    <span className="size-4 rounded-full ring-1 ring-black/10" style={{ backgroundColor: item.colors.navy }} />
                    <span className="size-4 rounded-full ring-1 ring-black/10" style={{ backgroundColor: item.colors.sign }} />
                    <span className="size-4 rounded-full ring-1 ring-black/10" style={{ backgroundColor: item.colors.accent }} />
                    <span className="size-4 rounded-full ring-1 ring-black/10" style={{ backgroundColor: item.colors.mist }} />
                  </div>
                  <span className="truncate text-[10px] font-medium text-slate-500">{item.soundLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tùy chỉnh hiển thị & Xem trước trực tiếp */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-extrabold text-navy">Tùy chỉnh hiển thị</h2>

          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-slate-200 p-3">
            <span>
              <span className="block text-sm font-bold text-slate-900">Bật hiệu ứng rơi &amp; bay ngang</span>
              <span className="mt-0.5 block text-xs text-slate-500">
                Hoa mai, tuyết rơi, tuần lộc Noel, dê vàng &amp; pháo hoa Tết. Tự tắt trên màn thi thử và khi máy bật giảm chuyển động.
              </span>
            </span>
            <input
              type="checkbox"
              checked={effects}
              onChange={(e) => setEffects(e.target.checked)}
              className="mt-1 size-4.5 accent-sign"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-slate-200 p-3">
            <span className="flex gap-2">
              <Volume2 className="mt-0.5 size-4 shrink-0 text-sign" aria-hidden="true" />
              <span>
                <span className="block text-sm font-bold text-slate-900">Bật âm thanh chào mừng</span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  Noel phát đoạn nhạc 8 giây; Tết phát tiếng pháo hoa nổ bụp bụp bụp; các dịp lễ khác có giai điệu đặc trưng riêng.
                </span>
              </span>
            </span>
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => setSound(e.target.checked)}
              className="mt-1 size-4.5 accent-sign"
            />
          </label>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="holiday-greeting-input" className="text-sm font-bold text-slate-900">
                Câu chúc trên thanh đầu trang (tùy chọn)
              </label>
              <span className="text-xs text-slate-500">{greeting.length}/140</span>
            </div>
            <input
              id="holiday-greeting-input"
              type="text"
              maxLength={140}
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              placeholder={effectiveMeta.defaultGreeting ? "Để trống để dùng câu chúc mặc định của ngày lễ" : "Không có câu chúc khi ở chế độ Mặc định"}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sign focus:outline-none"
            />
            {greeting ? (
              <button
                type="button"
                onClick={() => setGreeting("")}
                className="mt-1 cursor-pointer text-xs font-semibold text-sign hover:underline"
              >
                Dùng lại câu chúc mặc định
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveConfig()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sign px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:opacity-95 disabled:opacity-50"
            >
              <Save className="size-4" aria-hidden="true" />
              {saving ? "Đang lưu..." : "Áp dụng cho toàn web"}
            </button>

            <button
              type="button"
              onClick={() => setPreviewFull((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {previewFull ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              {previewFull ? "Tắt xem thử toàn trang" : "Xem thử toàn trang"}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void saveConfig({ mode: "auto", theme: "default", effects: true, sound: true, greeting: "" })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Về chế độ Tự động
            </button>
          </div>

          {message ? (
            <p
              role="status"
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                message.ok ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" : "bg-red-50 text-red-700 ring-1 ring-red-200"
              }`}
            >
              {message.text}
            </p>
          ) : null}
        </div>

        {/* Khung xem trước trực tiếp */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-navy">Xem trước: {effectiveMeta.name}</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
              {mode === "auto" ? "Tự động" : "Tự chỉnh"}
            </span>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 shadow-sm">
            {/* Dải chúc mừng mô phỏng */}
            {previewGreeting ? (
              <div
                className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] font-semibold text-white"
                style={{ backgroundColor: effectiveMeta.colors.dark }}
              >
                <span className="truncate">{previewGreeting}</span>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: effectiveMeta.colors.accent, color: effectiveMeta.colors.dark }}
                >
                  Xem hiệu ứng
                </span>
              </div>
            ) : null}

            {/* Thanh tiêu đề mô phỏng */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex size-7 items-center justify-center rounded-md text-xs font-extrabold text-white"
                  style={{ backgroundColor: effectiveMeta.colors.sign }}
                >
                  MH
                </span>
                <span className="text-xs font-extrabold uppercase italic" style={{ color: effectiveMeta.colors.navy }}>
                  Lái xe <span style={{ color: effectiveMeta.colors.sign }}>Minh Huy</span>
                </span>
              </div>
              <span
                className="rounded-md px-2.5 py-1 text-[10px] font-extrabold"
                style={{ backgroundColor: effectiveMeta.colors.accent, color: effectiveMeta.colors.dark }}
              >
                Đăng nhập
              </span>
            </div>

            {/* Khung nội bộ mô phỏng */}
            <div className="grid grid-cols-[120px_1fr]" style={{ backgroundColor: effectiveMeta.colors.mist }}>
              <div
                className="space-y-1.5 p-2.5 text-[11px] text-white"
                style={{
                  background: `linear-gradient(to bottom, ${effectiveMeta.colors.navy}, ${effectiveMeta.colors.dark})`,
                }}
              >
                <div className="rounded-md bg-white px-2 py-1 font-bold" style={{ color: effectiveMeta.colors.navy }}>
                  Tổng quan
                </div>
                <div className="px-2 py-0.5 opacity-80">Lịch học</div>
                <div className="px-2 py-0.5 opacity-80">Lịch thi</div>
                <div className="px-2 py-0.5 opacity-80">Giao diện lễ</div>
              </div>
              <div className="space-y-2.5 p-3.5">
                <p className="text-sm font-extrabold" style={{ color: effectiveMeta.colors.navy }}>
                  Khu vực đào tạo hạng B &amp; C1
                </p>
                <p className="text-xs text-slate-600">
                  Màu chữ đạt chuẩn WCAG AA; màu nghiệp vụ thi cử luôn giữ nguyên để học viên dễ phân biệt.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span
                    className="rounded-md px-2.5 py-1 text-[11px] font-bold text-white"
                    style={{ backgroundColor: effectiveMeta.colors.sign }}
                  >
                    Nút chính
                  </span>
                  <span className="rounded-full bg-go px-2 py-0.5 text-[10px] font-bold text-white">
                    Đạt (giữ nguyên)
                  </span>
                  <span className="rounded-full bg-stop px-2 py-0.5 text-[10px] font-bold text-white">
                    Trượt (giữ nguyên)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Mẹo: bấm <strong>Xem thử hiệu ứng &amp; âm thanh</strong> để xem trước ông già Noel/tuần lộc hoặc dê vàng Đinh Mùi 2027 cùng pháo hoa trước khi lưu.
          </p>
        </div>
      </section>
    </div>
  );
}
