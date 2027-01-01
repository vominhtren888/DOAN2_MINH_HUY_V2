"use client";

import type { HolidayThemeId } from "./holiday-theme";

let activeAudioEl: HTMLAudioElement | null = null;
let activeCtx: AudioContext | null = null;
let activeTimers: number[] = [];
let sharedNoiseBuffer: AudioBuffer | null = null;
let activeEngine: FireworkAudioEngine | null = null;

function clearTimers() {
  for (const id of activeTimers) window.clearTimeout(id);
  activeTimers = [];
}

/** Dừng ngay mọi âm thanh lễ hội đang phát (tránh chồng tiếng khi xem lại hoặc đổi theme). */
export function stopHolidayAudio() {
  clearTimers();
  if (activeEngine) {
    activeEngine.dispose();
    activeEngine = null;
  }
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
    sharedNoiseBuffer = null;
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
  sharedNoiseBuffer = null;
  return ctx;
}

/** Tạo noise buffer dạng pink/brown ấm để mô phỏng tiếng nổ trầm thực tế thay vì white noise chát. */
function getWarmNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) return sharedNoiseBuffer;
  const len = Math.floor(ctx.sampleRate * 2.2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    // Bộ lọc brown-pink nhẹ tạo dải trầm dày như pháo bông thật ngoài trời
    lastOut = (lastOut + 0.09 * white) / 1.09;
    data[i] = Math.max(-1, Math.min(1, lastOut * 2.8 + white * 0.35));
  }
  sharedNoiseBuffer = buf;
  return buf;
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

function scheduleRealBoom(
  ctx: AudioContext,
  dest: AudioNode,
  startSec: number,
  intensity = 1,
  pan = 0,
  isBig = false,
) {
  const noiseBuf = getWarmNoiseBuffer(ctx);
  const panner = typeof ctx.createStereoPanner === "function" ? ctx.createStereoPanner() : null;
  if (panner) {
    panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), startSec);
    panner.connect(dest);
  }
  const out = panner ?? dest;

  // 1) Sub-bass "BỤP" dày lực (đánh xuống ngực như pháo hoa tầm cao thật)
  const sub = ctx.createOscillator();
  const subGain = ctx.createGain();
  sub.type = "sine";
  const baseHz = isBig ? 128 : 152 + Math.random() * 28;
  sub.frequency.setValueAtTime(baseHz, startSec);
  sub.frequency.exponentialRampToValueAtTime(isBig ? 24 : 32, startSec + (isBig ? 0.36 : 0.26));
  subGain.gain.setValueAtTime(0.0001, startSec);
  subGain.gain.exponentialRampToValueAtTime((isBig ? 0.62 : 0.44) * intensity, startSec + 0.009);
  subGain.gain.exponentialRampToValueAtTime(0.0001, startSec + (isBig ? 0.45 : 0.32));
  sub.connect(subGain);
  subGain.connect(out);
  sub.start(startSec);
  sub.stop(startSec + 0.5);

  // 2) Lớp "tách/bụp" áp suất không khí cực ngắn lúc vỏ pháo vỡ
  const snapSrc = ctx.createBufferSource();
  snapSrc.buffer = noiseBuf;
  const snapFilter = ctx.createBiquadFilter();
  snapFilter.type = "bandpass";
  snapFilter.frequency.setValueAtTime(isBig ? 520 : 680 + Math.random() * 260, startSec);
  snapFilter.Q.setValueAtTime(0.65, startSec);
  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(0.0001, startSec);
  snapGain.gain.linearRampToValueAtTime((isBig ? 0.58 : 0.42) * intensity, startSec + 0.006);
  snapGain.gain.exponentialRampToValueAtTime(0.0001, startSec + (isBig ? 0.24 : 0.16));
  snapSrc.connect(snapFilter);
  snapFilter.connect(snapGain);
  snapGain.connect(out);
  snapSrc.start(startSec, Math.random() * 0.5, 0.28);

  // 3) Đuôi rền vang bầu trời (lowpass quét dần từ 620Hz xuống 95Hz)
  const rumbleDur = isBig ? 1.55 : 1.05;
  const rumble = ctx.createBufferSource();
  rumble.buffer = noiseBuf;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(isBig ? 640 : 560, startSec);
  lp.frequency.exponentialRampToValueAtTime(92, startSec + rumbleDur);
  const rGain = ctx.createGain();
  rGain.gain.setValueAtTime(0.0001, startSec);
  rGain.gain.linearRampToValueAtTime((isBig ? 0.5 : 0.34) * intensity, startSec + 0.025);
  rGain.gain.exponentialRampToValueAtTime(0.0001, startSec + rumbleDur);
  rumble.connect(lp);
  lp.connect(rGain);
  rGain.connect(out);
  rumble.start(startSec, Math.random() * 0.3, rumbleDur + 0.05);

  // 4) Vọng âm dội xa (slapback echo ~180ms sau)
  const echo = ctx.createBufferSource();
  echo.buffer = noiseBuf;
  const eLp = ctx.createBiquadFilter();
  eLp.type = "lowpass";
  eLp.frequency.setValueAtTime(280, startSec + 0.19);
  const eGain = ctx.createGain();
  eGain.gain.setValueAtTime(0.0001, startSec + 0.19);
  eGain.gain.linearRampToValueAtTime(0.14 * intensity, startSec + 0.22);
  eGain.gain.exponentialRampToValueAtTime(0.0001, startSec + 0.95);
  echo.connect(eLp);
  eLp.connect(eGain);
  eGain.connect(out);
  echo.start(startSec + 0.19, Math.random() * 0.6, 0.8);

  // 5) Đuôi nổ lách tách kim tuyến (8-12 hạt nhỏ tự nhiên bằng noise burst ngắn, không dùng sóng vuông chói)
  const crackleCount = isBig ? 14 : 8;
  for (let i = 0; i < crackleCount; i++) {
    const offset = 0.14 + Math.pow(Math.random(), 0.85) * (isBig ? 0.95 : 0.65);
    const cAt = startSec + offset;
    const cSrc = ctx.createBufferSource();
    cSrc.buffer = noiseBuf;
    const cBp = ctx.createBiquadFilter();
    cBp.type = "bandpass";
    cBp.frequency.setValueAtTime(1600 + Math.random() * 2400, cAt);
    cBp.Q.setValueAtTime(1.8, cAt);
    const cGain = ctx.createGain();
    const peak = (0.08 + Math.random() * 0.1) * intensity * (1 - offset * 0.5);
    cGain.gain.setValueAtTime(0.0001, cAt);
    cGain.gain.linearRampToValueAtTime(Math.max(0.02, peak), cAt + 0.003);
    cGain.gain.exponentialRampToValueAtTime(0.0001, cAt + 0.045 + Math.random() * 0.03);
    cSrc.connect(cBp);
    cBp.connect(cGain);
    cGain.connect(out);
    cSrc.start(cAt, Math.random() * 1.4, 0.09);
  }
}

function scheduleLaunchWhoosh(ctx: AudioContext, dest: AudioNode, pan = 0) {
  const now = ctx.currentTime;
  const noiseBuf = getWarmNoiseBuffer(ctx);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(340, now);
  bp.frequency.exponentialRampToValueAtTime(1320, now + 0.42);
  bp.Q.setValueAtTime(3.2, now);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.045, now + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

  const panner = typeof ctx.createStereoPanner === "function" ? ctx.createStereoPanner() : null;
  if (panner) {
    panner.pan.setValueAtTime(Math.max(-0.8, Math.min(0.8, pan)), now);
    panner.connect(dest);
  }
  src.connect(bp);
  bp.connect(g);
  g.connect(panner ?? dest);
  src.start(now, Math.random() * 0.5, 0.46);
}

/** Mô phỏng tiếng dê kêu "be-e-e-e" đặc trưng (rung giọng nhanh ~25Hz + bộ lọc âm mũi formant). */
function scheduleGoatBleat(ctx: AudioContext, dest: AudioNode, startSec: number, pan = 0, duration = 0.9) {
  const panner = typeof ctx.createStereoPanner === "function" ? ctx.createStereoPanner() : null;
  if (panner) {
    panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), startSec);
    panner.connect(dest);
  }
  const out = panner ?? dest;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = "sawtooth";
  osc2.type = "sawtooth";

  // Đường cong cao độ đặc trưng khi dê kêu
  osc1.frequency.setValueAtTime(295, startSec);
  osc1.frequency.linearRampToValueAtTime(348, startSec + duration * 0.18);
  osc1.frequency.exponentialRampToValueAtTime(272, startSec + duration);
  osc2.frequency.setValueAtTime(299, startSec);
  osc2.frequency.linearRampToValueAtTime(353, startSec + duration * 0.18);
  osc2.frequency.exponentialRampToValueAtTime(276, startSec + duration);

  // Rung dây thanh quản nhanh (~24Hz) tạo âm "e-e-e" giống dê thật
  const pitchLfo = ctx.createOscillator();
  const pitchDepth = ctx.createGain();
  pitchLfo.frequency.setValueAtTime(24, startSec);
  pitchDepth.gain.setValueAtTime(16, startSec);
  pitchLfo.connect(pitchDepth);
  pitchDepth.connect(osc1.frequency);
  pitchDepth.connect(osc2.frequency);

  // Bộ lọc formant mũi (680Hz + 1480Hz)
  const f1 = ctx.createBiquadFilter();
  f1.type = "bandpass";
  f1.frequency.setValueAtTime(680, startSec);
  f1.Q.setValueAtTime(3.0, startSec);
  const f2 = ctx.createBiquadFilter();
  f2.type = "bandpass";
  f2.frequency.setValueAtTime(1480, startSec);
  f2.Q.setValueAtTime(4.2, startSec);

  const g1 = ctx.createGain();
  const g2 = ctx.createGain();
  g1.gain.setValueAtTime(0.55, startSec);
  g2.gain.setValueAtTime(0.45, startSec);

  // Biên độ rung nhanh theo từng nhịp cổ họng
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startSec);
  env.gain.linearRampToValueAtTime(0.32, startSec + 0.06);
  env.gain.setValueAtTime(0.28, startSec + duration * 0.72);
  env.gain.exponentialRampToValueAtTime(0.0001, startSec + duration);

  const ampLfo = ctx.createOscillator();
  const ampDepth = ctx.createGain();
  ampLfo.frequency.setValueAtTime(22, startSec);
  ampDepth.gain.setValueAtTime(0.11, startSec);
  ampLfo.connect(ampDepth);
  ampDepth.connect(env.gain);

  osc1.connect(f1);
  osc2.connect(f1);
  osc1.connect(f2);
  osc2.connect(f2);
  f1.connect(g1);
  f2.connect(g2);
  g1.connect(env);
  g2.connect(env);
  env.connect(out);

  const stopAt = startSec + duration + 0.04;
  [osc1, osc2, pitchLfo, ampLfo].forEach((o) => {
    o.start(startSec);
    o.stop(stopAt);
  });
}

export type FireworkAudioEngine = {
  launch: (pan?: number) => void;
  boom: (intensity?: number, pan?: number, isBig?: boolean) => void;
  goatBleat: (delaySec?: number, pan?: number, duration?: number) => void;
  ready: () => Promise<"played" | "blocked" | "skipped">;
  dispose: () => void;
};

/** Bộ phát tiếng pháo bông đồng bộ từng khung hình với Canvas (có compressor chống vỡ tiếng). */
export function createFireworkAudioEngine(): FireworkAudioEngine {
  stopHolidayAudio();
  const ctx = getAudioContext();
  if (!ctx) {
    return {
      launch: () => {},
      boom: () => {},
      goatBleat: () => {},
      ready: async () => "skipped",
      dispose: () => {},
    };
  }

  // Compressor giúp màn bắn loạt cuối (finale) nổ vang rền mà không bị rè loa
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-14, ctx.currentTime);
  comp.knee.setValueAtTime(16, ctx.currentTime);
  comp.ratio.setValueAtTime(4, ctx.currentTime);
  comp.attack.setValueAtTime(0.004, ctx.currentTime);
  comp.release.setValueAtTime(0.18, ctx.currentTime);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.92, ctx.currentTime);
  comp.connect(master);
  master.connect(ctx.destination);

  let disposed = false;

  const engine: FireworkAudioEngine = {
    launch(pan = 0) {
      if (disposed || ctx.state !== "running") return;
      scheduleLaunchWhoosh(ctx, comp, pan);
    },
    boom(intensity = 1, pan = 0, isBig = false) {
      if (disposed || ctx.state !== "running") return;
      scheduleRealBoom(ctx, comp, ctx.currentTime + 0.005, intensity, pan, isBig);
    },
    goatBleat(delaySec = 0, pan = 0, duration = 0.9) {
      if (disposed || ctx.state !== "running") return;
      scheduleGoatBleat(ctx, comp, ctx.currentTime + Math.max(0.01, delaySec), pan, duration);
    },
    async ready() {
      if (disposed) return "skipped";
      try {
        if (ctx.state === "suspended") await ctx.resume();
      } catch {
        return "blocked";
      }
      return ctx.state === "running" ? "played" : "blocked";
    },
    dispose() {
      disposed = true;
      if (activeEngine === engine) activeEngine = null;
      if (activeCtx === ctx) {
        activeCtx = null;
        sharedNoiseBuffer = null;
        void ctx.close().catch(() => {});
      }
    },
  };

  activeEngine = engine;
  return engine;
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
 * Phát âm thanh chào mừng tương ứng ngày lễ (dùng cho các lễ không chạy engine pháo bông riêng).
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

  // Hai dịp Năm mới được đồng bộ trực tiếp bởi FireworkAudioEngine; fallback nếu gọi độc lập
  if (theme === "tet_nguyen_dan" || theme === "tet_duong_lich") {
    const engine = createFireworkAudioEngine();
    const status = await engine.ready();
    if (status !== "played") {
      engine.dispose();
      return status;
    }
    const offsets =
      theme === "tet_nguyen_dan"
        ? [350, 950, 1650, 2350, 3100, 3900, 4700, 5600, 6200, 6800]
        : [300, 1000, 1800, 2700, 3600, 4600, 5400];
    offsets.forEach((ms, idx) => {
      const t = window.setTimeout(() => {
        engine.boom(idx >= offsets.length - 2 ? 1.15 : 0.9, (idx % 3 - 1) * 0.5, idx >= offsets.length - 2);
      }, ms);
      activeTimers.push(t);
    });
    const endTimer = window.setTimeout(() => engine.dispose(), 8400);
    activeTimers.push(endTimer);
    return "played";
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
    case "valentine": {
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
      playBronzeDrum(ctx, t0);
      playBronzeDrum(ctx, t0 + 1.15);
      playBronzeDrum(ctx, t0 + 2.35);
      playTone(ctx, 293.66, t0 + 2.45, 1.8, 0.06, "triangle");
      cleanupMs = 4600;
      break;
    }
    case "dai_le_30_4":
    case "quoc_khanh": {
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
