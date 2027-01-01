"use client";

import type { HolidayThemeId } from "./holiday-theme";

let activeAudioEl: HTMLAudioElement | null = null;
let activeCtx: AudioContext | null = null;
let activeTimers: number[] = [];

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
    void ctx.close().catch(() => {});
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  const ctx = new Ctor();
  activeCtx = ctx;
  return ctx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startSec: number,
  durSec: number,
  gainPeak: number,
  type: OscillatorType = "triangle",
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startSec);

  gain.gain.setValueAtTime(0.0001, startSec);
  gain.gain.exponentialRampToValueAtTime(gainPeak, startSec + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, startSec + durSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startSec);
  osc.stop(startSec + durSec + 0.04);
}

function playFireworkPop(ctx: AudioContext, startSec: number, intensity = 1) {
  // Tiếng bắn vút nhẹ trước khi bung
  const whistle = ctx.createOscillator();
  const wGain = ctx.createGain();
  whistle.type = "sine";
  whistle.frequency.setValueAtTime(420, Math.max(ctx.currentTime, startSec - 0.22));
  whistle.frequency.exponentialRampToValueAtTime(1180, startSec - 0.02);
  wGain.gain.setValueAtTime(0.0001, Math.max(ctx.currentTime, startSec - 0.22));
  wGain.gain.linearRampToValueAtTime(0.022 * intensity, startSec - 0.12);
  wGain.gain.exponentialRampToValueAtTime(0.0001, startSec);
  whistle.connect(wGain);
  wGain.connect(ctx.destination);
  whistle.start(Math.max(ctx.currentTime, startSec - 0.22));
  whistle.stop(startSec + 0.01);

  // Tiếng nổ trầm "bụp"
  const thump = ctx.createOscillator();
  const tGain = ctx.createGain();
  thump.type = "sine";
  thump.frequency.setValueAtTime(145 + Math.random() * 35, startSec);
  thump.frequency.exponentialRampToValueAtTime(38, startSec + 0.22);
  tGain.gain.setValueAtTime(0.001, startSec);
  tGain.gain.exponentialRampToValueAtTime(0.32 * intensity, startSec + 0.012);
  tGain.gain.exponentialRampToValueAtTime(0.0001, startSec + 0.28);
  thump.connect(tGain);
  tGain.connect(ctx.destination);
  thump.start(startSec);
  thump.stop(startSec + 0.3);

  // Nhiễu bung tia pháo hoa
  const dur = 0.55;
  const bufSize = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    const env = Math.pow(1 - i / bufSize, 1.9);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(920 + Math.random() * 680, startSec);
  filter.Q.setValueAtTime(0.9, startSec);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.001, startSec);
  nGain.gain.linearRampToValueAtTime(0.24 * intensity, startSec + 0.015);
  nGain.gain.exponentialRampToValueAtTime(0.0001, startSec + dur);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(startSec);
  noise.stop(startSec + dur + 0.02);

  // Tia nổ lách tách phụ
  for (let k = 0; k < 3; k++) {
    const cStart = startSec + 0.12 + k * 0.09 + Math.random() * 0.05;
    playTone(ctx, 1800 + Math.random() * 1400, cStart, 0.04, 0.03 * intensity, "square");
  }
}

function playMelodySequence(ctx: AudioContext, notes: [number, number, number, number, OscillatorType?][]) {
  const t0 = ctx.currentTime + 0.04;
  for (const [freq, offset, dur, gain, type] of notes) {
    playTone(ctx, freq, t0 + offset, dur, gain, type ?? "triangle");
  }
}

function playBronzeDrum(ctx: AudioContext, startSec: number) {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g = ctx.createGain();
  osc1.type = "sine";
  osc2.type = "triangle";
  osc1.frequency.setValueAtTime(112, startSec);
  osc1.frequency.exponentialRampToValueAtTime(84, startSec + 0.9);
  osc2.frequency.setValueAtTime(224, startSec);
  osc2.frequency.exponentialRampToValueAtTime(165, startSec + 0.6);

  g.gain.setValueAtTime(0.0001, startSec);
  g.gain.exponentialRampToValueAtTime(0.32, startSec + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, startSec + 1.25);

  osc1.connect(g);
  osc2.connect(g);
  g.connect(ctx.destination);
  osc1.start(startSec);
  osc2.start(startSec);
  osc1.stop(startSec + 1.3);
  osc2.stop(startSec + 1.3);
}

/**
 * Phát âm thanh chào mừng tương ứng ngày lễ.
 * Trả về "played" nếu phát thành công, "blocked" nếu trình duyệt chặn autoplay, "skipped" nếu không hỗ trợ.
 */
export async function playHolidayAudio(theme: HolidayThemeId): Promise<"played" | "blocked" | "skipped"> {
  stopHolidayAudio();
  if (typeof window === "undefined" || theme === "default") return "skipped";

  // Noel: phát đúng đoạn nhạc người dùng cung cấp (đã cắt 10s–18s)
  if (theme === "noel") {
    try {
      const audio = new Audio("/audio/noel-intro.mp3");
      audio.volume = 0.55;
      audio.preload = "auto";
      activeAudioEl = audio;
      await audio.play();
      const timer = window.setTimeout(() => {
        if (activeAudioEl === audio) stopHolidayAudio();
      }, 8200);
      activeTimers.push(timer);
      return "played";
    } catch {
      stopHolidayAudio();
      return "blocked";
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return "skipped";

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

  const t0 = ctx.currentTime + 0.05;
  let cleanupMs = 5500;

  switch (theme) {
    case "tet_nguyen_dan": {
      // Chuỗi pháo hoa nổ "bụp bụp bụp" + chuông xuân rộn ràng
      [0.35, 1.15, 2.0, 2.95, 4.05, 5.15, 6.2].forEach((offset, idx) => {
        playFireworkPop(ctx, t0 + offset, idx === 6 ? 1.15 : 0.85 + (idx % 2) * 0.15);
      });
      playMelodySequence(ctx, [
        [523.25, 0.05, 0.45, 0.08, "sine"],
        [659.25, 0.28, 0.45, 0.08, "sine"],
        [783.99, 0.52, 0.55, 0.09, "sine"],
        [1046.5, 0.78, 0.9, 0.09, "sine"],
      ]);
      cleanupMs = 7800;
      break;
    }
    case "tet_duong_lich": {
      // Chuông đếm ngược + 4 chùm pháo hoa năm mới
      playMelodySequence(ctx, [
        [587.33, 0.0, 0.35, 0.1, "sine"],
        [659.25, 0.22, 0.35, 0.1, "sine"],
        [783.99, 0.44, 0.4, 0.11, "sine"],
        [1046.5, 0.68, 0.95, 0.12, "sine"],
      ]);
      [1.05, 2.2, 3.35, 4.6].forEach((offset, idx) => {
        playFireworkPop(ctx, t0 + offset, idx === 3 ? 1.05 : 0.8);
      });
      cleanupMs = 6200;
      break;
    }
    case "valentine": {
      // Hộp nhạc lãng mạn (Fmaj7 -> Dm7 -> Bbmaj7 -> C7)
      playMelodySequence(ctx, [
        [349.23, 0.0, 0.8, 0.09, "sine"],
        [440.0, 0.28, 0.7, 0.09, "sine"],
        [523.25, 0.56, 0.8, 0.1, "sine"],
        [659.25, 0.84, 1.1, 0.1, "sine"],
        [587.33, 1.45, 0.8, 0.09, "sine"],
        [523.25, 1.85, 0.8, 0.09, "sine"],
        [466.16, 2.25, 0.85, 0.1, "sine"],
        [523.25, 2.65, 1.25, 0.11, "sine"],
        [659.25, 3.2, 1.4, 0.08, "sine"],
        [783.99, 3.55, 1.5, 0.08, "sine"],
      ]);
      cleanupMs = 5400;
      break;
    }
    case "phu_nu_8_3":
    case "phu_nu_20_10": {
      // Giai điệu chuông hoa nhẹ nhàng ngũ cung sáng
      playMelodySequence(ctx, [
        [523.25, 0.0, 0.6, 0.09, "sine"],
        [659.25, 0.3, 0.6, 0.09, "sine"],
        [783.99, 0.6, 0.7, 0.1, "sine"],
        [987.77, 0.95, 0.9, 0.09, "sine"],
        [880.0, 1.45, 0.6, 0.08, "sine"],
        [783.99, 1.8, 0.65, 0.08, "sine"],
        [659.25, 2.2, 0.75, 0.09, "sine"],
        [1046.5, 2.7, 1.3, 0.09, "sine"],
      ]);
      cleanupMs = 4500;
      break;
    }
    case "gio_to": {
      // 3 hồi trống đồng trang nghiêm
      playBronzeDrum(ctx, t0);
      playBronzeDrum(ctx, t0 + 1.15);
      playBronzeDrum(ctx, t0 + 2.35);
      playTone(ctx, 293.66, t0 + 2.45, 1.8, 0.06, "triangle");
      cleanupMs = 4600;
      break;
    }
    case "dai_le_30_4":
    case "quoc_khanh": {
      // Nhạc hiệu kèn đồng ngắn trang trọng
      playMelodySequence(ctx, [
        [392.0, 0.0, 0.25, 0.11, "sawtooth"],
        [523.25, 0.24, 0.28, 0.11, "triangle"],
        [523.25, 0.54, 0.28, 0.11, "triangle"],
        [659.25, 0.84, 0.45, 0.12, "triangle"],
        [783.99, 1.32, 0.4, 0.11, "triangle"],
        [1046.5, 1.75, 1.25, 0.12, "triangle"],
        [523.25, 1.75, 1.2, 0.07, "sine"],
      ]);
      cleanupMs = 3600;
      break;
    }
    case "trung_thu": {
      // Giai điệu ngũ cung rằm tháng Tám (đàn tranh/chuông)
      playMelodySequence(ctx, [
        [523.25, 0.0, 0.5, 0.1, "triangle"],
        [587.33, 0.35, 0.5, 0.1, "triangle"],
        [659.25, 0.7, 0.6, 0.11, "triangle"],
        [783.99, 1.1, 0.75, 0.11, "triangle"],
        [880.0, 1.6, 0.65, 0.1, "triangle"],
        [783.99, 2.0, 0.6, 0.1, "triangle"],
        [659.25, 2.4, 0.65, 0.1, "triangle"],
        [523.25, 2.85, 1.1, 0.11, "sine"],
      ]);
      cleanupMs = 4500;
      break;
    }
    case "nha_giao": {
      // Hợp âm tri ân ấm áp (G -> D -> Em -> C -> G)
      playMelodySequence(ctx, [
        [392.0, 0.0, 0.9, 0.09, "sine"],
        [493.88, 0.25, 0.8, 0.09, "sine"],
        [587.33, 0.5, 0.85, 0.1, "sine"],
        [659.25, 1.1, 0.9, 0.09, "sine"],
        [587.33, 1.6, 0.8, 0.09, "sine"],
        [493.88, 2.05, 0.9, 0.09, "sine"],
        [523.25, 2.5, 0.85, 0.1, "sine"],
        [783.99, 2.95, 1.4, 0.11, "sine"],
      ]);
      cleanupMs = 4800;
      break;
    }
    default:
      stopHolidayAudio();
      return "skipped";
  }

  const timer = window.setTimeout(() => {
    if (activeCtx === ctx) stopHolidayAudio();
  }, cleanupMs);
  activeTimers.push(timer);
  return "played";
}
