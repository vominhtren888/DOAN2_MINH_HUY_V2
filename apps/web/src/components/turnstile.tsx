"use client";

import Script from "next/script";
import { useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: { sitekey: string }) => string;
      reset: () => void;
    };
  }
}

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

// Widget tự thêm trường cf-turnstile-response vào form chứa nó. Chưa có khóa thì không hiện.
export function Turnstile() {
  const box = useRef<HTMLDivElement>(null);
  if (!siteKey) return null;
  return (
    <>
      <div ref={box} />
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => {
          if (box.current && !box.current.childElementCount)
            window.turnstile?.render(box.current, { sitekey: siteKey });
        }}
      />
    </>
  );
}
