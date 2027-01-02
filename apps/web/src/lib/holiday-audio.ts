"use client";

import type { HolidayThemeId } from "./holiday-theme";

let activeAudioEl: HTMLAudioElement | null = null;
let activeCtx: AudioContext | null = null;
let activeTimers: number[] = [];
let cachedNoiseBuf: AudioBuffer | null = null;

function clearTimers() {
  for (const id of activeTimers) window.clearTimeout(id);
  activeTimers = [];
}

/** Dừng ngay mọi âm thanh lễ hội đang phát (tránh chồng tiếng khi xem lại hoặc đổi theme). */
export function stopHolidayAudio() {
  clearTimers();
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeCtx) {
    const ctx = activeCtx;
    activeCtx = null;
    cachedNoiseBuf = null;
    void ctx.close().catch(() => {});
  }
}

const MP3_TRACKS: Partial<Record<HolidayThemeId, { src: string; volume: number; maxMs: number }>> = {
  noel: { src: "/audio/noel-intro.mp3", volume: 0.55, maxMs: 8200 },
  tet_nguyen_dan: { src: "/audio/tet-nguyen-dan-intro.mp3", volume: 0.72, maxMs: 10300 },
  tet_duong_lich: { src: "/audio/newyear-2027-intro.mp3", volume: 0.72, maxMs: 8800 },
  trung_thu: { src: "/audio/trung-thu-intro.mp3", volume: 0.65, maxMs: 12300 },
  valentine: { src: "/audio/valentine-intro.mp3", volume: 0.68, maxMs: 9800 },
  gio_to: { src: "/audio/gio-to-intro.mp3", volume: 0.68, maxMs: 10300 },
  dai_le_30_4: { src: "/audio/dai-le-30-4-intro.mp3", volume: 0.68, maxMs: 8400 },
  quoc_khanh: { src: "/audio/quoc-khanh-intro.mp3", volume: 0.68, maxMs: 10300 },
};

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuf && cachedNoiseBuf.sampleRate === ctx.sampleRate) return cachedNoiseBuf;
  const len = Math.floor(ctx.sampleRate * 1.2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  cachedNoiseBuf = buf;
  return buf;
}

/** Tạo bus âm thanh chuẩn lễ hội: compressor chống vỡ tiếng + echo không gian nhẹ giúp âm dày, ấm, tươi vui. */
function createMasterBus(ctx: AudioContext): { dry: AudioNode; wet: AudioNode } {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-16, ctx.currentTime);
  comp.knee.setValueAtTime(18, ctx.currentTime);
  comp.ratio.setValueAtTime(3.5, ctx.currentTime);
  comp.attack.setValueAtTime(0.004, ctx.currentTime);
  comp.release.setValueAtTime(0.16, ctx.currentTime);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.85, ctx.currentTime);
  comp.connect(master);
  master.connect(ctx.destination);

  // Vang nhẹ phòng hội trường (slapback delay 160ms)
  const delay = ctx.createDelay(0.5);
  delay.delayTime.setValueAtTime(0.16, ctx.currentTime);
  const fb = ctx.createGain();
  fb.gain.setValueAtTime(0.24, ctx.currentTime);
  const wetLp = ctx.createBiquadFilter();
  wetLp.type = "lowpass";
  wetLp.frequency.setValueAtTime(2400, ctx.currentTime);
  const wetGain = ctx.createGain();
  wetGain.gain.setValueAtTime(0.32, ctx.currentTime);

  delay.connect(wetLp);
  wetLp.connect(fb);
  fb.connect(delay);
  wetLp.connect(wetGain);
  wetGain.connect(comp);

  const wetInput = ctx.createGain();
  wetInput.gain.setValueAtTime(1, ctx.currentTime);
  wetInput.connect(comp);
  wetInput.connect(delay);

  return { dry: comp, wet: wetInput };
}

function playBell(ctx: AudioContext, dest: AudioNode, freq: number, at: number, dur: number, vol = 0.16) {
  const osc = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "triangle";
  overtone.type = "sine";
  osc.frequency.setValueAtTime(freq, at);
  overtone.frequency.setValueAtTime(freq * 2, at);

  const ovG = ctx.createGain();
  ovG.gain.setValueAtTime(0.28, at);

  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);

  osc.connect(g);
  overtone.connect(ovG);
  ovG.connect(g);
  g.connect(dest);
  osc.start(at);
  overtone.start(at);
  osc.stop(at + dur + 0.04);
  overtone.stop(at + dur + 0.04);
}

function playChordStab(ctx: AudioContext, dest: AudioNode, freqs: number[], at: number, dur: number, vol = 0.075) {
  for (const f of freqs) {
    playBell(ctx, dest, f, at, dur, vol);
  }
}

function playBass(ctx: AudioContext, dest: AudioNode, freq: number, at: number, dur: number, vol = 0.2) {
  const osc = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, at);
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(420, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.016);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(lp);
  lp.connect(g);
  g.connect(dest);
  osc.start(at);
  osc.stop(at + dur + 0.04);
}

function playKick(ctx: AudioContext, dest: AudioNode, at: number, vol = 0.34, pitch = 135) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(pitch, at);
  osc.frequency.exponentialRampToValueAtTime(44, at + 0.14);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
  osc.connect(g);
  g.connect(dest);
  osc.start(at);
  osc.stop(at + 0.22);
}

function playSnare(ctx: AudioContext, dest: AudioNode, at: number, vol = 0.16) {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = "bandpass";
  hp.frequency.setValueAtTime(1900, at);
  hp.Q.setValueAtTime(0.9, at);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
  src.connect(hp);
  hp.connect(g);
  g.connect(dest);
  src.start(at, Math.random() * 0.4, 0.13);
}

function playShaker(ctx: AudioContext, dest: AudioNode, at: number, vol = 0.075) {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(5200, at);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.055);
  src.connect(hp);
  hp.connect(g);
  g.connect(dest);
  src.start(at, Math.random() * 0.5, 0.07);
}

function playCymbal(ctx: AudioContext, dest: AudioNode, at: number, dur = 1.15, vol = 0.18) {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(3600, at);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(hp);
  hp.connect(g);
  g.connect(dest);
  src.start(at, 0, Math.min(1.15, dur));
}

function playSparkleRun(ctx: AudioContext, dest: AudioNode, startAt: number, freqs: number[], step = 0.055, vol = 0.095) {
  freqs.forEach((f, idx) => {
    playBell(ctx, dest, f, startAt + idx * step, 0.55, vol);
  });
}

/**
 * Phát âm thanh chào mừng rộn ràng, phấn khởi tương ứng từng ngày lễ.
 * - Noel, Tết Dương lịch/Nguyên Đán, Trung thu, Valentine, Giỗ Tổ, Đại lễ 30/4, Quốc khánh: phát file MP3 riêng.
 * - Các lễ khác: bản phối đa nhạc cụ (giai điệu + bass + hợp âm + bộ gõ/trống hội) bằng Web Audio API.
 */
export async function playHolidayAudio(
  theme: HolidayThemeId,
  options?: { onEnded?: () => void },
): Promise<"played" | "blocked" | "skipped"> {
  stopHolidayAudio();
  if (typeof window === "undefined" || theme === "default") return "skipped";

  const mp3 = MP3_TRACKS[theme];
  if (mp3) {
    try {
      const audio = new Audio(mp3.src);
      audio.volume = mp3.volume;
      audio.preload = "auto";
      activeAudioEl = audio;
      let endedFired = false;
      const finish = () => {
        if (endedFired || activeAudioEl !== audio) return;
        endedFired = true;
        stopHolidayAudio();
        options?.onEnded?.();
      };
      audio.addEventListener("ended", finish, { once: true });
      await audio.play();
      if (activeAudioEl !== audio) {
        audio.pause();
        return "skipped";
      }
      const timer = window.setTimeout(finish, mp3.maxMs);
      activeTimers.push(timer);
      return "played";
    } catch {
      stopHolidayAudio();
      return "blocked";
    }
  }

  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return "skipped";
  const ctx = new Ctor();
  activeCtx = ctx;

  try {
    if (ctx.state === "suspended") await ctx.resume();
  } catch {
    stopHolidayAudio();
    return "blocked";
  }
  if (ctx.state !== "running") {
    stopHolidayAudio();
    return "blocked";
  }

  const { dry, wet } = createMasterBus(ctx);
  const t0 = ctx.currentTime + 0.05;
  let cleanupMs = 6600;

  switch (theme) {
    case "phu_nu_8_3":
    case "phu_nu_20_10": {
      // Giai điệu lễ hội tươi vui rộn rã ~130 BPM (G major rạng rỡ)
      const b = 60 / 130;
      const chords: [number, number[]][] = [
        [196.0, [392.0, 493.88, 587.33]], // G
        [146.83, [369.99, 440.0, 587.33]], // D
        [164.81, [392.0, 493.88, 659.25]], // Em
        [130.81, [392.0, 523.25, 659.25]], // C
      ];
      chords.forEach(([bass, notes], bar) => {
        const bs = t0 + bar * 2 * b;
        playKick(ctx, dry, bs, 0.3);
        playSnare(ctx, dry, bs + b, 0.12);
        playShaker(ctx, dry, bs + b * 0.5, 0.08);
        playShaker(ctx, dry, bs + b * 1.0, 0.06);
        playShaker(ctx, dry, bs + b * 1.5, 0.08);
        playBass(ctx, dry, bass, bs, b * 0.85, 0.22);
        playBass(ctx, dry, bass * 1.25, bs + b, b * 0.7, 0.15);
        playChordStab(ctx, wet, notes, bs + b * 0.5, b * 0.4, 0.065);
        playChordStab(ctx, wet, notes, bs + b * 1.5, b * 0.4, 0.065);
      });
      const mel: [number, number, number][] = [
        [783.99, 0, 0.5], [880.0, 0.5, 0.5], [987.77, 1.0, 0.5], [1174.66, 1.5, 0.5],
        [1046.5, 2.0, 0.5], [987.77, 2.5, 0.5], [880.0, 3.0, 0.8],
        [987.77, 4.0, 0.5], [1046.5, 4.5, 0.5], [1174.66, 5.0, 0.5], [1318.5, 5.5, 0.5],
        [1174.66, 6.0, 0.5], [987.77, 6.5, 0.5], [1174.66, 7.0, 0.8],
      ];
      mel.forEach(([f, beat, dur]) => playBell(ctx, wet, f, t0 + beat * b, dur * b * 1.2, 0.145));
      const endAt = t0 + 8 * b;
      playKick(ctx, dry, endAt, 0.34);
      playCymbal(ctx, wet, endAt, 1.15, 0.15);
      playSparkleRun(ctx, wet, endAt + 0.04, [783.99, 987.77, 1174.66, 1567.98, 1975.53], 0.05, 0.085);
      playChordStab(ctx, wet, [392.0, 493.88, 587.33, 783.99], endAt, 1.4, 0.08);
      cleanupMs = 6000;
      break;
    }
    case "nha_giao": {
      // Tri ân 20/11 sôi nổi ấm áp: dàn chuông piano rạng rỡ + nhịp hành khúc nhẹ phấn khởi
      const b = 60 / 126;
      const chords: [number, number[]][] = [
        [196.0, [392.0, 493.88, 587.33]], // G
        [146.83, [369.99, 440.0, 587.33]], // D
        [164.81, [392.0, 493.88, 659.25]], // Em
        [130.81, [392.0, 523.25, 659.25]], // C
      ];
      chords.forEach(([bass, notes], bar) => {
        const bs = t0 + bar * 2 * b;
        playKick(ctx, dry, bs, 0.3);
        playKick(ctx, dry, bs + b * 1.5, 0.2);
        playSnare(ctx, dry, bs + b, 0.11);
        playShaker(ctx, dry, bs + b * 0.5, 0.075);
        playShaker(ctx, dry, bs + b * 1.5, 0.075);
        playBass(ctx, dry, bass, bs, b * 1.3, 0.22);
        playChordStab(ctx, wet, notes, bs, b * 0.85, 0.075);
        playChordStab(ctx, wet, notes, bs + b, b * 0.6, 0.06);
      });
      const mel: [number, number, number][] = [
        [587.33, 0, 0.5], [783.99, 0.5, 0.5], [987.77, 1.0, 1.0],
        [880.0, 2.0, 0.5], [987.77, 2.5, 0.5], [1174.66, 3.0, 1.0],
        [987.77, 4.0, 0.5], [880.0, 4.5, 0.5], [783.99, 5.0, 0.5], [880.0, 5.5, 0.5],
        [1046.5, 6.0, 0.5], [1174.66, 6.5, 0.5], [1567.98, 7.0, 1.2],
      ];
      mel.forEach(([f, beat, dur]) => playBell(ctx, wet, f, t0 + beat * b, dur * b * 1.2, 0.145));
      const endAt = t0 + 8 * b;
      playKick(ctx, dry, endAt, 0.35);
      playCymbal(ctx, wet, endAt, 1.15, 0.16);
      playChordStab(ctx, wet, [392.0, 493.88, 587.33, 783.99, 1174.66], endAt, 1.5, 0.08);
      playSparkleRun(ctx, wet, endAt + 0.05, [783.99, 987.77, 1174.66, 1567.98], 0.055, 0.085);
      cleanupMs = 6200;
      break;
    }
    default:
      stopHolidayAudio();
      return "skipped";
  }

  const timer = window.setTimeout(() => {
    if (activeCtx === ctx) {
      stopHolidayAudio();
      options?.onEnded?.();
    }
  }, cleanupMs);
  activeTimers.push(timer);
  return "played";
}
