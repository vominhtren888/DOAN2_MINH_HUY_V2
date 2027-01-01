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

function playBrass(ctx: AudioContext, dest: AudioNode, freq: number, at: number, dur: number, vol = 0.14) {
  const o1 = ctx.createOscillator();
  const o2 = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const g = ctx.createGain();

  o1.type = "sawtooth";
  o2.type = "sawtooth";
  o1.frequency.setValueAtTime(freq, at);
  o2.frequency.setValueAtTime(freq * 1.004, at); // Detune nhẹ tạo độ dày dàn kèn đồng

  lp.type = "lowpass";
  lp.frequency.setValueAtTime(650, at);
  lp.frequency.exponentialRampToValueAtTime(2400, at + 0.06);
  lp.frequency.exponentialRampToValueAtTime(1100, at + dur);

  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.03);
  g.gain.setValueAtTime(vol * 0.82, at + Math.max(0.05, dur * 0.72));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);

  o1.connect(lp);
  o2.connect(lp);
  lp.connect(g);
  g.connect(dest);
  o1.start(at);
  o2.start(at);
  o1.stop(at + dur + 0.04);
  o2.stop(at + dur + 0.04);
}

function playChordStab(ctx: AudioContext, dest: AudioNode, freqs: number[], at: number, dur: number, vol = 0.075, brass = false) {
  for (const f of freqs) {
    if (brass) playBrass(ctx, dest, f, at, dur, vol);
    else playBell(ctx, dest, f, at, dur, vol);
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

function playWoodClack(ctx: AudioContext, dest: AudioNode, at: number, freq = 1480, vol = 0.14) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "square";
  o.frequency.setValueAtTime(freq, at);
  o.frequency.exponentialRampToValueAtTime(freq * 0.55, at + 0.04);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(freq * 1.1, at);
  bp.Q.setValueAtTime(3.2, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.055);
  o.connect(bp);
  bp.connect(g);
  g.connect(dest);
  o.start(at);
  o.stop(at + 0.065);
}

function playBronzeDrum(ctx: AudioContext, dest: AudioNode, at: number, vol = 0.36) {
  const o1 = ctx.createOscillator();
  const o2 = ctx.createOscillator();
  const g = ctx.createGain();
  o1.type = "sine";
  o2.type = "triangle";
  o1.frequency.setValueAtTime(118, at);
  o1.frequency.exponentialRampToValueAtTime(76, at + 0.72);
  o2.frequency.setValueAtTime(236, at);
  o2.frequency.exponentialRampToValueAtTime(162, at + 0.5);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.95);
  o1.connect(g);
  o2.connect(g);
  g.connect(dest);
  o1.start(at);
  o2.start(at);
  o1.stop(at + 1.0);
  o2.stop(at + 1.0);
}

function playGong(ctx: AudioContext, dest: AudioNode, at: number, baseFreq = 196, vol = 0.14) {
  [1, 1.41, 2.02, 2.74].forEach((mult, idx) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = idx === 0 ? "sine" : "triangle";
    o.frequency.setValueAtTime(baseFreq * mult, at);
    const amp = vol / (idx + 1);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(amp, at + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 2.1);
    o.connect(g);
    g.connect(dest);
    o.start(at);
    o.stop(at + 2.15);
  });
}

function playSparkleRun(ctx: AudioContext, dest: AudioNode, startAt: number, freqs: number[], step = 0.055, vol = 0.095) {
  freqs.forEach((f, idx) => {
    playBell(ctx, dest, f, startAt + idx * step, 0.55, vol);
  });
}

/**
 * Phát âm thanh chào mừng rộn ràng, phấn khởi tương ứng từng ngày lễ.
 * - Noel: phát file MP3 riêng (cắt giây 10–18).
 * - Tết Dương lịch & Tết Nguyên Đán: phát file MP3 thật đã ghép pháo hoa + tiếng dê kêu.
 * - Các lễ khác: bản phối đa nhạc cụ (giai điệu + bass + hợp âm + bộ gõ/trống hội) bằng Web Audio API.
 */
export async function playHolidayAudio(theme: HolidayThemeId): Promise<"played" | "blocked" | "skipped"> {
  stopHolidayAudio();
  if (typeof window === "undefined" || theme === "default") return "skipped";

  if (theme === "noel" || theme === "tet_nguyen_dan" || theme === "tet_duong_lich") {
    const src = theme === "noel" ? "/audio/noel-intro.mp3" : "/audio/newyear-2027-intro.mp3";
    const maxMs = theme === "noel" ? 8200 : 8800;
    try {
      const audio = new Audio(src);
      audio.volume = theme === "noel" ? 0.55 : 0.72;
      audio.preload = "auto";
      activeAudioEl = audio;
      await audio.play();
      const timer = window.setTimeout(() => {
        if (activeAudioEl === audio) stopHolidayAudio();
      }, maxMs);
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
    case "valentine": {
      // Nhạc pop chuông rộn ràng ngọt ngào ~124 BPM (C - G - Am - F -> G - C rực sáng)
      const b = 60 / 124;
      const chords: [number, number[]][] = [
        [130.81, [261.63, 329.63, 392.0, 493.88]], // Cmaj7
        [196.0, [293.66, 392.0, 493.88, 587.33]], // G
        [110.0, [261.63, 329.63, 392.0, 440.0]], // Am7
        [174.61, [261.63, 349.23, 440.0, 523.25]], // Fmaj7
      ];
      chords.forEach(([bass, notes], bar) => {
        const bs = t0 + bar * 2 * b;
        playBass(ctx, dry, bass, bs, b * 0.9, 0.22);
        playBass(ctx, dry, bass * 1.5, bs + b, b * 0.7, 0.14);
        playChordStab(ctx, wet, notes, bs, b * 0.65, 0.06);
        playChordStab(ctx, wet, notes, bs + b * 0.75, b * 0.45, 0.048);
        playKick(ctx, dry, bs, 0.28, 128);
        playSnare(ctx, dry, bs + b, 0.1);
        playShaker(ctx, dry, bs + b * 0.5, 0.065);
        playShaker(ctx, dry, bs + b * 1.5, 0.065);
      });
      const lead: [number, number, number][] = [
        [659.25, 0, 0.5], [783.99, 0.5, 0.5], [880.0, 1.0, 0.5], [1046.5, 1.5, 0.5],
        [987.77, 2.0, 0.5], [783.99, 2.5, 0.5], [880.0, 3.0, 1.0],
        [659.25, 4.0, 0.5], [783.99, 4.5, 0.5], [1046.5, 5.0, 0.5], [987.77, 5.5, 0.5],
        [880.0, 6.0, 0.5], [783.99, 6.5, 0.5], [1046.5, 7.0, 1.0],
      ];
      lead.forEach(([f, beat, dur]) => playBell(ctx, wet, f, t0 + beat * b, dur * b * 1.15, 0.14));
      const endAt = t0 + 8 * b;
      playKick(ctx, dry, endAt, 0.34);
      playCymbal(ctx, wet, endAt, 1.1, 0.14);
      playChordStab(ctx, wet, [523.25, 659.25, 783.99, 1046.5], endAt, 1.4, 0.085);
      playSparkleRun(ctx, wet, endAt + 0.08, [783.99, 987.77, 1046.5, 1318.5, 1567.98], 0.055, 0.08);
      cleanupMs = 6200;
      break;
    }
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
    case "gio_to": {
      // Hào khí lễ hội Đền Hùng: trống đồng dồn dập + chiêng vang + kèn ngũ cung hào sảng
      const b = 60 / 114;
      playBronzeDrum(ctx, dry, t0, 0.42);
      playGong(ctx, wet, t0, 146.83, 0.15);
      playBronzeDrum(ctx, dry, t0 + b * 1.5, 0.3);
      playBronzeDrum(ctx, dry, t0 + b * 2, 0.4);
      playWoodClack(ctx, dry, t0 + b * 0.5, 980, 0.11);
      playWoodClack(ctx, dry, t0 + b * 1.0, 1120, 0.11);
      playWoodClack(ctx, dry, t0 + b * 2.5, 980, 0.11);
      playWoodClack(ctx, dry, t0 + b * 3.0, 1240, 0.13);

      // Dồn trống vào cao trào
      [3.5, 4.0, 4.5, 5.0, 5.25, 5.5, 5.75].forEach((beat, i) => {
        playBronzeDrum(ctx, dry, t0 + beat * b, 0.25 + i * 0.028);
      });
      playGong(ctx, wet, t0 + 6 * b, 196.0, 0.18);
      playCymbal(ctx, wet, t0 + 6 * b, 1.2, 0.16);
      playBronzeDrum(ctx, dry, t0 + 6 * b, 0.46);

      // Kèn ngũ cung hào sảng (D - E - G - A - B - D)
      const horn: [number, number, number][] = [
        [293.66, 0.0, 1.0], [440.0, 1.0, 0.9], [392.0, 2.0, 0.8], [440.0, 3.0, 0.8],
        [523.25, 4.0, 0.6], [587.33, 4.6, 0.6], [659.25, 5.2, 0.7], [587.33, 6.0, 2.2],
      ];
      horn.forEach(([f, beat, dur]) => playBrass(ctx, wet, f, t0 + beat * b, dur * b, 0.11));
      playChordStab(ctx, wet, [293.66, 440.0, 587.33], t0 + 6 * b, 1.5, 0.095, true);
      cleanupMs = 6400;
      break;
    }
    case "dai_le_30_4":
    case "quoc_khanh": {
      // Nhạc hiệu diễu hành sôi nổi: trống hành quân snare roll + dàn kèn đồng rực rỡ
      const b = 60 / 132;
      // Snare roll mở màn
      for (let i = 0; i < 6; i++) {
        playSnare(ctx, dry, t0 + i * 0.065, 0.09 + i * 0.02);
      }
      const start = t0 + 0.42;
      [0, 1, 2, 3, 4, 5, 6, 7].forEach((beat) => {
        playKick(ctx, dry, start + beat * b, beat % 2 === 0 ? 0.36 : 0.24, 130);
        playSnare(ctx, dry, start + beat * b + b * 0.5, 0.13);
        playShaker(ctx, dry, start + beat * b + b * 0.25, 0.06);
        playShaker(ctx, dry, start + beat * b + b * 0.75, 0.06);
      });
      const fanfare: [number, number, number][] = [
        [392.0, 0.0, 0.45], [523.25, 0.5, 0.45], [523.25, 1.0, 0.45], [659.25, 1.5, 0.9],
        [523.25, 2.5, 0.45], [659.25, 3.0, 0.45], [783.99, 3.5, 0.95],
        [659.25, 4.5, 0.45], [783.99, 5.0, 0.45], [880.0, 5.5, 0.5], [987.77, 6.0, 0.5],
        [1046.5, 6.5, 1.9],
      ];
      fanfare.forEach(([f, beat, dur]) => playBrass(ctx, wet, f, start + beat * b, dur * b, 0.125));
      playBass(ctx, dry, 130.81, start, b * 1.9, 0.24);
      playBass(ctx, dry, 196.0, start + 2 * b, b * 1.9, 0.22);
      playBass(ctx, dry, 174.61, start + 4 * b, b * 1.9, 0.22);
      playBass(ctx, dry, 130.81, start + 6.5 * b, b * 2.2, 0.28);
      const climax = start + 6.5 * b;
      playCymbal(ctx, wet, climax, 1.2, 0.2);
      playChordStab(ctx, wet, [261.63, 392.0, 523.25, 659.25, 783.99], climax, 1.45, 0.075, true);
      cleanupMs = 6200;
      break;
    }
    case "trung_thu": {
      // Rộn ràng rước đèn Trung thu: trống lân "tùng-cắc-tùng-cắc" + chũm chọe + đàn tranh ngũ cung
      const b = 60 / 138;
      // Tiết tấu trống lân 8 phách cực phấn khởi
      [0, 0.75, 1.5, 2.0, 3.0, 4.0, 4.75, 5.5, 6.0, 6.5, 7.0, 7.5].forEach((beat, idx) => {
        playBronzeDrum(ctx, dry, t0 + beat * b, idx >= 9 ? 0.36 : 0.28);
      });
      [0.5, 1.0, 2.5, 3.5, 4.5, 5.0, 6.25, 7.25].forEach((beat) => {
        playWoodClack(ctx, dry, t0 + beat * b, 1520 + (beat % 2) * 260, 0.14);
      });
      [0, 2, 4, 6, 8].forEach((beat) => playCymbal(ctx, wet, t0 + beat * b, beat === 8 ? 1.1 : 0.28, beat === 8 ? 0.18 : 0.09));

      const mel: [number, number, number][] = [
        [523.25, 0, 0.5], [659.25, 0.5, 0.5], [783.99, 1.0, 0.5], [880.0, 1.5, 0.5],
        [1046.5, 2.0, 0.7], [880.0, 2.75, 0.5], [783.99, 3.25, 0.6],
        [659.25, 4.0, 0.5], [783.99, 4.5, 0.5], [880.0, 5.0, 0.5], [1046.5, 5.5, 0.5],
        [1318.5, 6.0, 0.6], [1046.5, 6.6, 0.6], [1046.5, 7.2, 0.6], [1046.5, 8.0, 1.2],
      ];
      mel.forEach(([f, beat, dur]) => playBell(ctx, wet, f, t0 + beat * b, dur * b * 1.15, 0.155));
      playSparkleRun(ctx, wet, t0 + 8 * b, [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98], 0.05, 0.09);
      cleanupMs = 6200;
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
    if (activeCtx === ctx) stopHolidayAudio();
  }, cleanupMs);
  activeTimers.push(timer);
  return "played";
}
