"use client";

import { useEffect, useRef } from "react";

type ShellKind = "chrysanthemum" | "peony" | "willow" | "strobe";

type Rocket = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  hueColors: string[];
  kind: ShellKind;
  isBig: boolean;
  trail: { x: number; y: number }[];
};

type Spark = {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
  drag: number;
  twinkle: boolean;
  willow: boolean;
};

type Flash = {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
};

const PALETTES: string[][] = [
  ["#ffe047", "#ff8c00", "#ff2e63"], // Vàng kim - cam - đỏ hồng
  ["#00f5ff", "#38bdf8", "#fde047"], // Xanh ngọc điện - vàng
  ["#ff3cac", "#a855f7", "#ffd60a"], // Hồng neon - tím - vàng
  ["#4ade80", "#facc15", "#ffffff"], // Xanh ngọc lục bảo - vàng - trắng
  ["#ff1e56", "#ffac41", "#f9f871"], // Đỏ rực - cam - chanh sáng
  ["#ffd166", "#fef08a", "#fff7ed"], // Vàng kim tuyến cổ điển
  ["#c084fc", "#22d3ee", "#fb7185"], // Tím - cyan - hồng đào
];

const SHELL_KINDS: ShellKind[] = ["chrysanthemum", "peony", "willow", "strobe"];

/**
 * Màn pháo bông Canvas 60fps rực rỡ, có đuôi tia rơi, nổ đa tầng và đồng bộ khung hình với âm thanh "bụp bụp".
 * Tự giải phóng hoàn toàn khi intro kết thúc.
 */
export function FireworksCanvas({
  durationMs,
  onLaunch,
  onBurst,
}: {
  durationMs: number;
  onLaunch?: (pan: number) => void;
  onBurst?: (intensity: number, pan: number, isBig: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacksRef = useRef({ onLaunch, onBurst });

  useEffect(() => {
    callbacksRef.current = { onLaunch, onBurst };
  }, [onLaunch, onBurst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const flashes: Flash[] = [];

    const spawnRocket = (xRatio?: number, isBig = false, forcedKind?: ShellKind) => {
      const startX = width * (xRatio ?? 0.1 + Math.random() * 0.8);
      const targetY = height * (isBig ? 0.14 + Math.random() * 0.16 : 0.11 + Math.random() * 0.28);
      const travel = Math.max(220, height * 0.62 - targetY);
      const speed = Math.sqrt(2 * 360 * travel);
      const pan = (startX / Math.max(1, width)) * 2 - 1;
      const hueColors = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      const kind = forcedKind ?? SHELL_KINDS[Math.floor(Math.random() * SHELL_KINDS.length)];

      rockets.push({
        x: startX,
        y: height * 0.64,
        vx: (Math.random() - 0.5) * 65,
        vy: -speed,
        targetY,
        hueColors,
        kind,
        isBig,
        trail: [],
      });
      callbacksRef.current.onLaunch?.(pan);
    };

    const explode = (r: Rocket) => {
      const pan = (r.x / Math.max(1, width)) * 2 - 1;
      const intensity = r.isBig ? 1.18 : 0.86 + Math.random() * 0.2;
      callbacksRef.current.onBurst?.(intensity, pan, r.isBig);

      flashes.push({
        x: r.x,
        y: r.y,
        radius: r.isBig ? 155 : 105,
        color: r.hueColors[0],
        life: 1,
      });

      const count = r.isBig ? 96 : 64;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const speedBase = r.isBig ? 255 : 185;
        let speed = speedBase * (0.45 + Math.random() * 0.65);
        let color = r.hueColors[i % r.hueColors.length];
        let gravity = 155;
        let drag = 0.972;
        let maxLife = 1.1 + Math.random() * 0.55;
        let size = r.isBig ? 3.2 : 2.5;
        let twinkle = false;
        let willow = false;

        if (r.kind === "peony") {
          // 2 vòng cầu sắc nét (vòng trong & vòng ngoài khác màu)
          if (i % 3 === 0) {
            speed = speedBase * (0.44 + Math.random() * 0.08);
            color = r.hueColors[1];
          } else {
            speed = speedBase * (0.9 + Math.random() * 0.16);
            color = r.hueColors[0];
          }
          twinkle = i % 5 === 0;
        } else if (r.kind === "willow") {
          // Liễu rủ vàng kéo sợi dài rực rỡ
          color = i % 4 === 0 ? "#fff7ed" : "#ffd60a";
          speed = speedBase * (0.55 + Math.random() * 0.55);
          gravity = 215;
          drag = 0.962;
          maxLife = 1.65 + Math.random() * 0.6;
          willow = true;
          size = 2.2;
        } else if (r.kind === "strobe") {
          twinkle = true;
          color = r.hueColors[Math.floor(Math.random() * r.hueColors.length)];
          maxLife = 1.35 + Math.random() * 0.55;
          size = r.isBig ? 3.4 : 2.7;
        } else {
          // Chrysanthemum: vòng tia dày tròn đều
          speed = speedBase * (0.85 + Math.random() * 0.22);
          twinkle = i % 6 === 0;
        }

        sparks.push({
          x: r.x,
          y: r.y,
          px: r.x,
          py: r.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: maxLife,
          maxLife,
          color,
          size,
          gravity,
          drag,
          twinkle,
          willow,
        });
      }

      // Chùm nhụy trung tâm trắng vàng cực sáng
      for (let j = 0; j < (r.isBig ? 20 : 12); j++) {
        const a = Math.random() * Math.PI * 2;
        const s = 35 + Math.random() * 68;
        sparks.push({
          x: r.x,
          y: r.y,
          px: r.x,
          py: r.y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 0.72 + Math.random() * 0.28,
          maxLife: 1,
          color: "#ffffff",
          size: 2.3,
          gravity: 90,
          drag: 0.955,
          twinkle: true,
          willow: false,
        });
      }
    };

    // Lịch bắn rợp trời phủ kín chiều ngang + loạt đại pháo kết màn (Grand Finale 6 quả)
    const timers: number[] = [];
    const schedule = (ms: number, xRatio: number, isBig = false, kind?: ShellKind) => {
      if (ms > durationMs - 550) return;
      timers.push(window.setTimeout(() => spawnRocket(xRatio, isBig, kind), ms));
    };

    schedule(40, 0.14, true, "peony");
    schedule(180, 0.86, false, "chrysanthemum");
    schedule(480, 0.42, true, "willow");
    schedule(720, 0.68, false, "strobe");
    schedule(1020, 0.25, true, "chrysanthemum");
    schedule(1220, 0.78, true, "peony");
    schedule(1580, 0.09, false, "willow");
    schedule(1760, 0.52, true, "strobe");
    schedule(2040, 0.91, false, "peony");
    schedule(2360, 0.34, true, "willow");
    schedule(2600, 0.62, false, "chrysanthemum");
    schedule(2920, 0.18, true, "strobe");
    schedule(3160, 0.82, true, "peony");
    schedule(3480, 0.48, true, "chrysanthemum");
    schedule(3800, 0.22, false, "willow");
    schedule(4040, 0.74, true, "strobe");
    schedule(4380, 0.12, true, "peony");
    schedule(4600, 0.58, true, "willow");
    schedule(4900, 0.88, false, "chrysanthemum");
    // Loạt đại pháo kết màn rợp trời (6 quả nổ dồn)
    const fBase = Math.max(5150, durationMs - 2850);
    schedule(fBase, 0.1, true, "peony");
    schedule(fBase + 110, 0.9, true, "peony");
    schedule(fBase + 240, 0.28, true, "willow");
    schedule(fBase + 360, 0.72, true, "strobe");
    schedule(fBase + 520, 0.44, true, "chrysanthemum");
    schedule(fBase + 680, 0.58, true, "willow");

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.04, Math.max(0.004, (ts - lastTs) / 1000));
      lastTs = ts;

      // Xóa mờ dần để giữ vệt đuôi sáng mượt mà nền phía sau vẫn trong suốt
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";

      // Vầng chớp ánh sáng khi pháo nổ
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.life -= dt * 3.1;
        if (f.life <= 0) {
          flashes.splice(i, 1);
          continue;
        }
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * (1.2 - f.life * 0.35));
        grad.addColorStop(0, `${f.color}bb`);
        grad.addColorStop(0.4, `${f.color}44`);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = f.life * 0.85;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Cập nhật tên lửa đang bay lên
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 9) r.trail.shift();

        r.vy += 360 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;

        // Vẽ đuôi vàng sáng của quả pháo bay lên
        for (let t = 0; t < r.trail.length; t++) {
          const pt = r.trail[t];
          const ratio = (t + 1) / r.trail.length;
          ctx.globalAlpha = ratio * 0.85;
          ctx.fillStyle = t % 2 === 0 ? "#fde047" : "#fff7ed";
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, ratio * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        if (r.y <= r.targetY || r.vy >= -12) {
          rockets.splice(i, 1);
          explode(r);
        }
      }

      // Cập nhật từng tia pháo bông rực rỡ
      ctx.lineCap = "round";
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.px = s.x;
        s.py = s.y;
        const damp = Math.pow(s.drag, dt * 60);
        s.vx *= damp;
        s.vy = s.vy * damp + s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;

        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        const alpha = Math.max(0, s.life / s.maxLife);
        if (s.twinkle && Math.random() < 0.34) continue;

        ctx.globalAlpha = s.willow ? Math.min(1, alpha * 1.15) : alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size * (0.45 + alpha * 0.65);
        ctx.beginPath();
        ctx.moveTo(s.px, s.py);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        // Đầu tia sáng trắng chói
        if (alpha > 0.35) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(s.x, s.y, Math.max(0.9, s.size * 0.48), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
      for (const id of timers) window.clearTimeout(id);
    };
  }, [durationMs]);

  return (
    <>
      {/* Nền trời đêm mờ dần ở nửa trên giúp pháo bông rực sáng lòe loẹt trên cả trang nền trắng */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[72vh] bg-gradient-to-b from-[#080920]/75 via-[#180c2f]/42 to-transparent transition-opacity duration-500 print:hidden"
        aria-hidden="true"
      />
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-40 print:hidden"
        aria-hidden="true"
      />
    </>
  );
}
