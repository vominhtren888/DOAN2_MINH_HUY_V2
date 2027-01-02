"use client";

import type { HolidayThemeId } from "@/lib/holiday-theme";

/** Họa tiết góc SVG nhỏ gọn (không chặn click, ẩn khi in). */
export function CornerOrnaments({ theme }: { theme: HolidayThemeId }) {
  if (theme === "default") return null;

  if (theme === "tet_nguyen_dan") {
    return (
      <>
        <svg
          width="124"
          height="124"
          viewBox="0 0 124 124"
          aria-hidden="true"
          className="pointer-events-none fixed top-0 left-0 z-40 opacity-90 drop-shadow-sm print:hidden"
        >
          <path d="M-4 18 Q36 28 74 8 Q94 -2 114 -4" fill="none" stroke="#6b1016" strokeWidth="4" strokeLinecap="round" />
          <path d="M22 21 Q38 46 58 60" fill="none" stroke="#6b1016" strokeWidth="2.5" strokeLinecap="round" />
          {/* Lồng đèn nhỏ bên trái */}
          <line x1="28" y1="22" x2="28" y2="38" stroke="#e8b931" strokeWidth="1.6" />
          <ellipse cx="28" cy="54" rx="11" ry="15" fill="#b91c1c" stroke="#e8b931" strokeWidth="1.6" />
          <path d="M22 41 Q28 54 22 67 M34 41 Q28 54 34 67" fill="none" stroke="#e8b931" strokeWidth="0.9" opacity="0.7" />
          <rect x="23" y="38" width="10" height="3.5" rx="1" fill="#e8b931" />
          <rect x="23" y="67" width="10" height="3.5" rx="1" fill="#e8b931" />
          <line x1="28" y1="70.5" x2="28" y2="83" stroke="#e8b931" strokeWidth="2" />
          {/* Hoa mai 5 cánh */}
          <g transform="translate(56 20)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} rx="5.5" ry="9" cy="-8" fill="#facc15" stroke="#ca8a04" strokeWidth="0.7" transform={`rotate(${a})`} />
            ))}
            <circle r="3.2" fill="#a61c24" />
          </g>
          <g transform="translate(86 8) scale(0.75)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} rx="5.5" ry="9" cy="-8" fill="#fde047" stroke="#ca8a04" strokeWidth="0.7" transform={`rotate(${a})`} />
            ))}
            <circle r="3" fill="#a61c24" />
          </g>
          <g transform="translate(54 56) scale(0.65)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} rx="5.5" ry="9" cy="-8" fill="#facc15" stroke="#ca8a04" strokeWidth="0.7" transform={`rotate(${a})`} />
            ))}
            <circle r="3" fill="#a61c24" />
          </g>
        </svg>
        <svg
          width="116"
          height="116"
          viewBox="0 0 116 116"
          aria-hidden="true"
          className="pointer-events-none fixed top-0 right-0 z-40 scale-x-[-1] opacity-90 drop-shadow-sm print:hidden"
        >
          <path d="M-4 18 Q36 28 74 8 Q94 -2 114 -4" fill="none" stroke="#6b1016" strokeWidth="4" strokeLinecap="round" />
          <g transform="translate(46 22)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} rx="5.5" ry="9" cy="-8" fill="#facc15" stroke="#ca8a04" strokeWidth="0.7" transform={`rotate(${a})`} />
            ))}
            <circle r="3.2" fill="#a61c24" />
          </g>
          <g transform="translate(76 9) scale(0.7)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} rx="5.5" ry="9" cy="-8" fill="#fde047" stroke="#ca8a04" strokeWidth="0.7" transform={`rotate(${a})`} />
            ))}
            <circle r="3" fill="#a61c24" />
          </g>
          <line x1="26" y1="22" x2="26" y2="38" stroke="#e8b931" strokeWidth="1.5" />
          <ellipse cx="26" cy="52" rx="10" ry="13.5" fill="#b91c1c" stroke="#e8b931" strokeWidth="1.5" />
          <rect x="21.5" y="37.5" width="9" height="3" rx="1" fill="#e8b931" />
          <rect x="21.5" y="64.5" width="9" height="3" rx="1" fill="#e8b931" />
          <line x1="26" y1="67.5" x2="26" y2="79" stroke="#e8b931" strokeWidth="1.8" />
        </svg>
      </>
    );
  }

  if (theme === "noel") {
    return (
      <>
        <svg
          width="124"
          height="92"
          viewBox="0 0 124 92"
          aria-hidden="true"
          className="pointer-events-none fixed top-0 left-0 z-40 opacity-90 drop-shadow-sm print:hidden"
        >
          <path d="M-4 22 Q28 4 64 14 Q92 22 118 -2" fill="none" stroke="#165b33" strokeWidth="8" strokeLinecap="round" />
          <path d="M-4 22 Q28 4 64 14 Q92 22 118 -2" fill="none" stroke="#22c55e" strokeWidth="2" strokeDasharray="3 5" opacity="0.55" />
          <circle cx="24" cy="14" r="5" fill="#dc2626" />
          <circle cx="32" cy="18" r="4" fill="#dc2626" />
          <circle cx="29" cy="10" r="3.5" fill="#dc2626" />
          {/* Chuông vàng */}
          <path d="M62 18 L52 38 L74 38 Z" fill="#f0c14b" stroke="#b45309" strokeWidth="1" />
          <circle cx="63" cy="40" r="3.5" fill="#b45309" />
          <circle cx="88" cy="14" r="4" fill="#f0c14b" />
        </svg>
        <svg
          width="124"
          height="92"
          viewBox="0 0 124 92"
          aria-hidden="true"
          className="pointer-events-none fixed top-0 right-0 z-40 scale-x-[-1] opacity-90 drop-shadow-sm print:hidden"
        >
          <path d="M-4 22 Q28 4 64 14 Q92 22 118 -2" fill="none" stroke="#165b33" strokeWidth="8" strokeLinecap="round" />
          <path d="M-4 22 Q28 4 64 14 Q92 22 118 -2" fill="none" stroke="#22c55e" strokeWidth="2" strokeDasharray="3 5" opacity="0.55" />
          <circle cx="28" cy="14" r="5" fill="#dc2626" />
          <circle cx="35" cy="19" r="3.5" fill="#dc2626" />
          <path d="M62 18 L52 38 L74 38 Z" fill="#f0c14b" stroke="#b45309" strokeWidth="1" />
          <circle cx="63" cy="40" r="3.5" fill="#b45309" />
        </svg>
      </>
    );
  }

  if (theme === "trung_thu") {
    return (
      <svg
        width="104"
        height="104"
        viewBox="0 0 104 104"
        aria-hidden="true"
        className="pointer-events-none fixed top-2 right-3 z-40 opacity-85 drop-shadow-sm print:hidden"
      >
        <circle cx="62" cy="40" r="24" fill="#facc15" opacity="0.92" />
        <circle cx="52" cy="34" r="20" fill="#162344" opacity="0.22" />
        <path d="M18 58 Q30 48 46 54 Q58 46 74 56 Q86 52 96 62 L18 62 Z" fill="#e2e8f0" opacity="0.65" />
        <polygon points="28,74 30,80 36,80 31,84 33,90 28,86 23,90 25,84 20,80 26,80" fill="#f0b429" />
      </svg>
    );
  }

  if (theme === "valentine") {
    return (
      <svg
        width="88"
        height="88"
        viewBox="0 0 88 88"
        aria-hidden="true"
        className="pointer-events-none fixed top-2 right-2 z-40 opacity-80 print:hidden"
      >
        <path d="M56 36 C56 26 42 26 42 36 C42 46 56 54 56 54 C56 54 70 46 70 36 C70 26 56 26 56 36 Z" fill="#e11d48" opacity="0.78" />
        <path d="M32 22 C32 16 24 16 24 22 C24 28 32 33 32 33 C32 33 40 28 40 22 C40 16 32 16 32 22 Z" fill="#fb7185" opacity="0.75" />
      </svg>
    );
  }

  return null;
}

/** Ông già Noel + cỗ xe + 2 tuần lộc bay ngang màn hình (nền trong suốt, ~8 giây). */
export function NoelFlyover() {
  return (
    <div className="mh-flyover-track pointer-events-none fixed top-14 left-0 z-50 w-[440px] max-w-[92vw] sm:top-16 sm:w-[540px] print:hidden">
      <svg viewBox="0 0 540 165" width="540" height="165" className="h-auto w-full drop-shadow-lg" aria-hidden="true">
        <defs>
          <linearGradient id="mh-sleigh-red" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>
          <linearGradient id="mh-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
        </defs>

        {/* Vệt sao vàng lấp lánh phía sau */}
        <g opacity="0.85">
          <circle cx="28" cy="108" r="4" fill="#fde047" />
          <circle cx="52" cy="96" r="2.5" fill="#fef9c3" />
          <circle cx="16" cy="122" r="2.2" fill="#facc15" />
          <circle cx="64" cy="118" r="3" fill="#fde68a" />
          <path d="M40 84 l2 5 5 2 -5 2 -2 5 -2-5 -5-2 5-2z" fill="#fef08a" />
        </g>

        {/* Cỗ xe trượt & Ông già Noel */}
        <g transform="translate(72, 22)">
          {/* Càng trượt vàng */}
          <path d="M12 108 Q60 116 140 108 Q166 106 174 88" fill="none" stroke="url(#mh-gold)" strokeWidth="6" strokeLinecap="round" />
          <line x1="48" y1="90" x2="48" y2="110" stroke="#f0c14b" strokeWidth="4" />
          <line x1="124" y1="90" x2="124" y2="110" stroke="#f0c14b" strokeWidth="4" />
          {/* Bao quà */}
          <ellipse cx="44" cy="60" rx="26" ry="28" fill="#7c2d12" />
          <path d="M32 34 Q44 26 56 34" fill="none" stroke="#f0c14b" strokeWidth="4" />
          <rect x="28" y="38" width="14" height="14" rx="2" fill="#22c55e" />
          <rect x="38" y="28" width="12" height="14" rx="2" fill="#fbbf24" />
          {/* Thân xe đỏ */}
          <path d="M16 58 Q26 102 68 100 L142 98 Q154 78 148 56 L120 66 Q76 74 34 52 Z" fill="url(#mh-sleigh-red)" stroke="url(#mh-gold)" strokeWidth="3.5" />
          {/* Ông già Noel */}
          <ellipse cx="98" cy="54" rx="21" ry="24" fill="#dc2626" />
          <rect x="78" y="54" width="40" height="7" rx="3" fill="#1e293b" />
          <rect x="93" y="52.5" width="10" height="10" rx="2" fill="#fde047" />
          {/* Đầu & râu */}
          <circle cx="102" cy="28" r="13" fill="#fed7aa" />
          <path d="M90 32 Q102 52 115 32 Q102 39 90 32 Z" fill="#ffffff" />
          <circle cx="107" cy="26" r="1.8" fill="#1e293b" />
          {/* Nón Noel */}
          <path d="M89 23 Q98 -2 118 8 L113 23 Z" fill="#dc2626" />
          <rect x="88" y="21" width="27" height="5.5" rx="3" fill="#ffffff" />
          <circle cx="118" cy="9" r="5" fill="#ffffff" />
          {/* Tay cầm dây cương */}
          <path d="M114 48 L138 42" stroke="#dc2626" strokeWidth="9" strokeLinecap="round" />
          <circle cx="140" cy="41" r="4.5" fill="#ffffff" />
        </g>

        {/* Dây cương vàng */}
        <path d="M212 63 Q272 86 322 72 Q378 82 426 68" fill="none" stroke="#f0c14b" strokeWidth="2.5" />

        {/* Tuần lộc 1 (sau) */}
        <g className="mh-reindeer-bob" transform="translate(278, 36)">
          <ellipse cx="42" cy="56" rx="28" ry="15" fill="#92400e" />
          <path d="M60 50 L74 28" stroke="#92400e" strokeWidth="12" strokeLinecap="round" />
          <ellipse cx="78" cy="26" rx="13" ry="8.5" fill="#a16207" />
          <circle cx="82" cy="24" r="1.7" fill="#1e293b" />
          <circle cx="90" cy="26" r="2.6" fill="#451a03" />
          {/* Sừng */}
          <path d="M74 19 L68 3 M72 12 L62 10 M78 18 L82 4 M80 12 L88 10" fill="none" stroke="#451a03" strokeWidth="2.5" strokeLinecap="round" />
          {/* Chân phi nước đại */}
          <path d="M22 66 L6 86 M32 68 L22 92 M54 68 L68 88 M64 64 L84 80" stroke="#78350f" strokeWidth="5.5" strokeLinecap="round" />
          {/* Vòng lục lạc đỏ */}
          <path d="M58 44 Q68 50 72 40" fill="none" stroke="#dc2626" strokeWidth="4" />
          <circle cx="65" cy="48" r="3" fill="#fde047" />
        </g>

        {/* Tuần lộc 2 (dẫn đầu — mũi đỏ Rudolph) */}
        <g className="mh-reindeer-bob-delay" transform="translate(396, 28)">
          <ellipse cx="44" cy="58" rx="30" ry="16" fill="#b45309" />
          <path d="M64 52 L78 28" stroke="#b45309" strokeWidth="13" strokeLinecap="round" />
          <ellipse cx="84" cy="26" rx="14" ry="9" fill="#b45309" />
          <circle cx="88" cy="24" r="1.8" fill="#1e293b" />
          {/* Mũi đỏ phát sáng */}
          <circle cx="98" cy="26" r="6" fill="#ef4444" opacity="0.35" />
          <circle cx="98" cy="26" r="3.6" fill="#ef4444" />
          {/* Sừng lớn */}
          <path d="M79 18 L72 0 M76 10 L65 8 M84 18 L90 2 M86 10 L96 8" fill="none" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
          {/* Chân sải dài */}
          <path d="M20 68 L2 90 M32 70 L20 96 M56 70 L74 92 M66 66 L90 82" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
          <path d="M62 46 Q72 52 76 42" fill="none" stroke="#dc2626" strokeWidth="4.5" />
          <circle cx="69" cy="50" r="3.2" fill="#fde047" />
        </g>
      </svg>
    </div>
  );
}

const FIREWORK_BURSTS = [
  { left: "12%", top: "14%", delay: "0.35s", color: "#fde047", scale: 1.0 },
  { left: "78%", top: "12%", delay: "1.15s", color: "#fb7185", scale: 1.1 },
  { left: "32%", top: "24%", delay: "2.0s", color: "#38bdf8", scale: 0.95 },
  { left: "64%", top: "22%", delay: "2.95s", color: "#fbbf24", scale: 1.15 },
  { left: "20%", top: "18%", delay: "4.05s", color: "#f472b6", scale: 1.0 },
  { left: "84%", top: "26%", delay: "5.15s", color: "#4ade80", scale: 0.95 },
  { left: "50%", top: "14%", delay: "6.2s", color: "#facc15", scale: 1.3 },
];

/** Pháo hoa nổ nhiều màu đồng bộ với chuỗi tiếng "bụp bụp bụp". */
export function FireworkBursts({ count = 7 }: { count?: number }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden print:hidden" aria-hidden="true">
      {FIREWORK_BURSTS.slice(0, count).map((fw, idx) => (
        <div
          key={idx}
          className="mh-firework absolute"
          style={{
            left: fw.left,
            top: fw.top,
            animationDelay: fw.delay,
            transform: `translate(-50%, -50%) scale(${fw.scale})`,
          }}
        >
          <svg width="160" height="160" viewBox="0 0 160 160">
            {Array.from({ length: 12 }).map((_, i) => {
              const angle = i * 30;
              return (
                <g key={i} transform={`translate(80 80) rotate(${angle})`}>
                  <line x1="0" y1="-12" x2="0" y2="-56" stroke={fw.color} strokeWidth="3.2" strokeLinecap="round" strokeDasharray="18 28" />
                  <circle cx="0" cy="-64" r="3.2" fill="#fff7ed" />
                  <circle cx="0" cy="-42" r="2.2" fill={fw.color} />
                </g>
              );
            })}
            <circle cx="80" cy="80" r="10" fill="#fef08a" opacity="0.85" />
          </svg>
        </div>
      ))}
    </div>
  );
}

/** Dê vàng Đinh Mùi 2027 phi nước đại trên mây lụa giữa bầu trời pháo bông rợp trời. */
export function TetGoatFlyover({ year }: { year: number }) {
  return (
    <div className="mh-flyover-track pointer-events-none fixed top-24 left-0 z-50 w-[350px] max-w-[88vw] sm:top-28 sm:w-[440px] print:hidden">
      <svg viewBox="0 0 420 180" width="420" height="180" className="h-auto w-full drop-shadow-[0_12px_30px_rgba(250,204,21,0.65)]" aria-hidden="true">
        <defs>
          <linearGradient id="mh-goat-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="50%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>
          <radialGradient id="mh-goat-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde047" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="240" cy="88" rx="135" ry="62" fill="url(#mh-goat-halo)" />
        <path d="M26 138 Q54 116 92 128 Q128 106 176 126 Q210 116 244 138 L26 142 Z" fill="#fef3c7" opacity="0.92" />
        <path d="M68 148 Q104 130 148 138 Q194 122 252 142 L68 150 Z" fill="#ef4444" opacity="0.38" />
        {/* Dải lụa đỏ vàng bay phần phật */}
        <path d="M188 80 Q130 50 76 86 Q40 108 10 74" fill="none" stroke="#ef4444" strokeWidth="10" strokeLinecap="round" opacity="0.96" />
        <path d="M188 80 Q130 50 76 86 Q40 108 10 74" fill="none" stroke="#fde047" strokeWidth="2.5" strokeDasharray="8 6" />
        {/* Chú dê vàng chạy nhảy sinh động */}
        <g className="mh-reindeer-bob" transform="translate(154, 24)">
          <path d="M36 66 Q22 58 18 48" fill="none" stroke="#ca8a04" strokeWidth="7.5" strokeLinecap="round" />
          <ellipse cx="86" cy="72" rx="52" ry="28" fill="url(#mh-goat-gold)" stroke="#92400e" strokeWidth="2.5" />
          <ellipse cx="82" cy="64" rx="23" ry="14" fill="#b91c1c" stroke="#fde047" strokeWidth="2.2" />
          <circle cx="82" cy="64" r="5" fill="#fde047" />
          <path d="M126 62 L148 28" stroke="url(#mh-goat-gold)" strokeWidth="24" strokeLinecap="round" />
          <ellipse cx="158" cy="28" rx="22" ry="14.5" fill="url(#mh-goat-gold)" stroke="#92400e" strokeWidth="2" />
          <ellipse cx="141" cy="22" rx="9" ry="4.5" transform="rotate(-24 141 22)" fill="#eab308" stroke="#92400e" strokeWidth="1.5" />
          <path d="M150 16 Q132 -4 116 14" fill="none" stroke="#92400e" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M158 15 Q144 -8 124 8" fill="none" stroke="#78350f" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M170 38 Q168 58 154 62 Q162 49 162 39 Z" fill="#fffbeb" stroke="#ca8a04" strokeWidth="1.2" />
          <circle cx="165" cy="24" r="2.7" fill="#451a03" />
          <circle cx="166" cy="23.2" r="1" fill="#ffffff" />
          <ellipse cx="178" cy="30" rx="3.2" ry="2.2" fill="#92400e" />
          {/* Bong bóng nhỏ "Beee!" */}
          <g transform="translate(184, -4)">
            <rect x="0" y="0" width="54" height="22" rx="11" fill="#fffbeb" stroke="#ca8a04" strokeWidth="1.6" />
            <text x="27" y="15" textAnchor="middle" fill="#b91c1c" fontSize="11.5" fontWeight="800">
              Beee!
            </text>
          </g>
          {/* 4 chân chạy luân phiên */}
          <g className="mh-leg-a">
            <path d="M52 92 L22 124" stroke="#ca8a04" strokeWidth="8.5" strokeLinecap="round" />
            <path d="M126 88 L160 112" stroke="#ca8a04" strokeWidth="8.5" strokeLinecap="round" />
            <path d="M22 124 L15 128 M160 112 L168 114" stroke="#451a03" strokeWidth="7" strokeLinecap="round" />
          </g>
          <g className="mh-leg-b">
            <path d="M70 95 L54 132" stroke="#b45309" strokeWidth="8.5" strokeLinecap="round" />
            <path d="M112 94 L138 126" stroke="#b45309" strokeWidth="8.5" strokeLinecap="round" />
            <path d="M54 132 L47 136 M138 126 L146 128" stroke="#451a03" strokeWidth="7" strokeLinecap="round" />
          </g>
        </g>
        <g transform="translate(362, 54) scale(0.9)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} rx="4.5" ry="7.5" cy="-6" fill="#facc15" transform={`rotate(${a})`} />
          ))}
          <circle r="2.5" fill="#b91c1c" />
        </g>
        <text x="210" y="168" textAnchor="middle" fill="#fde047" stroke="#6b1016" strokeWidth="3.5" paintOrder="stroke" fontSize="20" fontWeight="800">
          Xuân Đinh Mùi {year}
        </text>
      </svg>
    </div>
  );
}

/** Đôi tình nhân bên nhau trước trái tim lớn phát sáng (hiện khi phát nhạc, pop nhỏ dần biến mất khi hết nhạc). */
export function ValentineCouplePop({ exiting }: { exiting: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center px-4 pt-12 print:hidden">
      <div className={`w-[290px] max-w-[82vw] sm:w-[350px] ${exiting ? "mh-valentine-pop-out" : "mh-valentine-pop-in"}`}>
        <svg
          viewBox="0 0 360 336"
          width="360"
          height="336"
          className="h-auto w-full drop-shadow-[0_18px_40px_rgba(190,18,60,0.45)]"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="mh-val-aura" cx="50%" cy="46%" r="50%">
              <stop offset="0%" stopColor="#fb7185" stopOpacity="0.58" />
              <stop offset="55%" stopColor="#fda4af" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#fda4af" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="mh-val-heart" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff6b8b" />
              <stop offset="48%" stopColor="#e11d48" />
              <stop offset="100%" stopColor="#9f1239" />
            </linearGradient>
            <linearGradient id="mh-val-heart-inner" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fda4af" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#be123c" stopOpacity="0.2" />
            </linearGradient>
            <linearGradient id="mh-val-suit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e3a5f" />
              <stop offset="100%" stopColor="#0f2340" />
            </linearGradient>
            <linearGradient id="mh-val-dress" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff1f2" />
              <stop offset="100%" stopColor="#fecdd3" />
            </linearGradient>
            <clipPath id="mh-val-couple-clip">
              <rect x="44" y="54" width="272" height="202" rx="18" />
            </clipPath>
          </defs>

          {/* Quầng sáng hồng ấm */}
          <ellipse cx="180" cy="158" rx="166" ry="146" fill="url(#mh-val-aura)" />

          {/* Trái tim lớn phía sau đôi tình nhân (đập nhẹ theo nhịp) */}
          <g className="mh-heart-beat" style={{ transformOrigin: "180px 160px" }}>
            <path
              d="M180 286 C180 286 44 202 44 108 C44 58 84 26 128 26 C152 26 170 38 180 56 C190 38 208 26 232 26 C276 26 316 58 316 108 C316 202 180 286 180 286 Z"
              fill="url(#mh-val-heart)"
              stroke="#fde68a"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path
              d="M180 264 C180 264 62 190 62 110 C62 72 92 46 126 46 C149 46 168 58 180 76 C192 58 211 46 234 46 C268 46 298 72 298 110 C298 190 180 264 180 264 Z"
              fill="url(#mh-val-heart-inner)"
              opacity="0.55"
            />
            {/* Vệt bóng ánh sáng trên góc trái tim */}
            <path
              d="M84 96 C84 72 104 54 128 54"
              fill="none"
              stroke="#ffffff"
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.45"
            />
          </g>

          {/* Trái tim nhỏ & ánh sao lấp lánh bay quanh */}
          <g className="mh-mini-heart-float">
            <path d="M52 72 C52 64 41 64 41 72 C41 80 52 86 52 86 C52 86 63 80 63 72 C63 64 52 64 52 72 Z" fill="#fda4af" stroke="#fff1f2" strokeWidth="1.2" />
            <path d="M312 66 C312 59 302 59 302 66 C302 73 312 79 312 79 C312 79 322 73 322 66 C322 59 312 59 312 66 Z" fill="#fde68a" />
            <path d="M300 188 l3 7 7 3 -7 3 -3 7 -3-7 -7-3 7-3z" fill="#fef08a" opacity="0.9" />
          </g>
          <g className="mh-mini-heart-float-delay">
            <path d="M180 22 C180 15 170 15 170 22 C170 29 180 35 180 35 C180 35 190 29 190 22 C190 15 180 15 180 22 Z" fill="#fef08a" stroke="#f59e0b" strokeWidth="0.9" />
            <path d="M62 198 l2.6 6 6 2.6 -6 2.6 -2.6 6 -2.6-6 -6-2.6 6-2.6z" fill="#fb7185" opacity="0.95" />
            <circle cx="290" cy="108" r="3.5" fill="#fef9c3" />
            <circle cx="72" cy="126" r="3" fill="#fef9c3" />
          </g>

          {/* Đôi tình nhân đứng sát bên nhau trước trái tim */}
          <g clipPath="url(#mh-val-couple-clip)">
            {/* Bóng dịu phía sau vai */}
            <ellipse cx="180" cy="248" rx="84" ry="26" fill="#4c0519" opacity="0.22" />

            {/* Tóc dài bạn nữ (lớp sau) */}
            <path
              d="M196 122 C182 128 178 158 179 192 C179 208 188 214 198 210 L238 212 C250 212 254 194 252 170 C249 138 236 118 216 118 Z"
              fill="#2b1b1e"
            />

            {/* Cánh tay phải bạn nam choàng nhẹ qua vai bạn nữ */}
            <path
              d="M158 188 Q188 176 218 194"
              fill="none"
              stroke="#1e3a5f"
              strokeWidth="19"
              strokeLinecap="round"
            />

            {/* Thân bạn nam (trái) */}
            <path
              d="M96 258 C98 206 114 180 144 180 C172 180 184 202 188 258 Z"
              fill="url(#mh-val-suit)"
              stroke="#0c1b33"
              strokeWidth="2"
            />
            {/* Sơ mi trắng & nơ đỏ */}
            <path d="M132 181 L144 214 L156 181 Z" fill="#f8fafc" />
            <polygon points="144,189 134,185 134,194" fill="#e11d48" />
            <polygon points="144,189 154,185 154,194" fill="#e11d48" />
            <circle cx="144" cy="189" r="2.8" fill="#fde68a" />
            {/* Cổ & Đầu bạn nam (nghiêng nhẹ về phía bạn nữ) */}
            <g transform="translate(148 134) rotate(7)">
              <rect x="-10" y="28" width="20" height="22" rx="8" fill="#f5c6a5" />
              <ellipse cx="0" cy="4" rx="28" ry="30" fill="#fbd1b5" stroke="#d49571" strokeWidth="1.2" />
              {/* Tai */}
              <circle cx="-27" cy="6" r="6" fill="#f5c6a5" />
              {/* Tóc bạn nam */}
              <path
                d="M-29 4 C-32 -22 -14 -34 6 -32 C24 -30 32 -16 28 2 C22 -10 12 -14 0 -10 C-12 -14 -20 -8 -29 4 Z"
                fill="#1e293b"
              />
              {/* Mắt cười ấm áp & má hồng */}
              <path d="M-12 4 Q-7 -1 -2 4" fill="none" stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M8 4 Q13 -1 18 4" fill="none" stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" />
              <ellipse cx="-14" cy="13" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.45" />
              <ellipse cx="18" cy="13" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.45" />
              {/* Nụ cười */}
              <path d="M-4 17 Q3 24 10 17" fill="none" stroke="#9f1239" strokeWidth="2.4" strokeLinecap="round" />
            </g>

            {/* Thân bạn nữ (phải, tựa sát bạn nam) */}
            <path
              d="M174 258 C176 206 190 184 218 184 C246 184 260 208 264 258 Z"
              fill="url(#mh-val-dress)"
              stroke="#fda4af"
              strokeWidth="2"
            />
            {/* Nơ/hoa hồng cài ngực áo */}
            <path d="M206 196 Q216 208 228 196" fill="none" stroke="#fb7185" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="217" cy="204" r="5" fill="#e11d48" />
            <circle cx="217" cy="204" r="2" fill="#fde68a" />
            {/* Cổ & Đầu bạn nữ (nghiêng đầu tựa sát bạn nam) */}
            <g transform="translate(212 146) rotate(-12)">
              <rect x="-8.5" y="24" width="17" height="20" rx="7" fill="#f8cbb0" />
              <ellipse cx="0" cy="3" rx="25" ry="27" fill="#fde0cd" stroke="#dfa282" strokeWidth="1.2" />
              {/* Tóc mái ôm mặt */}
              <path
                d="M-26 4 C-28 -20 -12 -30 4 -29 C20 -28 29 -14 26 8 C22 -4 14 -12 4 -10 C-6 -8 -16 -10 -26 4 Z"
                fill="#2b1b1e"
              />
              {/* Kẹp tóc trái tim vàng */}
              <path d="M15 -14 C15 -18 10 -18 10 -14 C10 -10 15 -7 15 -7 C15 -7 20 -10 20 -14 C20 -18 15 -18 15 -14 Z" fill="#fde047" stroke="#b45309" strokeWidth="0.9" />
              {/* Mắt cười e ấp & má hồng */}
              <path d="M-13 5 Q-8 0 -3 5" fill="none" stroke="#2b1b1e" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M5 5 Q10 0 15 5" fill="none" stroke="#2b1b1e" strokeWidth="2.5" strokeLinecap="round" />
              <ellipse cx="-14" cy="13" rx="5.5" ry="3.4" fill="#fb7185" opacity="0.52" />
              <ellipse cx="16" cy="13" rx="5.5" ry="3.4" fill="#fb7185" opacity="0.52" />
              <path d="M-5 16 Q1 22 7 16" fill="none" stroke="#be123c" strokeWidth="2.3" strokeLinecap="round" />
            </g>

            {/* Bàn tay chung & bó hoa tim nhỏ phía trước */}
            <g transform="translate(180 226)">
              <path d="M-14 2 L0 26 L14 2 Z" fill="#fde68a" stroke="#d97706" strokeWidth="1.2" />
              <circle cx="-7" cy="0" r="7" fill="#e11d48" />
              <circle cx="7" cy="0" r="7" fill="#fb7185" />
              <circle cx="0" cy="-7" r="7.5" fill="#f43f5e" />
              <circle cx="0" cy="-7" r="2.2" fill="#fde68a" />
              {/* Tay bạn nam & bạn nữ cùng nắm */}
              <circle cx="-12" cy="14" r="6.8" fill="#fbd1b5" stroke="#d49571" strokeWidth="1" />
              <circle cx="12" cy="14" r="6.8" fill="#fde0cd" stroke="#dfa282" strokeWidth="1" />
            </g>
          </g>

          {/* Đám mây hồng dịu ôm chân khung đôi tình nhân */}
          <path
            d="M78 260 Q108 240 142 251 Q180 237 218 251 Q252 240 282 260 Q258 278 180 278 Q102 278 78 260 Z"
            fill="#fff1f2"
            stroke="#fda4af"
            strokeWidth="2"
            opacity="0.98"
          />
          {/* Nhãn ruy băng sạch bên dưới chóp trái tim */}
          <g transform="translate(180 307)">
            <rect x="-80" y="-17" width="160" height="32" rx="16" fill="#be123c" stroke="#fde68a" strokeWidth="2.5" />
            <text
              x="0"
              y="5"
              textAnchor="middle"
              fill="#fff1f2"
              fontSize="16"
              fontWeight="800"
            >
              Yêu là cưới ♥
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}

/** Biểu tượng nhỏ gọn cho màn chào của các dịp lễ khác. */
export function OccasionEmblem({ theme }: { theme: HolidayThemeId }) {
  if (theme === "valentine") {
    return (
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" className="shrink-0">
        <path d="M28 48 C28 48 6 34 6 19 C6 11 13 6 20 6 C24 6 27 8.5 28 11.5 C29 8.5 32 6 36 6 C43 6 50 11 50 19 C50 34 28 48 28 48 Z" fill="#fb7185" stroke="#fde68a" strokeWidth="2" />
      </svg>
    );
  }
  if (theme === "trung_thu") {
    return (
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" className="shrink-0">
        <circle cx="28" cy="28" r="22" fill="#facc15" />
        <polygon points="28,12 32,23 44,23 34,30 38,42 28,34 18,42 22,30 12,23 24,23" fill="#b91c1c" opacity="0.88" />
      </svg>
    );
  }
  if (theme === "gio_to") {
    return (
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" className="shrink-0">
        <circle cx="28" cy="28" r="24" fill="#92400e" stroke="#f5c542" strokeWidth="3" />
        <circle cx="28" cy="28" r="16" fill="none" stroke="#f5c542" strokeWidth="1.5" strokeDasharray="3 3" />
        <polygon points="28,16 31,24 39,24 33,29 35,37 28,32 21,37 23,29 17,24 25,24" fill="#f5c542" />
      </svg>
    );
  }
  if (theme === "dai_le_30_4" || theme === "quoc_khanh") {
    return (
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" className="shrink-0">
        <rect x="4" y="10" width="48" height="36" rx="4" fill="#dc2626" stroke="#facc15" strokeWidth="2" />
        <polygon points="28,16 31.5,25.5 41.5,25.5 33.5,31.5 36.5,41 28,35 19.5,41 22.5,31.5 14.5,25.5 24.5,25.5" fill="#facc15" />
      </svg>
    );
  }
  return (
    <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true" className="shrink-0">
      <circle cx="26" cy="26" r="21" fill="none" stroke="#fde047" strokeWidth="2.5" strokeDasharray="5 4" />
      <polygon points="26,9 30,20 42,20 32,27 36,39 26,31 16,39 20,27 10,20 22,20" fill="#fde047" />
    </svg>
  );
}
