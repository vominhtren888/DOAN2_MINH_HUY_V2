"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, X } from "lucide-react";
import { playHolidayAudio, stopHolidayAudio } from "@/lib/holiday-audio";
import {
  HOLIDAY_THEMES,
  isHolidayQuietPath,
  type HolidayThemeId,
  type ResolvedHoliday,
} from "@/lib/holiday-theme";
import { FireworksCanvas } from "./fireworks-canvas";
import { CornerOrnaments, NoelFlyover, OccasionEmblem, TetGoatFlyover, ValentineCouplePop } from "./holiday-mascots";

const PARTICLE_SLOTS = [
  { left: "4%", delay: "0s", dur: "11s", size: 14 },
  { left: "13%", delay: "2.2s", dur: "13s", size: 11 },
  { left: "23%", delay: "4.5s", dur: "12s", size: 15 },
  { left: "34%", delay: "1.1s", dur: "14s", size: 10 },
  { left: "46%", delay: "3.4s", dur: "11.5s", size: 13 },
  { left: "58%", delay: "0.7s", dur: "12.8s", size: 12 },
  { left: "69%", delay: "2.8s", dur: "13.6s", size: 15 },
  { left: "79%", delay: "5.1s", dur: "11.2s", size: 11 },
  { left: "89%", delay: "1.7s", dur: "14.2s", size: 14 },
  { left: "95%", delay: "3.9s", dur: "12.2s", size: 10 },
];

export const HOLIDAY_REPLAY_EVENT = "mh-replay-holiday-intro";
export const HOLIDAY_LOGIN_FLAG = "mh-holiday-intro-replay";

/** Gọi từ nút Xem lại / Xem thử hiệu ứng ở bất kỳ đâu trên trang. */
export function triggerHolidayIntroReplay(overrideTheme?: HolidayThemeId) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(HOLIDAY_REPLAY_EVENT, { detail: { theme: overrideTheme } }));
}

function FallingParticles({ kind }: { kind: NonNullable<(typeof HOLIDAY_THEMES)[HolidayThemeId]["particleKind"]> }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden print:hidden" aria-hidden="true">
      {PARTICLE_SLOTS.map((p, idx) => (
        <span
          key={idx}
          className="mh-drift absolute -top-8"
          style={{
            left: p.left,
            animationDelay: p.delay,
            animationDuration: p.dur,
          }}
        >
          {kind === "mai" ? (
            <svg width={p.size} height={p.size} viewBox="0 0 20 20">
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} rx="3.2" ry="5" cy="-4.5" cx="0" fill="#facc15" transform={`translate(10 10) rotate(${a})`} />
              ))}
              <circle cx="10" cy="10" r="2" fill="#a61c24" />
            </svg>
          ) : kind === "snow" ? (
            <svg width={p.size} height={p.size} viewBox="0 0 20 20">
              <circle cx="10" cy="10" r="5" fill="#e0f2fe" opacity="0.9" />
              <line x1="10" y1="2" x2="10" y2="18" stroke="#bae6fd" strokeWidth="1.5" />
              <line x1="2" y1="10" x2="18" y2="10" stroke="#bae6fd" strokeWidth="1.5" />
            </svg>
          ) : kind === "heart" ? (
            <svg width={p.size} height={p.size} viewBox="0 0 20 20">
              <path d="M10 17 C10 17 2 12 2 6.5 C2 3.5 4.5 2 6.8 2 C8.3 2 9.4 2.9 10 4.2 C10.6 2.9 11.7 2 13.2 2 C15.5 2 18 3.5 18 6.5 C18 12 10 17 10 17 Z" fill="#fb7185" opacity="0.72" />
            </svg>
          ) : kind === "lotus" ? (
            <svg width={p.size} height={p.size} viewBox="0 0 20 20">
              <ellipse cx="10" cy="10" rx="4" ry="7" fill="#f472b6" opacity="0.75" transform="rotate(-25 10 10)" />
              <ellipse cx="10" cy="10" rx="3.2" ry="5.5" fill="#fbcfe8" opacity="0.8" transform="rotate(20 10 10)" />
            </svg>
          ) : kind === "lantern" ? (
            <span className="block size-2.5 rounded-full bg-amber-300/80 shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
          ) : (
            <svg width={p.size} height={p.size} viewBox="0 0 20 20">
              <polygon points="10,1 12.2,7.8 19,10 12.2,12.2 10,19 7.8,12.2 1,10 7.8,7.8" fill="#fbbf24" opacity="0.75" />
            </svg>
          )}
        </span>
      ))}
    </div>
  );
}

export function HieuUngLeHoi({ holiday }: { holiday: ResolvedHoliday }) {
  const pathname = usePathname();
  const isQuiet = isHolidayQuietPath(pathname);

  const [introTheme, setIntroTheme] = useState<HolidayThemeId | null>(null);
  const [introKey, setIntroKey] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);

  const isFireworkTheme = (t: HolidayThemeId | null) => t === "tet_duong_lich" || t === "tet_nguyen_dan";

  const clearIntroTimers = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  const closeIntro = useCallback(() => {
    clearIntroTimers();
    stopHolidayAudio();
    setIntroTheme(null);
    setIsExiting(false);
    setAudioBlocked(false);
  }, [clearIntroTimers]);

  const beginExitAndClose = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setIsExiting(true);
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null;
      stopHolidayAudio();
      setIntroTheme(null);
      setIsExiting(false);
      setAudioBlocked(false);
    }, 760);
  }, []);

  const startIntro = useCallback(
    (targetTheme: HolidayThemeId, withSound: boolean) => {
      if (targetTheme === "default") return;
      const meta = HOLIDAY_THEMES[targetTheme];
      if (!meta || meta.introDurationMs <= 0) return;

      clearIntroTimers();
      stopHolidayAudio();

      setIntroTheme(targetTheme);
      setIntroKey((k) => k + 1);
      setIsExiting(false);
      setAudioBlocked(false);

      if (targetTheme === "valentine") {
        // Hiện đôi tình nhân suốt lúc phát nhạc; hết nhạc thì pop nhỏ dần rồi biến mất
        if (withSound) {
          exitTimerRef.current = window.setTimeout(beginExitAndClose, meta.introDurationMs + 3000);
          void playHolidayAudio(targetTheme, { onEnded: beginExitAndClose }).then((status) => {
            if (status === "blocked") {
              setAudioBlocked(true);
              if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
              exitTimerRef.current = window.setTimeout(beginExitAndClose, meta.introDurationMs);
            } else if (status === "skipped") {
              // Bị dừng giữa chừng bởi close/replay thì không đặt lại timer mới
            }
          });
        } else {
          exitTimerRef.current = window.setTimeout(beginExitAndClose, meta.introDurationMs);
        }
        return;
      }

      if (withSound) {
        void playHolidayAudio(targetTheme).then((status) => {
          if (status === "blocked") setAudioBlocked(true);
        });
      }

      hideTimerRef.current = window.setTimeout(() => {
        hideTimerRef.current = null;
        stopHolidayAudio();
        setIntroTheme(null);
        setIsExiting(false);
        setAudioBlocked(false);
      }, meta.introDurationMs + 450);
    },
    [beginExitAndClose, clearIntroTimers],
  );

  // Chạy 1 lần mỗi phiên truy cập, hoặc chạy lại ngay sau khi bấm Đăng nhập
  useEffect(() => {
    if (holiday.activeTheme === "default" || !holiday.effects || isQuiet) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let shouldPlay = false;
    try {
      const loginReplay = sessionStorage.getItem(HOLIDAY_LOGIN_FLAG) === "1";
      const seenKey = `mh-holiday-seen-${holiday.activeTheme}-${holiday.todayYmd}`;
      if (loginReplay) {
        sessionStorage.removeItem(HOLIDAY_LOGIN_FLAG);
        sessionStorage.setItem(seenKey, "1");
        shouldPlay = true;
      } else if (!sessionStorage.getItem(seenKey)) {
        sessionStorage.setItem(seenKey, "1");
        shouldPlay = true;
      }
    } catch {
      shouldPlay = false;
    }

    if (!shouldPlay) return;
    const t = window.setTimeout(() => {
      startIntro(holiday.activeTheme, holiday.sound);
    }, 80);
    return () => window.clearTimeout(t);
  }, [holiday.activeTheme, holiday.effects, holiday.sound, holiday.todayYmd, isQuiet, startIntro]);

  // Lắng nghe nút "Xem lại" / "Xem thử hiệu ứng"
  useEffect(() => {
    const onReplay = (ev: Event) => {
      const detail = (ev as CustomEvent<{ theme?: HolidayThemeId }>).detail;
      const target = detail?.theme && HOLIDAY_THEMES[detail.theme] ? detail.theme : holiday.activeTheme;
      if (target === "default") return;
      startIntro(target, holiday.sound);
    };
    window.addEventListener(HOLIDAY_REPLAY_EVENT, onReplay);
    return () => {
      window.removeEventListener(HOLIDAY_REPLAY_EVENT, onReplay);
    };
  }, [holiday.activeTheme, holiday.sound, startIntro]);

  useEffect(() => {
    if (isQuiet && introTheme) {
      const t = window.setTimeout(() => closeIntro(), 0);
      return () => window.clearTimeout(t);
    }
  }, [isQuiet, introTheme, closeIntro]);

  useEffect(() => () => closeIntro(), [closeIntro]);

  const activeMeta = HOLIDAY_THEMES[holiday.activeTheme];
  const introMeta = introTheme ? HOLIDAY_THEMES[introTheme] : null;
  const introTitle =
    introTheme === "tet_nguyen_dan"
      ? `Chúc mừng năm mới ${holiday.tetYear}`
      : introTheme === "tet_duong_lich"
        ? `Chúc mừng năm mới ${holiday.tetYear}`
        : introMeta?.name ?? "";

  return (
    <>
      {holiday.activeTheme !== "default" && !isQuiet ? <CornerOrnaments theme={holiday.activeTheme} /> : null}
      {holiday.activeTheme !== "default" && holiday.effects && !isQuiet && activeMeta.particleKind ? (
        <FallingParticles kind={activeMeta.particleKind} />
      ) : null}

      {introTheme && introMeta && !isQuiet ? (
        <div key={introKey} className="pointer-events-none fixed inset-0 z-50 overflow-hidden print:hidden" role="status" aria-live="polite">
          {introTheme === "noel" ? <NoelFlyover /> : null}
          {introTheme === "valentine" ? <ValentineCouplePop exiting={isExiting} /> : null}
          {isFireworkTheme(introTheme) ? (
            <>
              <FireworksCanvas durationMs={introMeta.introDurationMs} />
              <TetGoatFlyover year={holiday.tetYear} />
            </>
          ) : null}

          {/* Dải chào mừng nổi ở tầng trên cùng (không che vùng làm việc chính) */}
          <div
            className={`pointer-events-none relative z-50 flex justify-center px-3 pt-3 transition-opacity duration-500 sm:pt-4 ${
              isExiting ? "opacity-0" : "opacity-100"
            }`}
          >
            <div className="mh-intro-banner pointer-events-auto flex max-w-xl items-center gap-3 rounded-2xl border-2 border-[var(--theme-accent)] bg-navy/95 px-4 py-2.5 text-white shadow-2xl backdrop-blur-sm">
              {introTheme !== "noel" && introTheme !== "tet_nguyen_dan" ? <OccasionEmblem theme={introTheme} /> : null}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold tracking-tight text-[var(--theme-accent)] sm:text-base">{introTitle}</p>
                <p className="text-xs leading-snug text-white/95">
                  {introTheme === holiday.activeTheme && holiday.greeting
                    ? holiday.greeting
                    : introMeta.defaultGreeting
                        .replaceAll("{year}", String(holiday.tetYear))
                        .replaceAll("{zodiac}", "Đinh Mùi")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {audioBlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAudioBlocked(false);
                      if (introTheme === "valentine") {
                        clearIntroTimers();
                        setIsExiting(false);
                        exitTimerRef.current = window.setTimeout(beginExitAndClose, introMeta.introDurationMs + 3000);
                        void playHolidayAudio(introTheme, { onEnded: beginExitAndClose });
                      } else {
                        void playHolidayAudio(introTheme);
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--theme-accent)] px-2.5 py-1.5 text-xs font-extrabold text-navy hover:brightness-95"
                  >
                    <Volume2 className="size-3.5" aria-hidden="true" />
                    Bật nhạc
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={closeIntro}
                  aria-label="Bỏ qua hiệu ứng chào mừng"
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
